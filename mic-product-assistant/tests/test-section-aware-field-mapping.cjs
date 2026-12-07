// Regression tests for section-scoped MIC field identity and duplicate-name protection.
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

const normalize = value => String(value || "")
  .toLowerCase()
  .replace(/\s+/g, "")
  .replace(/[：:：*＊()（）\[\]【】,，;；。.\\-_/\\\\]/g, "");

const getAliases = key => {
  const base = String(key || "").replace(/\d+$/, "").replace(/价格区间\d+/, "价格区间");
  return [...new Set([String(key || ""), base])];
};

const normalizeBulkSection = new Function(
  "normalize",
  sliceBetween("  function normalizeBulkSection(", "\n  function getBuiltinFieldCollision(") + "\nreturn normalizeBulkSection;"
)(normalize);

const getBuiltinFieldCollision = new Function(
  "normalize",
  sliceBetween("  function getBuiltinFieldCollision(", "\n  function getFobPriceModeLabel(") + "\nreturn getBuiltinFieldCollision;"
)(normalize);

const getFobPriceModeLabel = new Function(
  sliceBetween("  function getFobPriceModeLabel(", "\n  function resolveFilledFieldIdentity(") + "\nreturn getFobPriceModeLabel;"
)();

const resolveFilledFieldIdentity = new Function(
  "normalize",
  "getAliases",
  "normalizeBulkSection",
  sliceBetween("  function resolveFilledFieldIdentity(", "\n  function getCustomPropertyEntries(") + "\nreturn resolveFilledFieldIdentity;"
)(normalize, getAliases, normalizeBulkSection);

const shouldUseCustomProperty = new Function(
  "normalize",
  sliceBetween("  function shouldUseCustomProperty(", "\n  function findSectionRoot(") + "\nreturn shouldUseCustomProperty;"
)(normalize);

const getCustomPropertyEntries = new Function(
  "normalizeBulkSection",
  "shouldUseCustomProperty",
  sliceBetween("  function getCustomPropertyEntries(", "\n  function makeEntryGetter(") + "\nreturn getCustomPropertyEntries;"
)(normalizeBulkSection, shouldUseCustomProperty);

const hasNonEmptyValue = new Function(
  sliceBetween("  function hasNonEmptyValue(", "\n  function makeEntryGetter(") +
    "\nreturn hasNonEmptyValue;"
)();

const makeEntryGetter = new Function(
  "normalize",
  "getAliases",
  "normalizeBulkSection",
  "hasNonEmptyValue",
  sliceBetween("  function makeEntryGetter(", "\n  function makeExactEntryGetter(") + "\nreturn makeEntryGetter;"
)(normalize, getAliases, normalizeBulkSection, hasNonEmptyValue);

const wasDirectlyFilled = new Function(
  "normalize",
  "normalizeBulkSection",
  sliceBetween("  function wasDirectlyFilled(", "\n  function shouldIgnoreUnboundEntry(") + "\nreturn wasDirectlyFilled;"
)(normalize, normalizeBulkSection);

const findContextFieldForKey = new Function(
  "normalize",
  "normalizeBulkSection",
  sliceBetween("  function findContextFieldForKey(", "\n  function contextValueMatches(") + "\nreturn findContextFieldForKey;"
)(normalize, normalizeBulkSection);

const propertyBlockMatches = new Function(
  "normalize",
  "cleanFieldLabel",
  sliceBetween("  function propertyBlockMatches(", "\n  function findPropertyBlock(") + "\nreturn propertyBlockMatches;"
)(normalize, value => String(value || "").replace(/[：:]/g, "").trim());

