// Regression tests based on the user-provided live MIC DOM (2026-12-04).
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

function testRenderedSpecificationGroupExtraction() {
  const nameInput = { value: "Model", name: "specName" };
  const valueInput = { value: "SLIM-213BW-L", name: "specValue" };
  const group = {
    querySelector(selector) {
      return selector.includes("specName") ? nameInput : null;
    },
    querySelectorAll(selector) {
      return selector.includes("specValue") ? [valueInput] : [];
    }
  };
  const root = {
    querySelectorAll(selector) {
      return selector === ".spec-group" ? [group] : [];
    }
  };
  const extract = new Function(
    "findSectionRoot", "getSpecGroups", "markSectionExists", "addControlField",
    sliceBetween("  function extractSpecifications(", "\n  function addSpecificationTemplateFields(") +
      "\nreturn extractSpecifications;"
  )(
    () => root,
    target => target.querySelectorAll(".spec-group"),
    section => { section.exists = true; },
    (section, addField, fieldName, control, options) => addField(section, {
      fieldName,
      bulkFillFieldName: options.bulkFillFieldName,
      value: control.value
    })
  );
  const section = { name: "规格管理", fields: [] };
  extract(section, (_section, field) => section.fields.push(field), target => { target.exists = true; });
  assert.equal(section.exists, true);
  assert.equal(section.empty, undefined);
  assert.deepEqual(section.fields, [
    { fieldName: "规格1名称", bulkFillFieldName: "规格名称", value: "Model" },
    { fieldName: "规格1值1", bulkFillFieldName: "规格值", value: "SLIM-213BW-L" }
  ]);
  assert.match(source, /root\.querySelectorAll\("\.spec-group"\)/);
  assert.match(source, /input\[name='specName'\]/);
  assert.match(source, /input\[name='specValue'\]/);
  assert.match(source, /\.J-btn-addSpecGroup/);
  assert.match(source, /\.J-btn-addSpecValue/);
}

function testFobEnumsAndPricingStrategyContract() {
  const normalizeMode = new Function(
    "normalize",
    sliceBetween("  function normalizeFobPriceMode(", "\n  function syncDirectSaleNum(") +
      "\nreturn normalizeFobPriceMode;"
  )(value => String(value || "").trim().toLowerCase());
  assert.equal(normalizeMode("一口价销售"), "0");
  assert.equal(normalizeMode("按规格价格销售"), "0");
  assert.equal(normalizeMode("按采购数量-阶梯价销售"), "1");
  assert.equal(normalizeMode("按采购数量-区间价销售"), "2");
  assert.equal(normalizeMode("可洽谈"), "3");

  const normalizeStrategy = new Function(
    "normalize",
    sliceBetween("  function normalizePricingStrategy(", "\n  async function fillPricingStrategy(") +
      "\nreturn normalizePricingStrategy;"
  )(value => String(value || "").trim().toLowerCase());
  assert.equal(normalizeStrategy("单规格最小起订量"), "2");
  assert.equal(normalizeStrategy("混批最小起订量"), "3");
  assert.equal(normalizeStrategy("2"), "2");
  assert.equal(normalizeStrategy("3"), "3");
  assert.equal(normalizeStrategy("自动"), null);

  const collision = new Function(
    "normalize",
    sliceBetween("  function getBuiltinFieldCollision(", "\n  function getFobPriceModeLabel(") +
      "\nreturn getBuiltinFieldCollision;"
  )(value => String(value || "").toLowerCase().replace(/\s+/g, ""));
  assert.deepEqual(collision("最小起订量设置"), {
    fieldName: "最小起订量设置",
    section: "FOB价格设置"
  });
  assert.deepEqual(collision("MOQ Strategy"), {
    fieldName: "最小起订量设置",
    section: "FOB价格设置"
  });
}

function testModeZeroVisibleLabelAndExplicitStrategyFill() {
  const getLabel = new Function(
    "isVisible", "cleanText",
    sliceBetween("  function getFobPriceModeLabel(", "\n  function resolveFilledFieldIdentity(") +
      "\nreturn getFobPriceModeLabel;"
  )(
    element => Boolean(element.visible),
    value => String(value || "").trim()
  );
  const fixed = { visible: true, textContent: "一口价销售" };
  const sku = { visible: false, textContent: "按规格价格销售" };
  const root = {
    querySelector(selector) {
      return selector.includes("J-sku-price-radio") ? sku : fixed;
    }
  };
  assert.equal(getLabel("0", root), "一口价销售");
  fixed.visible = false;
  sku.visible = true;
  assert.equal(getLabel("0", root), "按规格价格销售");

  const helperSource = sliceBetween(
    "  async function fillPricingStrategy(",
    "\n  async function fillFixedPrice("
  );
  const control = {
    value: "2",
    checked: false,
    disabled: false,
    visible: true,
    closest: () => ({ visible: true, click: () => {} }),
    dispatchEvent: event => { events.push(event.type); }
  };
  const events = [];
  const issues = [];
  const normalizePricingStrategy = new Function(
    "normalize",
    sliceBetween("  function normalizePricingStrategy(", "\n  async function fillPricingStrategy(") +
      "\nreturn normalizePricingStrategy;"
  )(value => String(value || "").trim().toLowerCase());
  const fill = new Function(
    "normalizePricingStrategy", "waitFor", "isVisible", "rememberChoiceGroupBaseline", "syncRadioGroupAttribute",
    "recordFillIssue", "Event",
    helperSource + "\nreturn fillPricingStrategy;"
  )(
    normalizePricingStrategy,
    async predicate => Boolean(predicate()),
    element => Boolean(element.visible),
    () => events.push("baseline"),
    () => events.push("sync"),
    (...args) => issues.push(args),
    class FakeEvent { constructor(type) { this.type = type; } }
  );
  const filled = [];
  return fill({
    querySelector: selector => selector.includes("value='2'") ? control : null
  }, "单规格最小起订量", true, filled).then(() => {
    assert.equal(control.checked, true);
    assert.deepEqual(events, ["baseline", "input", "change", "sync"]);
    assert.equal(issues.length, 0);
    assert.deepEqual(filled, [{
      key: "最小起订量设置",
      value: "单规格最小起订量",
      target: "input[name='pricingStrategy'][value='2']",
      score: 120
    }]);
  });
}

Promise.resolve()
  .then(testRenderedSpecificationGroupExtraction)
  .then(testFobEnumsAndPricingStrategyContract)
  .then(testModeZeroVisibleLabelAndExplicitStrategyFill)
  .then(() => console.log("MIC_LIVE_DOM_ADAPTATION_TEST=PASS"))
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
