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

const optionLabelHelpers = new Function(
  "cleanText",
  sliceBetween("  function normalizeOptionLabelForField(", "\n  function getFieldEncodingWarning(") +
    "\nreturn { normalizeOptionLabelForField, getPreferredOptionLabel, getOptionLabelRepairs };"
)(cleanText);
const { normalizeOptionLabelForField, getPreferredOptionLabel, getOptionLabelRepairs } = optionLabelHelpers;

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
    getPreferredOptionLabel(["400\uFFFD300 pixels", "400×300 pixels"], "Resolution"),
    "400×300 pixels",
    "A clean visible label must replace a corrupted cz-html value"
  );
  assert.equal(getPreferredOptionLabel(["Other", "Other"]), "Other");
  assert.equal(
    getPreferredOptionLabel(["400\uFFFD300 pixels"]),
    "400\uFFFD300 pixels",
    "Unknown fields must preserve damaged source labels rather than guess"
  );
  assert.equal(
    getPreferredOptionLabel(["400\uFFFD300 pixels"], "Resolution"),
    "400 × 300 pixels"
  );
  assert.equal(
    getPreferredOptionLabel(["250\uFFFD122 pixels"], "分辨率"),
    "250 × 122 pixels"
  );
  assert.equal(
    getPreferredOptionLabel(["Model\uFFFDA"], "Model"),
    "Model\uFFFDA",
    "The repair must not rewrite replacement characters in unrelated fields"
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
      fieldName: "分辨率",
      value: "Other: 250 x 128 pixels",
      options: ["400 × 300 pixels", "250 × 122 pixels", "Other"],
      optionLabelRepairs: [{
        optionValue: "vTCtmEcGaSiX",
        normalizedLabel: "400 × 300 pixels",
        sourceHadReplacementCharacter: true,
        normalization: "numeric-resolution-separator-to-multiplication-sign"
      }]
    }),
    null,
    "Successfully normalized options must not remain an unresolved encoding warning"
  );
  assert.equal(
    getFieldEncodingWarning("产品属性", {
      fieldName: "显示技术",
      value: "Other: E-Paper",
      options: ["LCD", "Other"]
    }),
    null
  );
}

function testSelectLabelsUseVisibleTextOnly() {
  const selectedOptionText = new Function(
    "getPreferredOptionLabel",
    sliceBetween("  function selectedOptionText(", "\n  function selectOptions(") +
      "\nreturn selectedOptionText;"
  )(getPreferredOptionLabel);
  const selectOptions = new Function(
    "getPreferredOptionLabel",
    sliceBetween("  function selectOptions(", "\n  function uniqueOptions(") +
      "\nreturn selectOptions;"
  )(getPreferredOptionLabel);
  const damaged = {
    getAttribute: name => name === "cz-html" ? "400\uFFFD300 pixels" : null,
    textContent: "400\uFFFD300 pixels",
    value: "internal-option-17",
    selected: true
  };
  const other = {
    getAttribute: () => "Other",
    textContent: "Other",
    value: "-1",
    selected: false
  };
  const select = { selectedOptions: [damaged], options: [damaged, other] };
  assert.equal(selectedOptionText(select, "分辨率"), "400 × 300 pixels");
  assert.deepEqual(selectOptions(select, "Resolution"), ["400 × 300 pixels", "Other"]);

  const repairs = getOptionLabelRepairs(select, "Resolution");
  assert.deepEqual(repairs, [{
    optionValue: "internal-option-17",
    normalizedLabel: "400 × 300 pixels",
    sourceHadReplacementCharacter: true,
    normalization: "numeric-resolution-separator-to-multiplication-sign"
  }]);

  assert.equal(selectedOptionText(select, "Product Model"), "400\uFFFD300 pixels");
}

