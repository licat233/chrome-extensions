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
const getFobPriceModeLabel = new Function(
  "isVisible", "cleanText",
  sliceBetween("  function getFobPriceModeLabel(", "\n  function resolveFilledFieldIdentity(") +
    "\nreturn getFobPriceModeLabel;"
)(element => Boolean(element.visible), value => String(value || "").trim());

const extractFobPricing = new Function(
  "findSectionRoot", "addFobControlField", "addFobChoiceGroupField", "getSkuPriceRows", "getControlGroupValueState", "getFobPriceModeLabel",
  "isVisible", "getScopedDomIndex", "isRequiredField", "SECTION_ROOTS",
  sliceBetween("  function extractFobPricing(", "\n  function extractUnit(") +
    "\nreturn extractFobPricing;"
)(
  () => currentRoot,
  addFobControlField,
  addFobChoiceGroupField,
  root => root.rows,
  getControlGroupValueState,
  getFobPriceModeLabel,
  isVisible,
  getScopedDomIndex,
  isRequiredField,
  SECTION_ROOTS
);

function input(name, value, options = {}) {
  return {
    name, value, type: "text", tagName: "INPUT",
    disabled: Boolean(options.disabled),
    visible: Boolean(options.visible),
    checked: Boolean(options.checked),
    label: options.label || "",
    getAttribute: key => key === "maxlength" ? String(options.maxLength || 0) : null,
    closest: () => ({ visible: Boolean(options.visible) }),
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
    querySelector: () => null,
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

function testFixedSkuFieldsFillFromFobRootAndKeepZero() {
  const input = (name, value = "") => ({
    name, value, disabled: true,
    removeAttribute(name) { if (name === "disabled") this.disabled = false; }
  });
  const controls = {
    minOrder: input("skuMinOrder", ""),
    code: input("skuCode", ""),
    stock: input("skuStock", ""),
    price: input("skuPrice", "")
  };
  const row = {
    querySelector(selector) {
      if (selector.includes("skuMinOrder")) return controls.minOrder;
      if (selector.includes("skuCode")) return controls.code;
      if (selector.includes("skuStock")) return controls.stock;
      if (selector.includes("skuPrice")) return controls.price;
      return null;
    }
  };
  // The Context extractor sees the row under the FOB root, not under the
  // visual .J-sku-price wrapper. This reproduces the live DOM scope mismatch.
  const visualSection = {
    querySelectorAll: () => [],
    querySelector: () => null
  };
  const root = {
    querySelector(selector) {
      return selector === ".J-sku-price" ? visualSection : null;
    },
    querySelectorAll(selector) {
      return selector === ".sku-info-table-body tbody tr" ? [row] : [];
    }
  };
  const normalize = value => String(value ?? "").toLowerCase().replace(/\s+/g, "");
  const hasNonEmptyValue = value => value !== null && value !== undefined && String(value).trim() !== "";
  const getSkuPriceRows = new Function(
    sliceBetween("  function getSkuPriceRows(", "\n  function fillSkuPriceRows(") +
      "\nreturn getSkuPriceRows;"
  )();
  const getSkuPriceDefaults = new Function(
    sliceBetween("  function getSkuPriceDefaults(", "\n  function getSkuPriceRows(") +
      "\nreturn getSkuPriceDefaults;"
  )();
  const issues = [];
  const fillSkuPriceRows = new Function(
    "hasNonEmptyValue", "enableFobControl", "applyValue", "recordFillIssue",
    sliceBetween("  function fillSkuPriceRows(", "\n  // Guard only unambiguous name-equivalent native attributes.") +
      "\nreturn fillSkuPriceRows;"
  )(
    hasNonEmptyValue,
    control => { control.disabled = false; },
    (control, value) => { control.value = String(value); return true; },
    (...args) => issues.push(args)
  );
  const syncCalls = [];
  const fillFixedPrice = new Function(
    "normalize", "activateFobPriceMode", "getSkuPriceDefaults", "getSkuPriceRows",
    "fillSkuPriceRows", "syncProdSkuHidden", "enableFobControl", "applyValue",
    "getCheckedPricingStrategy", "fillPricingStrategy", "recordFillIssue",
    "getFobPriceModeLabel", "getCurrentFobPriceMode", "hasNonEmptyValue",
    sliceBetween("  async function fillFixedPrice(", "\n  function getSkuPriceDefaults(") +
      "\nreturn fillFixedPrice;"
  )(
    normalize,
    async () => ({ root, section: visualSection }),
    getSkuPriceDefaults,
    getSkuPriceRows,
    fillSkuPriceRows,
    (target, mode) => syncCalls.push({ target, mode }),
    control => { control.disabled = false; },
    (control, value) => { control.value = String(value); return true; },
    () => 2,
    async () => true,
    (...args) => issues.push(args),
    () => "按规格价格销售",
    () => "0",
    hasNonEmptyValue
  );

  const values = {
    "FOB价格模式": "按规格价格销售",
    "规格最小起订量": "20",
    "规格商品编码": "CP010125",
    "规格库存": 0,
    "规格单价": "2.85"
  };
  const get = (...keys) => {
    for (const key of keys) {
      if (Object.hasOwn(values, key)) return values[key];
    }
    return "";
  };
  const filled = [];
  return fillFixedPrice(get, true, filled).then(() => {
    assert.equal(controls.minOrder.value, "20");
    assert.equal(controls.code.value, "CP010125");
    assert.equal(controls.stock.value, "0", "Numeric zero stock must be written, not skipped as falsy");
    assert.equal(controls.price.value, "2.85");
    assert.deepEqual(filled.map(item => item.key), [
      "规格最小起订量", "规格商品编码", "规格库存", "规格单价"
    ]);
    assert.equal(syncCalls.length, 1);
    assert.equal(syncCalls[0].target, root);
    assert.equal(syncCalls[0].mode, "0");
    assert.equal(issues.length, 0);
  });
}

function testSkuHiddenDataSyncUsesTheSameFobRoot() {
  const controls = {
    minOrder: { value: "20" },
    code: { value: "CP010125" },
    stock: { value: "0" },
    price: { value: "2.85" }
  };
  const row = {
    querySelector(selector) {
      if (selector.includes("skuMinOrder")) return controls.minOrder;
      if (selector.includes("skuCode")) return controls.code;
      if (selector.includes("skuStock")) return controls.stock;
      if (selector.includes("skuPrice")) return controls.price;
      return null;
    }
  };
  const visualSection = { querySelectorAll: () => [] };
  const root = {
    querySelector(selector) {
      return selector === ".J-sku-price" ? visualSection : null;
    },
    querySelectorAll(selector) {
      return selector === ".sku-info-table-body tbody tr" ? [row] : [];
    }
  };
  const getSkuPriceRows = new Function(
    sliceBetween("  function getSkuPriceRows(", "\n  function fillSkuPriceRows(") +
      "\nreturn getSkuPriceRows;"
  )();
  const valueOf = control => control?.value?.trim?.() || "";
  const copyInputValueToObject = new Function(
    "valueOf",
    sliceBetween("  function copyInputValueToObject(", "\n  function valueOf(") +
      "\nreturn copyInputValueToObject;"
  )(valueOf);
  const syncSkuModeHidden = new Function(
    "getCheckedPricingStrategy", "getSkuPriceRows", "copyInputValueToObject",
    sliceBetween("  function syncSkuModeHidden(", "\n  function syncLadderModeHidden(") +
      "\nreturn syncSkuModeHidden;"
  )(() => 2, getSkuPriceRows, copyInputValueToObject);

  const data = { skus: [{}] };
  syncSkuModeHidden(root, data);
  assert.equal(data.pricingStrategy, 2);
  assert.deepEqual(data.skus[0], {
    skuMinOrder: "20",
    skuCode: "CP010125",
    skuStock: "0",
    skuPrice: "2.85"
  });
}

function testNumericZeroIsAValidFobValue() {
  const hasNonEmptyValue = new Function(
    sliceBetween("  function hasNonEmptyValue(", "\n  function makeEntryGetter(") +
      "\nreturn hasNonEmptyValue;"
  )();
  const makeEntryGetter = new Function(
    "normalize", "normalizeBulkSection", "getAliases", "hasNonEmptyValue",
    sliceBetween("  function makeEntryGetter(", "\n  function makeExactEntryGetter(") +
      "\nreturn makeEntryGetter;"
  )(
    value => String(value ?? "").toLowerCase().replace(/\s+/g, ""),
    value => String(value ?? "").toLowerCase().replace(/\s+/g, ""),
    key => [key],
    hasNonEmptyValue
  );
  const get = makeEntryGetter([
    { section: "FOB价格设置", key: "规格库存", value: 0 }
  ], "FOB价格设置");
  assert.equal(get("规格库存"), 0);

  const determineFobPriceMode = new Function(
    "normalizeFobPriceMode", "hasNonEmptyValue",
    sliceBetween("  function determineFobPriceMode(", "\n  function normalizeFobPriceMode(") +
      "\nreturn determineFobPriceMode;"
  )(() => null, hasNonEmptyValue);
  assert.equal(determineFobPriceMode(key => key === "规格库存" ? 0 : ""), "0");
}

function testFillDoesNotChooseMOQStrategy() {
  const fillFixedPrice = new Function(
    "normalize", "activateFobPriceMode", "getSkuPriceDefaults", "getSkuPriceRows",
    "fillSkuPriceRows", "syncProdSkuHidden", "enableFobControl", "applyValue", "hasNonEmptyValue",
    sliceBetween("  async function fillFixedPrice(", "\n  function getSkuPriceDefaults(") +
      "\nreturn fillFixedPrice;"
  )(
    value => String(value || "").toLowerCase().replace(/\s+/g, ""),
    async () => ({ section: { querySelector: () => null }, root: {} }),
    () => ({ minOrder: "", code: "", stock: "", price: "" }),
    () => [],
    () => {},
    () => {},
    () => {},
    () => true,
    value => value !== null && value !== undefined && String(value).trim() !== ""
  );
  const filled = [];
  return fillFixedPrice(() => "", true, filled).then(() => {
    const fillSource = sliceBetween("  async function fillFixedPrice(", "\n  function getSkuPriceDefaults(");
    assert.match(fillSource, /if \(requestedStrategy\)/,
      "The MOQ strategy is filled only when an explicit strategy is supplied");
    assert.doesNotMatch(fillSource, /pricingStrategy\s*=\s*[23]/,
      "The plugin must not hard-code a default MOQ strategy");
    assert.doesNotMatch(source, /function findSingleSpecMoqRadio/);
  });
}

function testSkuHiddenDataDoesNotInventMOQStrategy() {
  const sync = new Function(
    "getCheckedPricingStrategy", "getSkuPriceRows", "copyInputValueToObject", "valueOf",
    sliceBetween("  function syncSkuModeHidden(", "\n  function syncLadderModeHidden(") +
      "\nreturn syncSkuModeHidden;"
  )(() => null, () => [], () => {}, () => "");

  const root = { querySelector: () => null };
  const fresh = {};
  sync(root, fresh);
  assert.equal(Object.hasOwn(fresh, "pricingStrategy"), false, "No selected radio means no invented default strategy");

  const existing = { pricingStrategy: 3 };
  sync(root, existing);
  assert.equal(existing.pricingStrategy, 3, "An existing hidden strategy is preserved when no radio is selected");

  const explicitlySelected = {};
  const syncSelected = new Function(
    "getCheckedPricingStrategy", "getSkuPriceRows", "copyInputValueToObject", "valueOf",
    sliceBetween("  function syncSkuModeHidden(", "\n  function syncLadderModeHidden(") +
      "\nreturn syncSkuModeHidden;"
  )(() => 2, () => [], () => {}, () => "");
  syncSelected(root, explicitlySelected);
  assert.equal(explicitlySelected.pricingStrategy, 2, "An explicitly selected strategy is preserved");
}


function testNegotiateModeFieldsAreExtracted() {
  const modes = [
    input("fobPriceType", "0", { checked: false, visible: true }),
    input("fobPriceType", "1", { checked: false, visible: true }),
    input("fobPriceType", "2", { checked: false, visible: true }),
    input("fobPriceType", "3", { checked: true, visible: true })
  ];
  const moq = input("prodMinimumOrderOfNegotiate", "10", { visible: true, maxLength: 8 });
  const stock = input("prodStockNewOfNegotiate", "500", { visible: true, maxLength: 9 });
  currentRoot = {
    rows: [],
    querySelectorAll: selector => selector === "input[name='fobPriceType']" ? modes : [],
    querySelector: selector => selector.includes("prodMinimumOrderOfNegotiate") ? moq
      : selector.includes("prodStockNewOfNegotiate") ? stock : null
  };
  const section = { fields: [] };
  extractFobPricing(section, (_target, field) => section.fields.push(field));
  const mode = section.fields.find(field => field.fieldName === "FOB价格模式");
  assert.equal(mode.value, "可洽谈");
  assert.ok(mode.options.includes("可洽谈"));
  assert.equal(section.fields.find(field => field.fieldName === "可洽谈最小起订量").value, "10");
  assert.equal(section.fields.find(field => field.fieldName === "可洽谈库存").value, "500");
}
testNegotiateModeFieldsAreExtracted();

function testFobModeUsesExplicitRadioValues() {
  const getCurrent = new Function(
    "findSectionRoot", "document",
    sliceBetween("  function getCurrentFobPriceMode(", "\n  function determineFobPriceMode(") +
      "\nreturn getCurrentFobPriceMode;"
  )(() => ({
    querySelector: () => ({ value: "2", checked: true })
  }), {});
  assert.equal(getCurrent(), "2", "MIC's explicit radio value must determine the selected price mode");

  const missingValue = new Function(
    "findSectionRoot", "document",
    sliceBetween("  function getCurrentFobPriceMode(", "\n  function determineFobPriceMode(") +
      "\nreturn getCurrentFobPriceMode;"
  )(() => ({
    querySelector: () => ({ value: "on", checked: true })
  }), {});
  assert.equal(missingValue(), null, "Missing or unknown radio values must not be inferred from DOM order");
}

function testModeZeroUsesTheVisibleMICLabel() {
  const getLabel = new Function(
    "isVisible", "cleanText",
    sliceBetween("  function getFobPriceModeLabel(", "\n  function resolveFilledFieldIdentity(") +
      "\nreturn getFobPriceModeLabel;"
  )(
    element => element.visible,
    value => String(value || "").trim()
  );
  const fixed = { visible: true, textContent: "一口价销售" };
  const sku = { visible: false, textContent: "按规格价格销售" };
  assert.equal(getLabel("0", {
    querySelector: selector => selector.includes("J-sku-price-radio") ? sku : fixed
  }), "一口价销售");

  fixed.visible = false;
  sku.visible = true;
  assert.equal(getLabel("0", {
    querySelector: selector => selector.includes("J-sku-price-radio") ? sku : fixed
  }), "按规格价格销售");
}

function testPricingStrategyNormalizationAndExplicitFill() {
  const helperSource = sliceBetween("  function normalizePricingStrategy(", "\n  async function fillFixedPrice(");
  const issues = [];
  const events = [];
  const strategyControls = {
    "2": {
      value: "2", checked: false, disabled: false, visible: true,
      closest: () => ({ visible: true, click: () => events.push("label-click") }),
      dispatchEvent: event => events.push(event.type)
    },
    "3": {
      value: "3", checked: false, disabled: false, visible: true,
      closest: () => ({ visible: true, click: () => events.push("label-click") }),
      dispatchEvent: event => events.push(event.type)
    }
  };
  const helper = new Function(
    "normalize", "waitFor", "isVisible", "rememberChoiceGroupBaseline",
    "syncRadioGroupAttribute", "recordFillIssue", "Event",
    helperSource + "\nreturn { normalizePricingStrategy, fillPricingStrategy };"
  )(
    value => String(value || "").toLowerCase().replace(/\s+/g, ""),
    async predicate => Boolean(predicate()),
    element => Boolean(element.visible),
    () => events.push("baseline"),
    () => events.push("sync"),
    (...args) => issues.push(args),
    class FakeEvent { constructor(type) { this.type = type; } }
  );

  assert.equal(helper.normalizePricingStrategy("单规格最小起订量"), "2");
  assert.equal(helper.normalizePricingStrategy("混批最小起订量"), "3");
  assert.equal(helper.normalizePricingStrategy("2"), "2");
  assert.equal(helper.normalizePricingStrategy("3"), "3");
  assert.equal(helper.normalizePricingStrategy("自动选择"), null);

  const root = {
    querySelector: selector => selector.includes("value='2'") ? strategyControls["2"]
      : selector.includes("value='3'") ? strategyControls["3"] : null
  };
  const filled = [];
  return helper.fillPricingStrategy(root, "单规格最小起订量", true, filled).then(() => {
    assert.equal(strategyControls["2"].checked, true);
    assert.equal(strategyControls["3"].checked, false);
    assert.deepEqual(filled, [{
      key: "最小起订量设置",
      value: "单规格最小起订量",
      target: "input[name='pricingStrategy'][value='2']",
      score: 120
    }]);
    assert.deepEqual(events, ["baseline", "label-click", "input", "change", "sync"]);
    assert.equal(issues.length, 0);
  });
}

function testNegotiateModeIsVisibleButNotSilentlyFilled() {
  const getLabel = new Function(
    sliceBetween("  function getFobPriceModeLabel(", "\n  function resolveFilledFieldIdentity(") +
      "\nreturn getFobPriceModeLabel;"
  )();
  assert.equal(getLabel("3"), "可洽谈");

  const normalizeMode = new Function(
    "normalize",
    sliceBetween("  function normalizeFobPriceMode(", "\n  function syncDirectSaleNum(") +
      "\nreturn normalizeFobPriceMode;"
  )(value => String(value || "").trim().toLowerCase());
  assert.equal(normalizeMode("可洽谈"), "3");
  assert.equal(normalizeMode("Negotiable"), "3");

  const issues = [];
  const fill = new Function(
    "determineFobPriceMode", "fillFixedPrice", "fillLadderPrices", "fillReferencePrices",
    "recordFillIssue", "findSectionRoot", "getFobPriceModeLabel", "getCurrentFobPriceMode",
    sliceBetween("  async function fillFobPrices(", "\n  function fillUnit(") +
      "\nreturn fillFobPrices;"
  )(
    () => null, async () => {}, async () => {}, async () => {},
    (...args) => issues.push(args), () => null, getLabel, () => null
  );
  return fill(() => "", true, [], "3").then(() => {
    assert.equal(issues.length, 1);
    assert.equal(issues[0][1], "FOB_NEGOTIATE_MODE_UNSUPPORTED");
    assert.match(issues[0][2], /隐藏价格数据同步/);
  });
}

function testInvalidPricingStrategyValueIsIgnored() {
  const getStrategy = new Function(
    sliceBetween("  function getCheckedPricingStrategy(", "\n  function copyInputValueToObject(") +
      "\nreturn getCheckedPricingStrategy;"
  )();
  assert.equal(getStrategy({ querySelector: () => ({ value: "on" }) }), null);
  assert.equal(getStrategy({ querySelector: () => ({ value: "3" }) }), 3);
}
testFobModeUsesExplicitRadioValues();
testModeZeroUsesTheVisibleMICLabel();
testInvalidPricingStrategyValueIsIgnored();

testSkuHiddenDataDoesNotInventMOQStrategy();
Promise.all([
  testFillDoesNotChooseMOQStrategy(),
  testNegotiateModeIsVisibleButNotSilentlyFilled(),
  testPricingStrategyNormalizationAndExplicitFill(),
  testFixedSkuFieldsFillFromFobRootAndKeepZero(),
  testSkuHiddenDataSyncUsesTheSameFobRoot(),
  Promise.resolve().then(testNumericZeroIsAValidFobValue)
]).then(() => console.log("MIC_FOB_PRICING_CONTEXT_TEST=PASS")).catch(error => { console.error(error); process.exitCode = 1; });
