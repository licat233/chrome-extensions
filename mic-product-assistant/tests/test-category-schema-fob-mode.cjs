// Regression tests for retaining FOB price mode in reusable MIC Category Schemas.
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

function testCategorySchemaKeepsFOBModeButRemovesCurrentValues() {
  const context = {
    extractedAt: "2026-12-10T00:00:00.000Z",
    page: { category: "Electronic Price Tag" },
    capabilities: { centerWordMode: "single" },
    sections: [
      {
        name: "基本信息",
        fields: [
          {
            fieldName: "产品分组",
            bulkFillFieldName: "产品分组",
            fieldOrigin: "mic_builtin",
            fieldType: "页面字段（MIC 默认）",
            required: false,
            controlType: "select",
            value: "Current Product Group",
            options: ["Current Product Group"]
          }
        ]
      },
      {
        name: "FOB价格设置",
        fields: [
          {
            fieldName: "FOB价格模式",
            bulkFillFieldName: "FOB价格模式",
            fieldOrigin: "mic_builtin",
            fieldType: "页面字段（MIC 默认）",
            required: false,
            controlType: "radio-group",
            value: "按规格价格销售",
            valueState: "changed_since_initial",
            options: ["一口价销售", "按规格价格销售", "阶梯价销售", "区间价销售", "可洽谈"],
            active: true,
            disabled: false,
            domLocator: "input[name='fobPriceType']",
            domScope: ".bd.J-bd[data-anchor='skuFob']",
            domIndex: 0
          },
          {
            fieldName: "最小起订量设置",
            bulkFillFieldName: "最小起订量设置",
            fieldOrigin: "mic_builtin",
            fieldType: "页面字段（MIC 默认）",
            required: true,
            controlType: "radio-group",
            value: "单规格最小起订量",
            options: ["单规格最小起订量", "混批最小起订量"],
            active: false,
            disabled: true
          }
        ]
      }
    ]
  };

  const extractCategoryFormSchema = new Function(
    "extractProductEditContext",
    "cleanText",
    "collectFieldLengthMetadata",
    "getFieldEncodingWarning",
    sliceBetween("  function extractCategoryFormSchema() {", "\n  function extractPageCapabilities() {") +
      "\nreturn extractCategoryFormSchema;"
  )(
    () => context,
    value => String(value || "").trim(),
    () => [],
    () => null
  );

  const schema = extractCategoryFormSchema();
  assert.equal(schema.schema, "mic-category-form-schema/v1");
  assert.equal(schema.category.label, "Electronic Price Tag");

  const fobSection = schema.sections.find(section => section.name === "FOB价格设置");
  assert.ok(fobSection, "FOB section must remain in the Category Schema");
  const mode = fobSection.fields.find(field => field.fieldName === "FOB价格模式");
  assert.ok(mode, "FOB price mode must remain a reusable Bulk Fill field");
  assert.equal(mode.fieldOrigin, "mic_builtin");
  assert.equal(mode.controlType, "radio-group");
  assert.deepEqual(mode.options, ["一口价销售", "按规格价格销售", "阶梯价销售", "区间价销售", "可洽谈"]);
  assert.equal(mode.active, true);
  assert.equal(mode.disabled, false);
  assert.equal(mode.domScope, ".bd.J-bd[data-anchor='skuFob']");
  assert.equal(mode.domIndex, 0);
  assert.equal(Object.hasOwn(mode, "value"), false, "Current product selection must not leak into the reusable Schema");
  assert.equal(Object.hasOwn(mode, "valueState"), false, "Current product value state must not leak into the reusable Schema");

  assert.equal(schema.sections.some(section => section.name === "基本信息"), false,
    "The current product group is page state, not a reusable Category Schema field");
  assert.equal(schema.summary.excludedNonBulkFillFieldCount, 1);
  assert.equal(schema.source.productValuesRemoved, true);
}

function testFOBModeExtractionIncludesControlState() {
  const label = { visible: true };
  const formItem = {};
  const radio = {
    value: "0",
    checked: true,
    disabled: false,
    closest(selector) {
      if (selector === "label") return label;
      if (selector === ".form-item") return formItem;
      return null;
    }
  };
  const root = {
    querySelectorAll(selector) {
      if (selector === "input[name='fobPriceType']") return [radio];
      return [];
    }
  };
  const extractFobPricing = new Function(
    "findSectionRoot",
    "addFobControlField",
    "addFobChoiceGroupField",
    "getSkuPriceRows",
    "getControlGroupValueState",
    "getFobPriceModeLabel",
    "isVisible",
    "getScopedDomIndex",
    "isRequiredField",
    "SECTION_ROOTS",
    sliceBetween("  function extractFobPricing(", "\n  function extractUnit(") +
      "\nreturn extractFobPricing;"
  )(
    () => root,
    () => {},
    () => {},
    () => [],
    () => "unchanged_from_initial",
    () => "按规格价格销售",
    element => Boolean(element && element.visible),
    () => 0,
    () => false,
    { specSku: ".bd.J-bd[data-anchor='skuFob']" }
  );

  const section = { fields: [] };
  extractFobPricing(section, (_target, field) => section.fields.push(field));
  const mode = section.fields.find(field => field.fieldName === "FOB价格模式");
  assert.ok(mode);
  assert.equal(mode.fieldOrigin, "mic_builtin");
  assert.equal(mode.active, true);
  assert.equal(mode.disabled, false);
  assert.equal(mode.domScope, ".bd.J-bd[data-anchor='skuFob']");
  assert.equal(mode.domIndex, 0);
}

function testMissingFOBModeControlDoesNotCreatePhantomField() {
  const root = { querySelectorAll: () => [] };
  const extractFobPricing = new Function(
    "findSectionRoot",
    "addFobControlField",
    "addFobChoiceGroupField",
    "getSkuPriceRows",
    "getControlGroupValueState",
    "getFobPriceModeLabel",
    "isVisible",
    "getScopedDomIndex",
    "isRequiredField",
    "SECTION_ROOTS",
    sliceBetween("  function extractFobPricing(", "\n  function extractUnit(") +
      "\nreturn extractFobPricing;"
  )(
    () => root,
    () => {},
    () => {},
    () => [],
    () => "unchanged_from_initial",
    () => "",
    () => false,
    () => 0,
    () => false,
    { specSku: ".bd.J-bd[data-anchor='skuFob']" }
  );

  const section = { fields: [] };
  extractFobPricing(section, (_target, field) => section.fields.push(field));
  assert.equal(section.fields.some(field => field.fieldName === "FOB价格模式"), false);
}

testCategorySchemaKeepsFOBModeButRemovesCurrentValues();
testFOBModeExtractionIncludesControlState();
testMissingFOBModeControlDoesNotCreatePhantomField();

console.log("MIC_CATEGORY_SCHEMA_FOB_MODE_TEST=PASS");