function testActualSelectMatchingUsesNormalizedResolutionLabel() {
  const matchesSelectOptionLabel = new Function(
    "normalizeOptionLabelForField",
    "sameOptionExact",
    sliceBetween("  function matchesSelectOptionLabel(", "\n  function sameOptionExact(") +
      "\nreturn matchesSelectOptionLabel;"
  )(
    normalizeOptionLabelForField,
    (value, label) => {
      const normalize = input => String(input ?? "").replace(/\s+/g, " ").trim().toLowerCase().replace(/×/g, "x");
      return Boolean(normalize(value) && normalize(value) === normalize(label));
    }
  );
  const option = {
    value: "vTCtmEcGaSiX",
    textContent: "400\uFFFD300 pixels",
    getAttribute: name => name === "cz-html" ? "400\uFFFD300 pixels" : null
  };
  const secondOption = {
    value: "eTsfxSkjrvIK",
    textContent: "250\uFFFD122 pixels",
    getAttribute: name => name === "cz-html" ? "250\uFFFD122 pixels" : null
  };

  assert.equal(matchesSelectOptionLabel("400 x 300 pixels", option, "分辨率"), true);
  assert.equal(matchesSelectOptionLabel("250 x 122 pixels", secondOption, "Resolution"), true);
  assert.equal(matchesSelectOptionLabel("400 x 300 pixels", option, "Product Model"), false);

  const fillSource = sliceBetween("  async function fillSelectOrOther(", "\n  function matchesSelectOptionLabel(");
  assert.match(fillSource, /matchesSelectOptionLabel\(rawValue, item, key\)/);
}

function testScopedDomIndexHelper() {
  const controls = [
    { locator: "textarea.shared" },
    { locator: "textarea.shared" },
    { locator: "textarea.shared" }
  ];
  const scope = {
    querySelectorAll: selector => selector === "textarea.shared" ? controls : []
  };
  const documentStub = {
    querySelector: selector => selector === ".scope" ? scope : null
  };
  const getScopedDomIndex = new Function(
    "document",
    "getDomLocator",
    sliceBetween("  function getScopedDomIndex(", "\n  function cssEscape(") +
      "\nreturn getScopedDomIndex;"
  )(documentStub, control => control?.locator || "");
  assert.equal(getScopedDomIndex(".scope", controls[2]), 2);
  assert.equal(getScopedDomIndex(".scope", controls[0]), 0);
  assert.equal(getScopedDomIndex(".missing", controls[0]), -1);
  assert.equal(getScopedDomIndex(".scope", null), -1);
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
  assert.match(highlights, /domIndex:\s*getScopedDomIndex\(SECTION_ROOTS\.highlights, control\)/);

  const faq = sliceBetween(
    "  function extractFaq(",
    "\n  function addControlField("
  );
  assert.match(faq, /domScope:\s*SECTION_ROOTS\.faq/);
  assert.match(faq, /domIndex:\s*getScopedDomIndex\(SECTION_ROOTS\.faq, controls\[0\]\)/);
  assert.match(faq, /domIndex:\s*getScopedDomIndex\(SECTION_ROOTS\.faq, controls\[1\]\)/);

  const delivery = sliceBetween(
    "  function extractDelivery(",
    "\n  function extractSample("
  );
  assert.match(delivery, /domScope:\s*SECTION_ROOTS\.sent/);
  assert.match(delivery, /getScopedDomIndex\(SECTION_ROOTS\.sent, portControl\)/);

  const categorySchema = sliceBetween(
    "  function extractCategoryFormSchema(",
    "\n  function extractPageCapabilities("
  );
  assert.match(categorySchema, /domScope/);
  assert.match(categorySchema, /domIndex/);
  assert.match(categorySchema, /lengthMetadata/);
}

