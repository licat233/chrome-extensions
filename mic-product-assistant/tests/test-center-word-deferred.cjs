// Targeted regression: center word is a dynamic field when MIC has no title-generated candidates.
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

function extractWithCandidates(centerWords) {
  const root = {
    querySelector: selector => selector === "textarea[name='prodName']" ? { value: "" } : null,
    querySelectorAll: () => []
  };
  const extract = new Function(
    "findSectionRoot", "addControlField", "getCenterWordControls", "centerWordText", "cleanText", "readProductGroupState", "getControlGroupValueState",
    `${functionSource("  function extractBasicInformation(", "\n  function extractHighlights(")}
return extractBasicInformation;`
  )(
    () => root,
    (section, addField, name, control) => {
      if (control) addField(section, { fieldName: name, value: control.value || "" });
    },
    () => centerWords,
    control => control.word,
    value => String(value || "").trim(),
    () => null,
    controls => controls.length ? "unchanged_from_initial" : "not_comparable"
  );
  const section = { name: "基本信息", fields: [] };
  extract(section, (target, field) => target.fields.push(field));
  return section.fields.find(field => field.fieldName === "中心词");
}

const empty = extractWithCandidates([]);
assert.ok(empty, "Center word must be exported even when no options are rendered");
assert.equal(empty.active, false);
assert.deepEqual(empty.value, []);
assert.deepEqual(empty.options, []);
assert.equal(empty.controlType, "checkbox-group");
assert.match(empty.fieldType, /动态字段/);
assert.match(empty.domLocator, /prodCenterWord/);

const ready = extractWithCandidates([{ word: "label", checked: true }, { word: "tag", checked: false }]);
assert.ok(ready);
assert.equal(ready.active, true);
assert.deepEqual(ready.options, ["label", "tag"]);
assert.deepEqual(ready.value, ["label"]);

const centerWordCandidates = [{ word: "label" }, { word: "shelf" }, { word: "paper" }];
const findCenterWord = new Function(
  "getCenterWordControls",
  "sameOptionExact",
  "centerWordText",
  `${functionSource("  function findMatchingCenterWord(", "\n  function getCenterWordBox(")}\nreturn findMatchingCenterWord;`
)(
  () => centerWordCandidates,
  (a, b) => String(a || "").toLowerCase().replace(/\\s+/g, "") === String(b || "").toLowerCase().replace(/\\s+/g, ""),
  control => control.word
);
assert.equal(findCenterWord(["Electronic Shelf Label"]), null,
  "A product title phrase must not partially match the single candidate 'label'");
assert.equal(findCenterWord(["label"]).match.word, "label",
  "The exact center-word candidate must match");

const fillSource = functionSource(
  "  async function fillCenterWord(",
  "\n  function triggerTitleBlurForCenterWords("
);
function fillCenterWordWith(mockMatch) {
  let selected = 0;
  let blurred = 0;
  const fill = new Function(
    "queueMicrotask", "splitValues", "findMatchingCenterWord", "createCenterWordSnapshot", "SIMPLE_FIELD_BINDINGS",
    "queryBinding", "triggerTitleBlurForCenterWords", "waitForFreshMatchingCenterWord",
    "selectSingleCenterWord", "centerWordText", "centerWordLocator", "recordFillIssue",
    `let cancelPendingCenterWordFill = null;
${fillSource}
return fillCenterWord;`
  )(
    callback => Promise.resolve().then(callback),
    value => String(value || "").split(";").map(x => x.trim()).filter(Boolean),
    () => null,
    () => ({ controls: new Set(), signature: "" }),
    [{ key: "产品名称" }],
    () => ({ value: "Electronic Shelf Label" }),
    () => { blurred += 1; },
    (_values, _previous, opts) => {
      assert.equal(opts.pollInterval, 500, "Center-word candidates must be checked every 500ms");
      queueMicrotask(() => {
        if (mockMatch) opts.onMatch({ match: { word: "label" }, controls: [] });
        else opts.onTimeout();
      });
      return () => {};
    },
    () => { selected += 1; },
    control => control.word,
    () => "input[name='prodCenterWord']",
    () => {}
  );
  return { fill, getSelected: () => selected, getBlurred: () => blurred };
}

