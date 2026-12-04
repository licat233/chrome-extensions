// Regression tests for MIC control semantics, max-length protection and post-fill readback.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "..", "content.js"), "utf8");

function functionSource(startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, `Missing source: ${startMarker}`);
  return source.slice(start, end);
}

const normalize = value => String(value || "")
  .toLowerCase()
  .replace(/\s+/g, "")
  .replace(/[：:：*＊()（）\[\]【】,，;；。.-_/\\]/g, "");

async function testCheckboxOtherCompanion() {
  const helperSource = functionSource(
    "  async function fillCheckboxGroupOrOther(",
    "\n  function normalizeVerificationText("
  );

  const supermarket = makeCheckbox("Supermarket", "1");
  const other = makeCheckbox("Other", "-1");
  const otherInput = { value: "", disabled: true, style: { display: "none" } };
  const block = {
    querySelectorAll: () => [supermarket, other],
    querySelector: () => other.checked ? otherInput : null
  };

  const choiceText = box => box.getAttribute("cz-html") || box.closest("label").textContent;
  const isOtherChoiceControl = box => box.value === "-1" || normalize(choiceText(box)) === "other";
  const fill = new Function(
    "splitValues",
    "isOtherChoiceControl",
    "choiceText",
    "sameOptionExact",
    "waitFor",
    "syncCheckedAttribute",
    "applyValue",
    "recordFillIssue",
    "normalizeVerificationText",
    "rememberControlBaseline",
    `${helperSource}\nreturn fillCheckboxGroupOrOther;`
  )(
    value => String(value || "").split(/\r?\n|[;；]/).map(item => item.trim()).filter(Boolean),
    isOtherChoiceControl,
    choiceText,
    (a, b) => normalize(a) === normalize(b),
    async predicate => Boolean(predicate()),
    (box, checked) => { box.checked = checked; },
    (control, value) => { control.value = value; return true; },
    () => {},
    value => String(value || "").replace(/^other\s*[:：=]\s*/i, "").replace(/\s+/g, " ").trim().toLowerCase(),
    () => {}
  );

  const ok = await fill(block, "Supermarket; Other: Cold Storage / Freezer Area", true, "适用门店");
  assert.equal(ok, true);
  assert.equal(supermarket.checked, true);
  assert.equal(other.checked, true);
  assert.equal(otherInput.value, "Cold Storage / Freezer Area");
  assert.equal(otherInput.disabled, false);
  assert.equal(otherInput.style.display, "");
}

function makeCheckbox(label, value) {
  return {
    value,
    checked: false,
    getAttribute(name) { return name === "cz-html" ? label : null; },
    closest() { return { textContent: label }; },
    click() { this.checked = !this.checked; }
  };
}

function testMaxLengthProtection() {
  const helperSource = functionSource(
    "  function fitControlValue(",
    "\n  function isRichModuleTextarea("
  );
  const diagnostics = [];
  const fit = new Function(
    "recordFillIssue",
    `${helperSource}\nreturn fitControlValue;`
  )((key, code, message, details) => diagnostics.push({ key, code, message, ...details }));

  const control = { getAttribute: name => name === "maxlength" ? "50" : null };
  assert.equal(fit(control, "x".repeat(50), "样品描述").length, 50);
  assert.equal(fit(control, "x".repeat(51), "样品描述"), null);
  assert.equal(diagnostics.length, 1);
  assert.equal(diagnostics[0].code, "MAX_LENGTH_EXCEEDED");
  assert.equal(diagnostics[0].maxLength, 50);
  assert.equal(diagnostics[0].actualLength, 51);
}

function testContextValueMatching() {
  const helperSource = functionSource(
    "  function contextValueMatches(",
    "\n  function recordFillIssue("
  );
  const matches = new Function(
    "splitValues",
    `${helperSource}\nreturn contextValueMatches;`
  )(value => String(value || "").split(/\r?\n|[;；]/).map(item => item.trim()).filter(Boolean));

  assert.equal(matches(
    "Supermarket; Other: Cold Storage / Freezer Area",
    {
      controlType: "checkbox-group",
      value: ["Supermarket", "Other: Cold Storage / Freezer Area"]
    }
  ), true);

  assert.equal(matches(
    "QR Code Display; Multi-language Text; Price + Barcode",
    {
      controlType: "select",
      value: "Other: QR Code Display; Multi-language Text; Price + Barcode"
    }
  ), true);

  assert.equal(matches(
    "SLIM-213BW-L low-temperature E-Paper ESL sample",
    { controlType: "text", value: "SLIM-213BW-L low-temperature black-and-white E-Pap" }
  ), false);
}

function testFieldResolutionAndReadback() {
  const findSource = functionSource(
    "  function findContextFieldForKey(",
    "\n  function contextValueMatches("
  );
  const findField = new Function("normalize", `${findSource}\nreturn findContextFieldForKey;`)(normalize);

  const fields = [
    { fieldName: "规格1值1", bulkFillFieldName: "规格值", value: "SLIM-213BW-L" },
    { fieldName: "关键词1", bulkFillFieldName: "关键词", value: "electronic shelf label" }
  ];
  assert.equal(findField(fields, "规格值1").fieldName, "规格1值1");
  assert.equal(findField(fields, "关键词").fieldName, "关键词1");

  const matchSource = functionSource(
    "  function contextValueMatches(",
    "\n  function recordFillIssue("
  );
  const matches = new Function(
    "splitValues",
    `${matchSource}\nreturn contextValueMatches;`
  )(value => String(value || "").split(/\r?\n|[;；]/).map(item => item.trim()).filter(Boolean));

  const validateSource = functionSource(
    "  function validateFilledEntries(",
    "\n  function findContextFieldForKey("
  );
  const validate = new Function(
    "extractProductEditContext",
    "findContextFieldForKey",
    "contextValueMatches",
    `${validateSource}\nreturn validateFilledEntries;`
  )(
    () => ({ sections: [{ fields: [{ fieldName: "样品描述", controlType: "text", value: "short" }] }] }),
    (allFields, key) => allFields.find(field => field.fieldName === key),
    matches
  );

  const result = validate([{ key: "样品描述", value: "long", target: "samplesDesc", score: 115 }]);
  assert.equal(result.passed.length, 0);
  assert.equal(result.failed.length, 1);
  assert.equal(result.failed[0].reason, "填充后回读值与预期不一致");
}

async function run() {
  await testCheckboxOtherCompanion();
  testMaxLengthProtection();
  testContextValueMatching();
  testFieldResolutionAndReadback();
  console.log("MIC_FILL_VALIDATION_TEST=PASS");
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