function testCategorySchemaPreservesDisabledState() {
  const extractCategoryFormSchema = new Function(
    "extractProductEditContext",
    "collectFieldLengthMetadata",
    "getFieldEncodingWarning",
    "extractPageCapabilities",
    sliceBetween(
      "  function extractCategoryFormSchema(",
      "\n  function extractPageCapabilities("
    ) + "\nreturn extractCategoryFormSchema;"
  )(
    () => ({
      extractedAt: "2026-12-04T06:48:25.414Z",
      page: { category: "Electronic Price Tag" },
      capabilities: {},
      sections: [{
        name: "FOB价格设置",
        fields: [
          {
            fieldName: "最小起订量设置",
            bulkFillFieldName: "最小起订量设置",
            fieldOrigin: "mic_builtin",
            fieldType: "页面字段（MIC 默认）",
            required: true,
            controlType: "radio-group",
            active: false,
            disabled: true,
            valueState: "unchanged_from_initial",
            value: "混批最小起订量",
            options: ["单规格最小起订量", "混批最小起订量"]
          },
          {
            fieldName: "规格库存",
            bulkFillFieldName: "规格库存",
            fieldOrigin: "mic_builtin",
            fieldType: "页面字段（MIC 默认）",
            required: false,
            controlType: "text",
            active: true,
            disabled: false,
            valueState: "unchanged_from_initial",
            value: "0",
            maxLength: 9
          },
          {
            fieldName: "FOB价格模式",
            bulkFillFieldName: "FOB价格模式",
            fieldOrigin: "mic_builtin",
            fieldType: "页面字段（MIC 默认）",
            required: false,
            controlType: "radio-group",
            value: "一口价/按规格价格销售"
          },
          {
            fieldName: "当前产品自定义属性",
            bulkFillFieldName: "当前产品自定义属性",
            fieldOrigin: "user_added_custom_attribute",
            fieldType: "自定义属性（手动添加）",
            required: false,
            controlType: "text",
            value: "示例值"
          }
        ]
      }]
    }),
    sections => ({ textControlCount: 0, maxLengthProvidedCount: 0, maxLengthNotProvidedCount: 0, maxLengthNotProvidedFields: [] }),
    () => null,
    () => ({})
  );

  const schema = extractCategoryFormSchema();
  assert.equal(schema.schema, "mic-category-form-schema/v1");
  assert.equal(schema.contractVersion, "1.3");
  const fields = schema.sections.flatMap(section => section.fields);
  const moq = fields.find(field => field.fieldName === "最小起订量设置");
  const stock = fields.find(field => field.fieldName === "规格库存");
  assert.equal(moq.active, false);
  assert.equal(moq.disabled, true, "Category Schema must preserve disabled radio state");
  assert.equal(stock.active, true);
  assert.equal(stock.disabled, false, "Category Schema must preserve enabled input state");
  assert.equal(Object.hasOwn(moq, "value"), false, "Category Schema must not retain product values");
  assert.equal(Object.hasOwn(stock, "value"), false, "Category Schema must not retain product values");
  assert.equal(Object.hasOwn(moq, "valueState"), false, "Category Schema must not retain current-page value state");
  assert.equal(Object.hasOwn(stock, "valueState"), false, "Category Schema must not retain current-page value state");
  const fobMode = fields.find(field => field.fieldName === "FOB价格模式");
  assert.ok(fobMode, "Category Schema must retain the real FOB price mode field");
  assert.equal(fobMode.controlType, "radio-group");
  assert.deepEqual(fobMode.options, ["一口价销售", "按规格价格销售", "阶梯价销售", "区间价销售", "可洽谈"]);
  assert.equal(Object.hasOwn(fobMode, "value"), false, "Category Schema must not retain the current FOB mode selection");
  assert.equal(Object.hasOwn(fobMode, "valueState"), false, "Category Schema must not retain the current FOB mode value state");
  assert.equal(fields.some(field => field.fieldName === "当前产品自定义属性"), false);
}