function testSetTimeoutPollingAndCleanup() {
  const waitSource = functionSource(
    "  function waitForFreshMatchingCenterWord(",
    "\n  function createCenterWordSnapshot("
  );

  function makeHarness() {
    const timers = [];
    let fresh = false;
    let match = null;
    const setTimeout = (callback, delay) => {
      const timer = { callback, delay, active: true };
      timers.push(timer);
      return timer;
    };
    const clearTimeout = timer => {
      if (timer) timer.active = false;
    };
    const wait = new Function(
      "setTimeout", "clearTimeout", "isFreshCenterWordState", "findMatchingCenterWord",
      `let cancelPendingCenterWordFill = null;\n${waitSource}\nreturn waitForFreshMatchingCenterWord;`
    )(
      setTimeout,
      clearTimeout,
      () => fresh,
      () => match
    );
    return {
      wait,
      setFresh: value => { fresh = value; },
      setMatch: value => { match = value; },
      activeDelays: () => timers.filter(timer => timer.active).map(timer => timer.delay).sort((a, b) => a - b),
      run: delay => {
        const timer = timers.find(item => item.active && item.delay === delay);
        assert.ok(timer, `Expected an active ${delay}ms timer`);
        timer.active = false;
        timer.callback();
      }
    };
  }

  const success = makeHarness();
  let matched = null;
  let timedOut = false;
  success.wait(["label"], {}, {
    timeout: 3000,
    pollInterval: 500,
    onMatch: result => { matched = result; },
    onTimeout: () => { timedOut = true; }
  });
  assert.deepEqual(success.activeDelays(), [500, 3000], "The first check must occur after 500ms");
  success.run(500);
  assert.equal(matched, null, "No candidate should be selected before MIC generates it");
  assert.deepEqual(success.activeDelays(), [500, 3000], "A missing candidate must schedule another 500ms check");

  const expected = { match: { word: "label" }, controls: [] };
  success.setFresh(true);
  success.setMatch(expected);
  success.run(500);
  assert.equal(matched, expected, "The exact fresh candidate should be returned");
  assert.equal(timedOut, false);
  assert.deepEqual(success.activeDelays(), [], "Successful selection must clear both polling and timeout timers");

  const timeout = makeHarness();
  let timeoutCalled = false;
  timeout.wait(["label"], {}, {
    timeout: 1500,
    pollInterval: 500,
    onMatch: () => assert.fail("A missing candidate must not be selected"),
    onTimeout: () => { timeoutCalled = true; }
  });
  timeout.run(1500);
  assert.equal(timeoutCalled, true, "The wait must stop after the configured timeout");
  assert.deepEqual(timeout.activeDelays(), [], "Timeout must clear the pending polling timer");
}

async function run() {
  testSetTimeoutPollingAndCleanup();

  const match = fillCenterWordWith(true);
  const filled = [];
  await match.fill(() => "label", true, filled);
  assert.equal(match.getBlurred(), 1);
  assert.equal(match.getSelected(), 1);
  assert.equal(filled.length, 1);
  assert.equal(filled[0].value, "label");

  const timeout = fillCenterWordWith(false);
  const notFilled = [];
  await timeout.fill(() => "label", true, notFilled);
  assert.equal(timeout.getBlurred(), 1);
  assert.equal(timeout.getSelected(), 0);
  assert.equal(notFilled.length, 0, "Missing live match must not be reported as successful fill");

  assert.match(source, /await fillCenterWord\(get, shouldApply, filled\)/);
  assert.match(source, /const pollInterval = options\.pollInterval \?\? 500/);
  assert.match(source, /pollTimer = setTimeout\(check, pollInterval\)/);
  assert.match(source, /if \(pollTimer\) clearTimeout\(pollTimer\)/);
  assert.match(source, /cleanup\(\);\s*onTimeout\(\)/);
  console.log("MIC_CENTER_WORD_DEFERRED_TEST=PASS");
}

run().catch(error => { console.error(error); process.exitCode = 1; });