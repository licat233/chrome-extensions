// Regression tests for FOB SKU pricing Context extraction.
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

const SECTION_ROOTS = { specSku: ".bd.J-bd[data-anchor='skuFob']" };
const isVisible = control => Boolean(control.visible);
const isRequiredField = () => false;
const getDomLocator = control => "input[name='" + control.name + "']";
const getScopedDomIndex = () => 0;
const choiceText = control => control.label;
const selectedOptionText = () => "";
const selectOptions = () => [];
const getControlValueState = () => "unchanged_from_initial";
const getControlGroupValueState = () => "unchanged_from_initial";

const addControlField = new Function(
  "isRequiredField", "selectedOptionText", "selectOptions", "getDomLocator", "getControlValueState",
  sliceBetween("  function addControlField(", "\n  function addFobControlField(") +
    "\nreturn addControlField;"
)(isRequiredField, selectedOptionText, selectOptions, getDomLocator, getControlValueState);

const addFobControlField = new Function(
  "addControlField", "isVisible",
  sliceBetween("  function addFobControlField(", "\n  function addFobChoiceGroupField(") +
    "\nreturn addFobControlField;"
)(addControlField, isVisible);

const addFobChoiceGroupField = new Function(
  "isRequiredField", "choiceText", "isVisible", "getDomLocator", "getScopedDomIndex", "SECTION_ROOTS", "getControlGroupValueState",
  sliceBetween("  function addFobChoiceGroupField(", "\n  function addChoiceGroupField(") +
    "\nreturn addFobChoiceGroupField;"
)(isRequiredField, choiceText, isVisible, getDomLocator, getScopedDomIndex, SECTION_ROOTS, getControlGroupValueState);

let currentRoot = null;
const extractFobPricing = new Function(
  "findSectionRoot", "addFobControlField", "addFobChoiceGroupField", "getSkuPriceRows", "getControlGroupValueState",
  sliceBetween("  function extractFobPricing(", "\n  function extractUnit(") +
    "\nreturn extractFobPricing;"
)(() => currentRoot, addFobControlField, addFobChoiceGroupField, root => root.rows, getControlGroupValueState);

function input(name, value, options = {}) {
  return {
    name, value, type: "text", tagName: "INPUT",
    disabled: Boolean(options.disabled),
    visible: Boolean(options.visible),
    checked: Boolean(options.checked),
    label: options.label || "",
    getAttribute: key => key === "maxlength" ? String(options.maxLength || 0) : null,
    closest: () => ({}),
    getBoundingClientRect: () => ({
      width: options.visible ? 20 : 0,
      height: options.visible ? 20 : 0
    }),
    parentElement: {}
  };
}

function makeContext({ enabled = false, strategy = "" } = {}) {
  const mode = input("fobPriceType", "0", { checked: true, visible: true, label: "一口价销售" });
  const strategyControls = [
    input("pricingStrategy", "2", {
      disabled: !enabled, visible: enabled, checked: strategy === "单规格最小起订量",
      label: "单规格最小起订量"
    }),
    input("pricingStrategy", "3", {
      disabled: !enabled, visible: enabled, checked: strategy === "混批最小起订量",
      label: "混批最小起订量"
    })
  ];
  const rowControls = {
    skuMinOrder: input("skuMinOrder_one", "", { disabled: !enabled, visible: enabled, maxLength: 8 }),
    skuCode: input("skuCode_one", "", { disabled: !enabled, visible: enabled, maxLength: 50 }),
    skuStock: input("skuStock_one", "0", { disabled: !enabled, visible: enabled, maxLength: 9 }),
    skuPrice: input("skuPrice_one", "", { disabled: !enabled, visible: enabled, maxLength: 13 })
  };
  const row = {
    querySelector: selector => {
      if (selector.includes("skuMinOrder")) return rowControls.skuMinOrder;
      if (selector.includes("skuCode")) return rowControls.skuCode;
      if (selector.includes("skuStock")) return rowControls.skuStock;
      if (selector.includes("skuPrice")) return rowControls.skuPrice;
      return null;
    }
  };
  currentRoot = {
    rows: [row],
    querySelectorAll: selector => {
      if (selector === "input[name='fobPriceType']") return [mode];
      if (selector === "input[name='pricingStrategy']") return strategyControls;
      return [];
    }
  };
  const section = { fields: [] };
  extractFobPricing(section, (_target, field) => section.fields.push(field));
  return section.fields;
}

function testInactiveDefaultsAreNotReportedAsActive() {
  const fields = makeContext();
  const strategy = fields.find(field => field.fieldName === "最小起订量设置");
  assert.ok(strategy, "MOQ strategy radio-group must be extracted");
  assert.deepEqual(strategy.options, ["单规格最小起订量", "混批最小起订量"]);
  assert.equal(strategy.value, "");
  assert.equal(strategy.active, false);
  assert.equal(strategy.disabled, true);

  const moq = fields.find(field => field.fieldName === "规格最小起订量");
  const price = fields.find(field => field.fieldName === "规格单价");
  const stock = fields.find(field => field.fieldName === "规格库存");
  assert.equal(moq.value, "");
  assert.equal(price.value, "");
  assert.equal(stock.value, "0", "Keep the raw page value for diagnosis");
  for (const field of [moq, price, stock]) {
    assert.equal(field.active, false);
    assert.equal(field.disabled, true);
  }
}

function testEnabledStrategyAndInputsExposeCurrentValues() {
  const fields = makeContext({ enabled: true, strategy: "单规格最小起订量" });
  const strategy = fields.find(field => field.fieldName === "最小起订量设置");
  assert.equal(strategy.value, "单规格最小起订量");
  assert.equal(strategy.active, true);
  assert.equal(strategy.disabled, false);

  for (const name of ["规格最小起订量", "规格单价", "规格库存"]) {
    const field = fields.find(item => item.fieldName === name);
    assert.equal(field.active, true);
    assert.equal(field.disabled, false);
  }
}

testInactiveDefaultsAreNotReportedAsActive();
testEnabledStrategyAndInputsExposeCurrentValues();
console.log("MIC_FOB_PRICING_CONTEXT_TEST=PASS");