function testControlValueState() {
  const helpers = new Function(
    "controlInitialSnapshots",
    sliceBetween("  function readControlSnapshot(", "\n  function getControlGroupValueState(") +
      sliceBetween("  function getControlGroupValueState(", "\n  function summarizeContextFields(") +
      "\nreturn { getControlValueState, getControlGroupValueState, rememberControlBaseline };"
  )(new WeakMap());
  const { getControlValueState, getControlGroupValueState, rememberControlBaseline } = helpers;

  const text = { tagName: "INPUT", type: "text", value: "", defaultValue: "" };
  assert.equal(getControlValueState(text), "unchanged_from_initial");
  text.value = "25";
  text.defaultValue = "25";
  assert.equal(getControlValueState(text), "changed_since_initial", "Fill code changing defaultValue must not overwrite the captured baseline");
  assert.equal(getControlValueState(text), "changed_since_initial", "Repeated readbacks must retain the first baseline");

  const radio = { tagName: "INPUT", type: "radio", checked: false, defaultChecked: false };
  assert.equal(getControlValueState(radio), "unchanged_from_initial");
  radio.checked = true;
  radio.defaultChecked = true;
  assert.equal(getControlValueState(radio), "changed_since_initial");

  const optionA = { value: "a", selected: true, defaultSelected: true };
  const optionB = { value: "b", selected: false, defaultSelected: false };
  const select = { tagName: "SELECT", multiple: false, options: [optionA, optionB] };
  assert.equal(getControlValueState(select), "unchanged_from_initial");
  optionA.selected = false;
  optionA.defaultSelected = false;
  optionB.selected = true;
  optionB.defaultSelected = true;
  assert.equal(getControlValueState(select), "changed_since_initial");

  const first = { tagName: "INPUT", type: "checkbox", checked: false, defaultChecked: false };
  const second = { tagName: "INPUT", type: "checkbox", checked: true, defaultChecked: true };
  assert.equal(getControlGroupValueState([first, second]), "unchanged_from_initial");
  first.checked = true;
  first.defaultChecked = true;
  assert.equal(getControlGroupValueState([first, second]), "changed_since_initial");
  assert.equal(getControlGroupValueState([]), "not_comparable");

  const dynamic = { tagName: "INPUT", type: "text", value: "", defaultValue: "" };
  rememberControlBaseline(dynamic);
  dynamic.value = "created-after-first-extract";
  dynamic.defaultValue = dynamic.value;
  assert.equal(getControlValueState(dynamic), "changed_since_initial");
}
function testContextSummaryDistinguishesNonEmptyFromInitialState() {
  const hasExtractedValue = new Function(
    sliceBetween("  function hasExtractedValue(", "\n  function getControlValueState(") +
      "\nreturn hasExtractedValue;"
  )();
  const summarizeContextFields = new Function(
    "hasExtractedValue",
    sliceBetween("  function summarizeContextFields(", "\n  function getPreferredOptionLabel(") +
      "\nreturn summarizeContextFields;"
  )(hasExtractedValue);

  const summary = summarizeContextFields([
    { value: "请选择", valueState: "placeholder" },
    { value: "个", valueState: "unchanged_from_initial" },
    { value: "0", valueState: "changed_since_initial" },
    { value: "", valueState: "unchanged_from_initial" },
    { value: "", valueState: "not_rendered" },
    { value: "", valueState: "not_comparable" },
    { value: [], valueState: "unchanged_from_initial" }
  ]);

  assert.equal(summary.nonEmptyFieldCount, 3);
  assert.deepEqual(summary.valueStateCounts, {
    unchanged_from_initial: 3,
    changed_since_initial: 1,
    placeholder: 1,
    not_rendered: 1,
    not_comparable: 1
  });
}

function testContractVersionsAndLengthExport() {
  assert.ok(source.includes('schema: "mic-product-edit-context/v1"'));
  assert.ok(source.includes('schema: "mic-category-form-schema/v1"'));
  assert.ok(source.includes('contractVersion: "1.6"'));
  assert.ok(source.includes('contractVersion: "1.3"'));
  assert.match(source, /lengthMetadata,/);
  assert.match(source, /FIELD_TEXT_ENCODING_REPLACEMENT/);
  assert.ok(source.includes("selectOptions(select, optionLabelContext)"));
  assert.ok(source.includes("selectedOptionText(select, optionLabelContext)"));
  assert.ok(source.includes("getOptionLabelRepairs(select, optionLabelContext)"));
  assert.match(source, /optionLabelRepairs/);
  assert.match(source, /typeof field\.disabled === "boolean"/);
  assert.match(source, /valueStateSemantics:/);
  assert.match(source, /nonEmptyFieldCount:/);
  assert.match(source, /valueStateCounts/);
  assert.doesNotMatch(source, /populatedFieldCount:/);
}

function run() {
  testOptionLabelFallback();
  testEncodingWarnings();
  testSelectLabelsUseVisibleTextOnly();
  testActualSelectMatchingUsesNormalizedResolutionLabel();
  testScopedDomIndexHelper();
  testLengthMetadataCoverage();
  testRepeatedControlIdentity();
  testCategorySchemaPreservesDisabledState();
  testControlValueState();
  testContextSummaryDistinguishesNonEmptyFromInitialState();
  testContractVersionsAndLengthExport();
  console.log("MIC_CONTEXT_QUALITY_TEST=PASS");
}

run();
