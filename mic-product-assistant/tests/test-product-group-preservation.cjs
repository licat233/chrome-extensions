// Regression tests for preserving the existing MIC product group selector.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "..", "content.js"), "utf8");

function functionSource(startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, "Missing source: " + startMarker);
  return source.slice(start, end);
}

const normalize = value => String(value || "")
  .toLowerCase()
  .replace(/\s+/g, "")
  .replace(/[：:：*＊()（）\[\]【】,，;；。. \-_/\\]/g, "");

const normalizeProductGroupLabel = new Function(
  "normalize",
  functionSource("  function normalizeProductGroupLabel(", "\n  function sameProductGroupState(") +
    "\nreturn normalizeProductGroupLabel;"
)(normalize);

const sameProductGroupState = new Function(
  "normalizeProductGroupLabel",
  functionSource("  function sameProductGroupState(", "\n  function verifyProductGroupPreserved(") +
    "\nreturn sameProductGroupState;"
)(normalizeProductGroupLabel);

function testReadProductGroupSnapshot() {
  const groupInput = { value: "group-17" };
  const labelNode = {
    textContent: "Electronic Price Tag > ESL (Ink price tag )",
    cloneNode() {
      return { textContent: this.textContent, querySelectorAll: () => [] };
    }
  };
  const groupRoot = {
    querySelector(selector) {
      if (selector.startsWith(".J-selector-text")) return labelNode;
      if (selector.includes("groupId")) return groupInput;
      return null;
    }
  };
  const root = {
    querySelector(selector) {
      if (selector === "[data-anchor='groupId']") return groupRoot;
      if (selector.includes("groupId")) return groupInput;
      return null;
    }
  };
  const read = new Function(
    "document", "findSectionRoot", "cleanText",
    functionSource("  function readProductGroupState(", "\n  function normalizeProductGroupLabel(") +
      "\nreturn readProductGroupState;"
  )(
    {},
    () => root,
    value => String(value || "").replace(/\s+/g, " ").trim()
  );

  assert.deepEqual(read(), {
    label: "Electronic Price Tag > ESL (Ink price tag )",
    id: "group-17"
  });
}

function testProductGroupChangeIsDetected() {
  const original = {
    label: "Electronic Price Tag > ESL (Ink price tag )",
    id: "group-17"
  };
  assert.equal(sameProductGroupState(original, { ...original }), true);
  assert.equal(sameProductGroupState(original, { label: "请选择", id: "" }), false);
  assert.equal(sameProductGroupState(original, { label: original.label, id: "group-18" }), false);
  assert.equal(sameProductGroupState({ label: original.label, id: "" }, { label: original.label, id: "group-17" }), true);
  assert.equal(sameProductGroupState({ label: "", id: "" }, { label: "请选择", id: "" }), true);
  assert.equal(normalizeProductGroupLabel("请选择"), "");

  const diagnostics = [];
  const verify = new Function(
    "readProductGroupState", "sameProductGroupState", "recordFillIssue", "activeFillDiagnostics",
    functionSource("  function verifyProductGroupPreserved(", "\n  function readPageIdentity(") +
      "\nreturn verifyProductGroupPreserved;"
  )(
    () => ({ label: "请选择", id: "" }),
    sameProductGroupState,
    (key, code, message, details) => diagnostics.push({ key, code, message, ...details }),
    diagnostics
  );

  const identity = { productGroup: original };
  assert.equal(verify(identity, "标题与中心词处理后"), false);
  assert.equal(verify(identity, "全部字段填充后"), false);
  assert.equal(diagnostics.length, 1, "The same group regression must be reported only once");
  assert.equal(diagnostics[0].code, "PRODUCT_GROUP_CHANGED");
  assert.equal(diagnostics[0].expected, original.label);
  assert.equal(diagnostics[0].actual, "请选择");
}

function testBlurTargetCannotClickAnotherFormItem() {
  const body = { nodeName: "BODY" };
  const document = { body, documentElement: { nodeName: "HTML" } };
  const dispatched = [];
  const clickOutside = new Function(
    "document", "dispatchMouseIntent",
    functionSource("  function clickOutsideControl(", "\n  function waitForFreshMatchingCenterWord(") +
      "\nreturn clickOutsideControl;"
  )(document, target => dispatched.push(target));

  clickOutside({ nodeName: "TEXTAREA" });
  assert.deepEqual(dispatched, [body], "Only the neutral body may receive the synthetic blur click");
  assert.match(source, /productGroup:\s*readProductGroupState\(\)/);
  assert.match(source, /verifyProductGroupPreserved\(pageIdentity, "标题与中心词处理后"\)/);
  assert.match(source, /verifyProductGroupPreserved\(pageIdentity, "全部字段填充后"\)/);
  assert.match(source, /const fallback = document\.body \|\| document\.documentElement/);
}

function run() {
  testReadProductGroupSnapshot();
  testProductGroupChangeIsDetected();
  testBlurTargetCannotClickAnotherFormItem();
  console.log("MIC_PRODUCT_GROUP_PRESERVATION_TEST=PASS");
}

run();
