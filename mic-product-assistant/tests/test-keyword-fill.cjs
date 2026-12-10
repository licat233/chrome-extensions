// Regression tests for repeated MIC keyword field rows and dynamic keyword slots.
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

const normalize = new Function(
  `${functionSource("  function normalize(", "\n  function compact(")}\nreturn normalize;`
)();

const splitValues = new Function(
  `${functionSource("  function splitValues(", "\n  function isMultiValueKey(")}\nreturn splitValues;`
)();

const parseBulkText = new Function(
  "cleanSectionName",
  "parseJsonEntries",
  "looksLikeContinuation",
  `${functionSource("  function parseBulkText(", "\n  function cleanSectionName(")}\nreturn parseBulkText;`
)(
  line => String(line || "").replace(/^#+\s*/, "").trim(),
  () => [],
  () => false
);

const collectKeywordValues = new Function(
  "normalize",
  "splitValues",
  `${functionSource("  function collectKeywordValues(", "\n  async function fillKeywords(")}\nreturn collectKeywordValues;`
)(normalize, splitValues);

const fillKeywordsSource = functionSource(
  "  async function fillKeywords(",
  "\n  async function getSequentialKeywordControl("
);

const expected = [
  "Electronic Shelf Label",
  "Low-Temperature Shelf Label",
  "Freezer Shelf Label",
  "Electronic Price Label",
  "ESL Shelf Label",
  "2.13-Inch Shelf Label",
  "E-Paper Shelf Label",
  "Black-and-White Shelf Label",
  "Wireless Shelf Label",
  "IP65 Shelf Label"
];

function repeatedKeywordEntries() {
  const text = ["# 基本信息", ...expected.map(value => `关键词：${value}`)].join("\n");
  return parseBulkText(text);
}

function makeFill(getControl, issues) {
  return new Function(
    "collectKeywordValues",
    "getSequentialKeywordControl",
    "applyValue",
    "recordFillIssue",
    `${fillKeywordsSource}\nreturn fillKeywords;`
  )(
    collectKeywordValues,
    getControl,
    (control, value) => { control.value = value; return true; },
    (key, code, message, details = {}) => issues.push({ key, code, message, ...details })
  );
}

async function testRepeatedKeywordRows() {
  const entries = repeatedKeywordEntries();
  assert.equal(entries.filter(entry => normalize(entry.key) === normalize("关键词")).length, 10);
  assert.deepEqual(collectKeywordValues(entries), expected);
}

function testSingleJoinedKeywordLine() {
  assert.deepEqual(
    collectKeywordValues([{ key: "关键词", value: expected.join("; ") }]),
    expected
  );
}

function testNumberedKeywordFields() {
  assert.deepEqual(
    collectKeywordValues(expected.map((value, index) => ({ key: `关键词${index + 1}`, value }))),
    expected
  );
}

async function testDynamicSlotFill() {
  const entries = repeatedKeywordEntries();
  const controls = [];
  const issues = [];
  const filled = [];
  const fill = makeFill(async (index, shouldApply) => {
    if (!controls[index] && shouldApply) controls[index] = { value: "" };
    return controls[index] || null;
  }, issues);

  await fill(entries, true, filled);
  assert.equal(filled.length, 10);
  assert.deepEqual(controls.map(control => control.value), expected);
  assert.equal(issues.length, 0);
}

async function testMissingDynamicSlotFailsExplicitly() {
  const entries = repeatedKeywordEntries();
  const controls = [{ value: "" }];
  const issues = [];
  const filled = [];
  const fill = makeFill(async index => controls[index] || null, issues);

  await fill(entries, true, filled);
  assert.equal(filled.length, 1);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].key, "关键词2");
  assert.equal(issues[0].code, "KEYWORD_SLOT_NOT_CREATED");
  assert.equal(issues[0].expected, expected[1]);
}

async function run() {
  await testRepeatedKeywordRows();
  testSingleJoinedKeywordLine();
  testNumberedKeywordFields();
  await testDynamicSlotFill();
  await testMissingDynamicSlotFailsExplicitly();
  console.log("MIC_KEYWORD_FILL_TEST=PASS");
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
