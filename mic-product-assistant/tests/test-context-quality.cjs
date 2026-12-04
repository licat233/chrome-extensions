// Regression tests for MIC Context extraction quality.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "..", "content.js"), "utf8");

function sliceBetween(startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, "Missing source block: " + startMarker);
  return source.slice(start, end);
}

const cleanText = value => String(value || "").replace(/\s+/g, " ").trim();

const getPreferredOptionLabel = new Function(
  "cleanText",
  sliceBetween("  function getPreferredOptionLabel(", "\n  function getFieldEncodingWarning(") +
    "\nreturn getPreferredOptionLabel;"
)(cleanText);

const getFieldEncodingWarning = new Function(
  sliceBetween("  function getFieldEncodingWarning(", "\n  function collectFieldLengthMetadata(") +
    "\nreturn getFieldEncodingWarning;"
)();

const collectFieldLengthMetadata = new Function(
  sliceBetween("  function collectFieldLengthMetadata(", "\n  function cleanText(") +
    "\nreturn collectFieldLengthMetadata;"
)();

function testOptionLabelFallback() {
  assert.equal(
    getPreferredOptionLabel(["400\uFFFD300 pixels", "400×300 pixels"]),
    "400×300 pixels",
    "A clean visible label must replace a corrupted cz-html value"
  );
  assert.equal(getPreferredOptionLabel(["Other", "Other"]), "Other");
  assert.equal(
    getPreferredOptionLabel(["400\uFFFD300 pixels"]),
    "400\uFFFD300 pixels",
    "If all sources are corrupted, preserve the source so the warning can expose it"
  );
}

function testEncodingWarnings() {
  const warning = getFieldEncodingWarning("产品属性", {
    fieldName: "分辨率",
    value: "Other: 250 x 128 pixels",
    options: ["400\uFFFD300 pixels", "Other"]
  });
  assert.equal(warning.code, "FIELD_TEXT_ENCODING_REPLACEMENT");
  assert.equal(warning.section, "产品属性");
  assert.deepEqual(warning.affectedValues, ["options[0]"]);
  assert.equal(
    getFieldEncodingWarning("产品属性", {
      fieldName: "显示技术",
      value: "Other: E-Paper",
      options: ["LCD", "Other"]
    }),
    null
  );
}

function testLengthMetadataCoverage() {
  const metadata = collectFieldLengthMetadata([
    {
      name: "基本信息",
      fields: [
        { fieldName: "产品名称", controlType: "textarea", maxLength: 160 },
        { fieldName: "关键词1", controlType: "textarea" },
        { fieldName: "中心词", controlType: "checkbox-group" }
      ]
    },
    {
      name: "FAQ",
      fields: [
        { fieldName: "FAQ问题1", controlType: "textarea", domLocator: "textarea.atom-faq__textarea" },
        { fieldName: "FAQ答案1", controlType: "textarea" }
      ]
    }
  ]);
  assert.equal(metadata.textControlCount, 4);
  assert.equal(metadata.maxLengthProvidedCount, 1);
  assert.equal(metadata.maxLengthNotProvidedCount, 3);
  assert.deepEqual(
    metadata.maxLengthNotProvidedFields.map(field => field.fieldName),
    ["关键词1", "FAQ问题1", "FAQ答案1"]
  );
  assert.match(metadata.interpretation, /不代表 MIC 平台没有其他长度限制/);
}

function testRepeatedControlIdentity() {
  const highlights = sliceBetween(
    "  function extractHighlights(",
    "\n  function extractProductAttributes("
  );
  assert.match(highlights, /domScope:\s*SECTION_ROOTS\.highlights/);
  assert.match(highlights, /domIndex:\s*index/);

  const faq = sliceBetween(
    "  function extractFaq(",
    "\n  function addControlField("
  );
  assert.match(faq, /domScope:\s*SECTION_ROOTS\.faq/);
  assert.match(faq, /domIndex:\s*domIndex\+\+/);

  const delivery = sliceBetween(
    "  function extractDelivery(",
    "\n  function extractSample("
  );
  assert.match(delivery, /domScope:\s*SECTION_ROOTS\.sent/);
  assert.match(delivery, /domIndex:\s*0/);

  const categorySchema = sliceBetween(
    "  function extractCategoryFormSchema(",
    "\n  function extractPageCapabilities("
  );
  assert.match(categorySchema, /domScope/);
  assert.match(categorySchema, /domIndex/);
  assert.match(categorySchema, /lengthMetadata/);
}

function testContractVersionsAndLengthExport() {
  assert.ok(source.includes('schema: "mic-product-edit-context/v1"'));
  assert.ok(source.includes('schema: "mic-category-form-schema/v1"'));
  assert.ok(source.includes('contractVersion: "1.3"'));
  assert.ok(source.includes('contractVersion: "1.2"'));
  assert.match(source, /lengthMetadata,/);
  assert.match(source, /FIELD_TEXT_ENCODING_REPLACEMENT/);
}

function run() {
  testOptionLabelFallback();
  testEncodingWarnings();
  testLengthMetadataCoverage();
  testRepeatedControlIdentity();
  testContractVersionsAndLengthExport();
  console.log("MIC_CONTEXT_QUALITY_TEST=PASS");
}

run();