const getDomLocator = new Function(
  "cssEscape",
  sliceBetween("  function getDomLocator(", "\n  function cssEscape(") + "\nreturn getDomLocator;"
)(value => String(value || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'"));

function testDuplicateFOBFieldIsSectionScoped() {
  const entries = [
    { section: "产品属性", key: "FOB价格模式", value: "一口价/按规格价格销售" },
    { section: "FOB价格设置", key: "FOB价格模式", value: "一口价/按规格价格销售" },
    { section: "产品属性", key: "Product Type", value: "Electronic Shelf Label" }
  ];

  assert.equal(makeEntryGetter(entries)("FOB价格模式"), "", "Global duplicate names must fail closed");
  assert.equal(makeEntryGetter(entries, "FOB价格设置")("FOB价格模式"), "一口价/按规格价格销售");
  assert.equal(makeEntryGetter(entries, "产品属性")("FOB价格模式"), "一口价/按规格价格销售");

  assert.equal(shouldUseCustomProperty("FOB价格模式"), false);
  assert.equal(shouldUseCustomProperty("FOB Price Mode"), false);
  assert.deepEqual(
    getCustomPropertyEntries(entries).map(entry => entry.key),
    ["Product Type"],
    "Only actual custom attributes under 产品属性 may be added; FOB price mode must never be one"
  );

  assert.deepEqual(getBuiltinFieldCollision("FOB价格模式"), {
    fieldName: "FOB价格模式",
    section: "FOB价格设置"
  });
  assert.equal(getFobPriceModeLabel("0"), "一口价/按规格价格销售");
  assert.equal(getFobPriceModeLabel("1"), "阶梯价销售");
  assert.equal(getFobPriceModeLabel("2"), "区间价销售");
}

function testFillAndReadbackIdentity() {
  const entries = [
    { section: "产品属性", key: "FOB价格模式", value: "一口价/按规格价格销售" },
    { section: "FOB价格设置", key: "FOB价格模式", value: "一口价/按规格价格销售" }
  ];
  const fobIdentity = resolveFilledFieldIdentity({
    key: "FOB价格模式",
    target: "input[name='fobPriceType']"
  }, entries);
  const customIdentity = resolveFilledFieldIdentity({
    key: "FOB价格模式",
    target: "customProp FOB价格模式"
  }, entries);

  assert.deepEqual(fobIdentity, {
    section: "FOB价格设置",
    fieldOrigin: "mic_builtin",
    controlType: "radio-group"
  });
  assert.deepEqual(customIdentity, {
    section: "产品属性",
    fieldOrigin: "user_added_custom_attribute",
    controlType: "custom-attribute-pair"
  });

  const contextFields = [
    {
      section: "产品属性",
      fieldName: "FOB价格模式",
      fieldOrigin: "user_added_custom_attribute",
      controlType: "custom-attribute-pair",
      value: "一口价/按规格价格销售"
    },
    {
      section: "FOB价格设置",
      fieldName: "FOB价格模式",
      fieldOrigin: "mic_builtin",
      controlType: "radio-group",
      value: "一口价/按规格价格销售"
    }
  ];

  assert.equal(
    findContextFieldForKey(contextFields, "FOB价格模式", fobIdentity),
    contextFields[1],
    "Readback must target the built-in FOB radio in its own section"
  );
  assert.equal(
    findContextFieldForKey(contextFields, "FOB价格模式"),
    null,
    "An ambiguous field name without identity must not select the first match"
  );

  const fobFilled = [{ key: "FOB价格模式", fieldIdentity: fobIdentity }];
  assert.equal(
    wasDirectlyFilled(entries[0], fobFilled),
    false,
    "Filling the FOB section must not mark a same-name Product Attributes entry as filled"
  );
  assert.equal(wasDirectlyFilled(entries[1], fobFilled), true);
}

function testFixedPropertyIdentityDoesNotCollideWithCustomPropertiesRoot() {
  const fixedProperties = [
    ["运输包装", "prodPacking"],
    ["规格", "prodStandard"],
    ["商标", "prodTrademark"],
    ["原产地", "prodOrigin"]
  ];

  for (const [key, inputName] of fixedProperties) {
    const identity = resolveFilledFieldIdentity({
      key,
      target: `customProperties input[name='${inputName}']`
    }, []);

    assert.deepEqual(identity, {
      section: "产品属性",
      fieldOrigin: "mic_builtin_property",
      controlType: "text"
    }, `${key} must remain a MIC fixed property, not a custom attribute`);

    const fields = [
      { section: "产品属性", fieldName: key, fieldOrigin: "mic_standard_property", controlType: "text", value: "standard" },
      { section: "产品属性", fieldName: key, fieldOrigin: "mic_builtin_property", controlType: "text", value: "fixed" }
    ];
    assert.equal(
      findContextFieldForKey(fields, key, identity),
      fields[1],
      `${key} readback must resolve to its fixed-property field`
    );
  }

  assert.deepEqual(
    resolveFilledFieldIdentity({ key: "Product Type", target: "customProp Product Type" }, []),
    { section: "产品属性", fieldOrigin: "user_added_custom_attribute", controlType: "custom-attribute-pair" },
    "A real customProp row must still be identified as a user-added custom attribute"
  );
}

function testExactPropertyMatchingAndUniqueLocators() {
  const exactBlock = {
    querySelector: () => ({ textContent: "Resolution:" }),
    getAttribute: () => "Resolution"
  };
  const partialBlock = {
    querySelector: () => ({ textContent: "Resolution Type:" }),
    getAttribute: () => "Resolution Type"
  };

  assert.equal(propertyBlockMatches(exactBlock, "Resolution", "Resolution"), true);
  assert.equal(propertyBlockMatches(partialBlock, "Resolution", "Resolution"), false,
    "A partial label match must not select a different standard-property row");

  const control = {
    tagName: "INPUT",
    id: "JcustomPropName7",
    classList: [],
    getAttribute(name) {
      if (name === "name") return "customPropName";
      return null;
    }
  };
  assert.equal(getDomLocator(control), "#JcustomPropName7",
    "Unique element IDs take precedence over repeated name selectors");

  const customFillSource = sliceBetween(
    "  async function fillCustomProperties(",
    "\n  async function getSequentialCustomPropertyRow("
  );
  assert.match(customFillSource, /getCustomPropertyEntries\(entries\)/);
  assert.match(customFillSource, /reserved\.has\(normalizedName\)/);
}

function testSectionRootRegistryIsComplete() {
  const match = source.match(/const SECTION_ROOTS = \{([\s\S]*?)\n  \};/);
  assert.ok(match, "SECTION_ROOTS must be declared before findSectionRoot uses it");
  const roots = new Function("return ({" + match[1] + "});")();
  const expectedKeys = [
    "basicInfo", "productDisplay", "specManagement", "specSku",
    "customProperties", "ladderPrices", "highlights", "faq",
    "keywords", "detail", "unit", "package", "shipping",
    "sent", "sample", "otherInfo"
  ];
  assert.deepEqual(Object.keys(roots).sort(), expectedKeys.sort());
  for (const [name, selector] of Object.entries(roots)) {
    assert.equal(typeof selector, "string", name + " must have a CSS selector");
    assert.ok(selector.trim(), name + " selector must not be empty");
  }
  assert.match(source, /const selector = SECTION_ROOTS\[name\]/);
}

function run() {
  testDuplicateFOBFieldIsSectionScoped();
  testFillAndReadbackIdentity();
  testFixedPropertyIdentityDoesNotCollideWithCustomPropertiesRoot();
  testExactPropertyMatchingAndUniqueLocators();
  testSectionRootRegistryIsComplete();
  console.log("MIC_SECTION_AWARE_FIELD_MAPPING_TEST=PASS");
}

run();
