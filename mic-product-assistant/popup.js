const bulkText = document.querySelector("#bulkText");
const fillButton = document.querySelector("#fill");
const clearButton = document.querySelector("#clear");
const extractButton = document.querySelector("#extract");
const extractSchemaButton = document.querySelector("#extractSchema");
const pasteAndFillButton = document.querySelector("#pasteAndFill");
const progressWrap = document.querySelector("#progressWrap");
const progressLabel = progressWrap.querySelector(".progress-label");
const resultPanel = document.querySelector("#resultPanel");
const resultTitle = document.querySelector("#resultTitle");
const resultStatus = document.querySelector("#resultStatus");
const resultSummary = document.querySelector("#resultSummary");
const resultItems = document.querySelector("#resultItems");

function setProgress(active, message = "正在填充...") {
  progressLabel.textContent = message;
  progressWrap.hidden = !active;
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error("没有找到当前页面");
  return tab;
}

async function sendToPage(type, payload = {}) {
  const tab = await getActiveTab();
  try {
    return await chrome.tabs.sendMessage(tab.id, { type, ...payload });
  } catch (error) {
    if (!/Receiving end does not exist|Could not establish connection/i.test(error.message)) {
      throw error;
    }

    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"]
    });
    return chrome.tabs.sendMessage(tab.id, { type, ...payload });
  }
}

async function saveDraft() {
  await chrome.storage.local.set({ bulkTextDraft: bulkText.value });
}

chrome.storage.local.get("bulkTextDraft").then(({ bulkTextDraft }) => {
  if (bulkTextDraft) bulkText.value = bulkTextDraft;
});

bulkText.addEventListener("input", saveDraft);

fillButton.addEventListener("click", async () => {
  await fillFromText(bulkText.value);
});

extractButton.addEventListener("click", async () => {
  await extractJsonToEditor("MIC_PRODUCT_INFO_EXTRACT", "正在提取当前产品信息...");
});

extractSchemaButton.addEventListener("click", async () => {
  await extractJsonToEditor("MIC_CATEGORY_FORM_SCHEMA_EXTRACT", "正在导出类别表单结构...");
});

async function extractJsonToEditor(type, progressMessage) {
  setButtonsDisabled(true);
  setProgress(true, progressMessage);
  try {
    const result = await sendToPage(type);
    if (!result?.ok || !result?.data) {
      throw new Error(result?.error || "页面没有返回可提取的数据");
    }

    const text = JSON.stringify(result.data, null, 2);
    hideResultPanel();
    bulkText.value = text;
    await saveDraft();

    let copied = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch (_error) {
      copied = false;
    }

    if (!copied) console.warn("MIC Product Assistant: copy failed; extracted text remains in the popup textarea.");
  } catch (error) {
    console.error("MIC Product Assistant: extract failed", error);
  } finally {
    setProgress(false);
    setButtonsDisabled(false);
  }
}

clearButton.addEventListener("click", async () => {
  bulkText.value = "";
  hideResultPanel();
  await saveDraft();
  bulkText.focus();
});

pasteAndFillButton.addEventListener("click", async () => {
  setProgress(true, "正在读取剪贴板...");
  try {
    const text = await navigator.clipboard.readText();
    bulkText.value = text;
    await saveDraft();
    await fillFromText(text);
  } catch (error) {
    console.error("MIC Product Assistant: clipboard read failed", error);
    setProgress(false);
  }
});

async function fillFromText(text) {
  if (!text.trim()) {
    setProgress(false);
    return;
  }

  if (looksLikeExtractedContext(text)) {
    setProgress(false);
    renderFillResult({
      validation: { status: "FAIL" },
      failed: [{ key: "输入内容", reason: "检测到 Context/Schema JSON。请粘贴 AI 生成的 Bulk Fill 字段文本，而不是表单结构 JSON。" }]
    });
    return;
  }

  setButtonsDisabled(true);
  setProgress(true, "正在填充...");

  try {
    const result = await sendToPage("MIC_BULK_FILL_APPLY", { text });
    renderFillResult(result);
  } catch (error) {
    console.error("MIC Product Assistant: fill failed", error);
    renderFillResult({
      validation: { status: "FAIL" },
      failed: [{ key: "插件执行", reason: error.message || "无法与 MIC 页面通信。" }]
    });
  } finally {
    setProgress(false);
    setButtonsDisabled(false);
  }
}


function hideResultPanel() {
  if (!resultPanel) return;
  resultPanel.hidden = true;
  resultPanel.dataset.status = "";
  resultItems.replaceChildren();
}

function renderFillResult(result) {
  if (!resultPanel) return;

  const filled = Array.isArray(result?.filled) ? result.filled : [];
  const failed = Array.isArray(result?.failed) ? result.failed : [];
  const unmatched = Array.isArray(result?.unmatched) ? result.unmatched : [];
  const skipped = Array.isArray(result?.skipped) ? result.skipped : [];
  const status = result?.validation?.status || "NOT_VERIFIED";

  resultPanel.hidden = false;
  resultPanel.dataset.status = status.toLowerCase();
  resultTitle.textContent = status === "PASS"
    ? "填充校验通过"
    : status === "PASS_PARTIAL"
      ? "填充完成，部分字段跳过"
      : status === "NOT_RUN"
        ? "尚未执行回读校验"
        : status === "NOT_VERIFIED"
          ? "未获得回读校验结果"
          : "填充存在问题";
  resultStatus.textContent = status;
  resultSummary.textContent =
    `已验证 ${filled.length} 项 · 异常 ${failed.length} 项 · 未匹配 ${unmatched.length} 项 · 跳过 ${skipped.length} 项`;

  const messages = [];
  const briefValue = value => {
    const text = Array.isArray(value) ? value.join("; ") : String(value ?? "");
    return text.length > 80 ? `${text.slice(0, 77)}...` : text;
  };
  for (const item of failed) {
    const expected = item.expected !== undefined && item.expected !== "" ? `；预期：${briefValue(item.expected)}` : "";
    const actual = item.actual !== undefined && item.actual !== "" ? `；实际：${briefValue(item.actual)}` : "";
    messages.push(`异常：${item.key || "字段"} - ${item.reason || item.message || "回读值不一致"}${expected}${actual}`);
  }
  for (const item of unmatched) {
    messages.push(`未匹配：${item.key || "字段"} - 未找到可填充的页面控件`);
  }
  for (const item of skipped) {
    messages.push(`跳过：${item.key || "字段"} - 当前插件不支持自动填充此字段`);
  }
  if (!messages.length) messages.push("所有已填字段均已从 MIC 页面重新读取，实际值与预期一致。");

  resultItems.replaceChildren();
  for (const message of messages.slice(0, 20)) {
    const li = document.createElement("li");
    li.textContent = message;
    resultItems.append(li);
  }
  if (messages.length > 20) {
    const li = document.createElement("li");
    li.textContent = `另有 ${messages.length - 20} 项未显示。`;
    resultItems.append(li);
  }
}

function looksLikeExtractedContext(text) {
  try {
    const schema = JSON.parse(text)?.schema;
    return schema === "mic-product-edit-context/v1" || schema === "mic-category-form-schema/v1";
  } catch (_error) {
    return false;
  }
}

function setButtonsDisabled(disabled) {
  [extractButton, extractSchemaButton, fillButton, clearButton, pasteAndFillButton].forEach((button) => {
    button.disabled = disabled;
  });
}