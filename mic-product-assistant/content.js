(() => {
  if (window.__MIC_BULK_FILL_CONTENT_LOADED__) return;
  window.__MIC_BULK_FILL_CONTENT_LOADED__ = true;
  let cancelPendingCenterWordFill = null;
  let activeFillDiagnostics = null;
  // Preserve the first observed value independently of DOM defaultValue/defaultChecked.
  // Fill operations may synchronize those browser defaults, so they cannot serve as a baseline.
  const controlInitialSnapshots = new WeakMap();

  const MULTI_VALUE_KEYS = [
    "关键词",
    "keyword",
    "keywords",
    "中心词",
    "产品亮点",
    "适用门店",
    "支付方式"
  ];

  const KEY_ALIASES = new Map([
    ["产品名称", ["产品名称", "product name", "title"]],
    ["中心词", ["中心词", "core word", "core keyword"]],
    ["关键词", ["关键词", "keyword", "keywords"]],
    ["产品分组", ["产品分组", "group"]],
    ["产品型号", ["产品型号", "model", "model no", "model number"]],
    ["产品亮点1", ["产品亮点1", "亮点1", "highlight 1"]],
    ["产品亮点2", ["产品亮点2", "亮点2", "highlight 2"]],
    ["产品亮点3", ["产品亮点3", "亮点3", "highlight 3"]],
    ["适用门店", ["适用门店", "applicable store", "store"]],
    ["安装方式", ["安装方式", "installation"]],
    ["内容支持", ["内容支持", "content support"]],
    ["显示颜色", ["显示颜色", "display color", "color"]],
    ["分辨率", ["分辨率", "resolution"]],
    ["屏幕尺寸", ["屏幕尺寸", "screen size", "size"]],
    ["显示技术", ["显示技术", "display technology"]],
    ["运输包装", ["运输包装", "transport package", "package"]],
    ["规格", ["规格", "specification"]],
    ["商标", ["商标", "trademark", "brand"]],
    ["原产地", ["原产地", "origin", "place of origin"]],
    ["Package Gross Weight", ["package gross weight", "package gross we", "包裹毛重"]],
    ["Logic", ["logic"]],
    ["Weight", ["weight", "重量"]],
    ["Update Efficiency", ["update efficiency"]],
    ["Work Efficiency", ["work efficiency"]],
    ["Technology", ["technology", "技术"]],
    ["Power Supply Mode", ["power supply mode", "power supply mod", "供电"]],
    ["计量单位", ["计量单位", "unit"]],
    ["单个包裹内产品数量", ["单个包裹内产品数量", "products per package"]],
    ["单个包裹长", ["单个包裹长", "package length", "长"]],
    ["单个包裹宽", ["单个包裹宽", "package width", "宽"]],
    ["单个包裹高", ["单个包裹高", "package height", "高"]],
    ["单个包裹毛重", ["单个包裹毛重", "gross weight"]],
    ["港口", ["港口", "port"]],
    ["提供样品", ["提供样品", "sample"]],
    ["样品单价", ["样品单价", "sample price"]],
    ["样品单位", ["样品单位", "sample unit"]],
    ["单次最多拿样数量", ["单次最多拿样数量", "最大拿样数量", "最多拿样数量", "样品数量", "max sample quantity", "max samples count"]],
    ["样品描述", ["样品描述", "sample description"]],
    ["支付方式", ["支付方式", "payment", "payment method"]],
    ["产量", ["产量", "production capacity", "capacity"]],
    ["海关编码", ["海关编码", "hs code"]],
    ["产品详情", ["产品详情", "product details", "description", "overview"]],
    ["FAQ问题1", ["faq问题1", "问题1", "faq question 1"]],
    ["FAQ答案1", ["faq答案1", "答案1", "faq answer 1"]]
  ]);

  const SECTION_ALIASES = [
    { names: ["基本信息", "产品信息", "basic information"], selector: ".bd.J-bd:has([data-anchor='prodName']), .product-form-wrap .bd.J-bd:first-of-type" },
    { names: ["产品展示", "图片视频", "product display"], root: "productDisplay" },
    { names: ["产品亮点", "亮点", "highlights"], root: "highlights" },
    { names: ["产品属性", "标准属性", "自定义属性", "attributes", "custom attributes"], root: "customProperties" },
    { names: ["规格管理", "specification management", "spec management"], root: "specManagement" },
    { names: ["FOB价格设置", "fob价格设置", "价格设置", "fob price", "pricing"], root: "specSku" },
    { names: ["计量单位", "unit"], root: "unit" },
    { names: ["包裹尺寸", "package dimensions", "package"], root: "package" },
    { names: ["运费信息", "shipping", "freight"], root: "shipping" },
    { names: ["发货效率信息", "发货效率", "delivery efficiency"], root: "sent" },
    { names: ["样品单交易设置", "样品交易设置", "样品", "sample"], root: "sample" },
    { names: ["其他信息设置", "其它信息", "其他信息", "other information"], root: "otherInfo" },
    { names: ["FAQ", "常见问题"], root: "faq" },
    { names: ["产品详情", "details", "product details"], root: "detail" }
  ];

  // Keep the DOM section registry separate from the display-name aliases:
  // extraction, filling and readback all rely on these stable MIC page roots.
  const SECTION_ROOTS = {
    basicInfo: ".bd.J-bd:has([data-anchor='prodName'])",
    productDisplay: ".form-item[data-anchor='picIds'], [data-anchor='picIds']",
    specManagement: ".bd.J-bd.spec-mng[data-anchor='specsMng']",
    specSku: ".bd.J-bd[data-anchor='skuFob']",
    customProperties: ".bd.J-properties-wrap.J-bd[data-anchor='prodAttrs']",
    ladderPrices: ".bd.J-bd[data-anchor='skuFob']",
    highlights: "#highlightRoot",
    faq: "#faqRoot",
    keywords: ".form-item[data-anchor='prodKeyword']",
    detail: ".prod-desc[data-anchor='prodDescript'], #detailRoot",
    unit: ".bd.J-bd[data-anchor='unit']",
    package: ".bd.J-bd[data-anchor='package']",
    shipping: ".bd.J-bd[data-anchor='shipping']",
    sent: ".bd.J-bd[data-anchor='sent']",
    sample: ".bd.J-bd[data-anchor='sample']",
    otherInfo: ".bd.J-bd[data-anchor='other'], .bd.J-bd[data-anchor='otherInfo'], .bd.J-bd:has(input[name='prodPaymentType'])"
  };

  const SIMPLE_FIELD_BINDINGS = [
    { key: "产品名称", root: "basicInfo", selector: "textarea[name='prodName']" },
    { key: "产品型号", root: "basicInfo", selector: "input[name='prodModel']" },
    { key: "运输包装", root: "customProperties", selector: "input[name='prodPacking']" },
    { key: "规格", root: "customProperties", selector: "input[name='prodStandard']" },
    { key: "商标", root: "customProperties", selector: "input[name='prodTrademark']" },
    { key: "原产地", root: "customProperties", selector: "input[name='prodOrigin']" },
    { key: "单个包裹内产品数量", root: "package", selector: "input[name='packProdNum']" },
    { key: "单个包裹长", root: "package", selector: "input[name='packDepth']" },
    { key: "单个包裹宽", root: "package", selector: "input[name='packWidth']" },
    { key: "单个包裹高", root: "package", selector: "input[name='packHeight']" },
    { key: "单个包裹毛重", root: "package", selector: "input[name='grossWeight']" },
    { key: "港口", root: "sent", selector: "input.J-port" },
    { key: "产量", root: "otherInfo", selector: "input[name='prodProductivity']" },
    { key: "海关编码", root: "otherInfo", selector: "input[name='hsCode']" }
  ];

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === "MIC_PRODUCT_INFO_EXTRACT") {
      try {
        sendResponse({ ok: true, data: extractProductEditContext() });
      } catch (error) {
        sendResponse({ ok: false, error: error.message });
      }
      return false;
    }

    if (message.type === "MIC_CATEGORY_FORM_SCHEMA_EXTRACT") {
      try {
        sendResponse({ ok: true, data: extractCategoryFormSchema() });
      } catch (error) {
        sendResponse({ ok: false, error: error.message });
      }
      return false;
    }

    if (message.type !== "MIC_BULK_FILL_APPLY") {
      return false;
    }

    (async () => {
      try {
        sendResponse(await fillPage(message.text || "", true));
      } catch (error) {
        sendResponse({
          filled: [],
          failed: [{ key: "插件执行", expected: "", actual: "", reason: error.message || "未知执行错误" }],
          unmatched: [],
          skipped: [],
          validation: { status: "FAIL", method: "post-fill-context-readback", checkedCount: 0, passedCount: 0, failedCount: 1, unmatchedCount: 0, skippedCount: 0 }
        });
      }
    })();
    return true;
  });

  function extractProductEditContext() {
    const sections = [];
    const addSection = (name) => {
      const section = { name, fields: [] };
      sections.push(section);
      return section;
    };
    const markSectionExists = (section) => {
      section.exists = true;
      return section;
    };
    const addField = (section, field) => {
      if (!field?.fieldName) return;
      const options = uniqueOptions(field.options);
      section.fields.push({
        fieldName: field.fieldName,
        bulkFillFieldName: field.bulkFillFieldName || field.fieldName,
        fieldOrigin: field.fieldOrigin || "mic_builtin",
        fieldType: field.fieldType || "页面字段（MIC 默认）",
        required: Boolean(field.required),
        controlType: field.controlType || "text",
        value: field.value ?? "",
        ...(typeof field.valueState === "string" ? { valueState: field.valueState } : {}),
        ...(options.length ? { options } : {}),
        ...(Array.isArray(field.optionLabelRepairs) && field.optionLabelRepairs.length ? { optionLabelRepairs: field.optionLabelRepairs } : {}),
        ...(typeof field.otherInputSupported === "boolean" ? { otherInputSupported: field.otherInputSupported } : {}),
        ...(field.otherInputLocator ? { otherInputLocator: field.otherInputLocator } : {}),
        ...(field.domLocator ? { domLocator: field.domLocator } : {}),
        ...(field.domScope ? { domScope: field.domScope } : {}),
        ...(Number.isInteger(field.domIndex) && field.domIndex >= 0 ? { domIndex: field.domIndex } : {}),
        ...(field.nameLocator ? { nameLocator: field.nameLocator } : {}),
        ...(field.valueLocator ? { valueLocator: field.valueLocator } : {}),
        ...(typeof field.active === "boolean" ? { active: field.active } : {}),
        ...(typeof field.disabled === "boolean" ? { disabled: field.disabled } : {}),
        ...(Number.isFinite(field.maxLength) && field.maxLength > 0 ? { maxLength: field.maxLength } : {}),
        ...(Number.isFinite(field.nameMaxLength) && field.nameMaxLength > 0 ? { nameMaxLength: field.nameMaxLength } : {}),
        ...(Number.isFinite(field.otherInputMaxLength) && field.otherInputMaxLength > 0 ? { otherInputMaxLength: field.otherInputMaxLength } : {})
      });
    };

    extractBasicInformation(addSection("基本信息"), addField);
    extractHighlights(addSection("产品亮点"), addField);
    extractProductAttributes(addSection("产品属性"), addField);
    extractSpecifications(addSection("规格管理"), addField, markSectionExists);
    extractFobPricing(addSection("FOB价格设置"), addField);
    extractUnit(addSection("计量单位"), addField);
    extractSimpleSection(addSection("包裹尺寸"), addField, "package", [
      ["单个包裹内产品数量", "input[name='packProdNum']"],
      ["单个包裹长", "input[name='packDepth']"],
      ["单个包裹宽", "input[name='packWidth']"],
      ["单个包裹高", "input[name='packHeight']"],
      ["单个包裹毛重", "input[name='grossWeight']"]
    ]);
    extractSimpleSection(addSection("运费信息"), addField, "shipping", [
      ["运费模板", "select[name='logTemplateId']"]
    ]);
    extractDelivery(addSection("发货效率信息"), addField);
    extractSample(addSection("样品单交易设置"), addField);
    extractOtherInformation(addSection("其他信息设置"), addField);
    extractFaq(addSection("FAQ"), addField);

    const extractedSections = sections
      .filter((section) => section.fields.length || section.exists)
      .map((section) => ({
        name: section.name,
        ...(section.exists ? { exists: true } : {}),
        ...(section.empty ? { empty: true } : {}),
        fields: section.fields
      }));
    const fields = extractedSections.flatMap((section) => section.fields);
    const lengthMetadata = collectFieldLengthMetadata(extractedSections);
    const customFields = fields.filter((field) => field.fieldOrigin === "user_added_custom_attribute");
    const contextSummary = summarizeContextFields(fields);
    const warnings = extractedSections.flatMap((section) =>
      section.fields.flatMap((field) => {
        const fieldWarnings = [];
        if (field.fieldOrigin === "user_added_custom_attribute") {
          const collision = getBuiltinFieldCollision(field.fieldName);
          if (collision) {
            fieldWarnings.push({
              code: "CUSTOM_ATTRIBUTE_NAME_COLLIDES_WITH_BUILTIN",
              section: section.name,
              fieldName: field.fieldName,
              conflictingSection: collision.section,
              conflictingFieldName: collision.fieldName,
              message: "自定义属性名称与 MIC 内置字段“" + collision.fieldName + "”重名；插件不会将该内置字段值写入此自定义属性。"
            });
          }
        }
        const encodingWarning = getFieldEncodingWarning(section.name, field);
        if (encodingWarning) fieldWarnings.push(encodingWarning);
        return fieldWarnings;
      })
    );
    const category = cleanText(
      document.querySelector(".selected-catlog .J-selected-cat-text, .selected-catlog .J-selected-cat-text span")?.textContent ||
      document.querySelector("[data-anchor='cateCode'] .J-selector-text")?.textContent || ""
    );

    return {
      schema: "mic-product-edit-context/v1",
      contractVersion: "1.6",
      purpose: "供 AI 理解当前 MIC 产品编辑页的可回填表单字段、当前值及初始 DOM 状态，并基于权威产品资料逐字段优化",
      extractedAt: new Date().toISOString(),
      page: { category },
      classificationGuide: {
        mic_standard_property: "MIC 根据产品目录默认提供的标准属性，不是用户手动新增",
        mic_builtin_property: "MIC 产品属性区固定自带字段，不是用户手动新增",
        user_added_custom_attribute: "用户通过“添加自定义属性”手动新增的属性名与属性值",
        mic_builtin: "MIC 页面默认自带的普通表单字段"
      },
      valueStateSemantics: "unchanged_from_initial 表示当前值与插件首次观察该控件时保存的独立基线相同；changed_since_initial 表示当前值相对该基线发生变化。首次提取时记录已渲染控件；插件创建的动态控件在首次写入前记录基线。状态不证明人工填写、已保存或已获批准；placeholder、not_rendered、not_comparable 分别表示占位值、动态控件尚未渲染、无法比较。valueState 不证明产品事实。",
      summary: {
        sectionCount: extractedSections.length,
        fieldCount: fields.length,
        defaultFieldCount: fields.length - customFields.length,
        customFieldCount: customFields.length,
        ...contextSummary,
        warningCount: warnings.length
      },
      ...(warnings.length ? { warnings } : {}),
      capabilities: extractPageCapabilities(),
      lengthMetadata,
      sections: extractedSections
    };
  }

  function extractCategoryFormSchema() {
    const context = extractProductEditContext();
    const excludedCurrentProductCustomAttributes = [];
    const excludedNonBulkFillFields = [];

    const sections = (context.sections || [])
      .map((section) => {
        const fields = (section.fields || []).flatMap((field) => {
          const bulkFillFieldName = field.bulkFillFieldName || field.fieldName;

          if (field.fieldOrigin === "user_added_custom_attribute") {
            excludedCurrentProductCustomAttributes.push({
              section: section.name,
              fieldName: field.fieldName
            });
            return [];
          }

          if (bulkFillFieldName === "产品分组") {
            excludedNonBulkFillFields.push({
              section: section.name,
              fieldName: field.fieldName
            });
            return [];
          }

          return [{
            fieldName: field.fieldName,
            bulkFillFieldName,
            fieldOrigin: field.fieldOrigin,
            fieldType: field.fieldType,
            required: Boolean(field.required),
            controlType: field.controlType,
            ...(typeof field.active === "boolean" ? { active: field.active } : {}),
            ...(typeof field.disabled === "boolean" ? { disabled: field.disabled } : {}),
            ...(field.options?.length ? { options: field.options } : {}),
            ...(field.optionLabelRepairs?.length ? { optionLabelRepairs: field.optionLabelRepairs } : {}),
            ...(typeof field.otherInputSupported === "boolean" ? { otherInputSupported: field.otherInputSupported } : {}),
            ...(field.otherInputLocator ? { otherInputLocator: field.otherInputLocator } : {}),
            ...(Number.isFinite(field.maxLength) && field.maxLength > 0 ? { maxLength: field.maxLength } : {}),
            ...(Number.isFinite(field.nameMaxLength) && field.nameMaxLength > 0 ? { nameMaxLength: field.nameMaxLength } : {}),
            ...(Number.isFinite(field.otherInputMaxLength) && field.otherInputMaxLength > 0 ? { otherInputMaxLength: field.otherInputMaxLength } : {}),
            ...(field.domLocator ? { domLocator: field.domLocator } : {}),
            ...(field.domScope ? { domScope: field.domScope } : {}),
            ...(Number.isInteger(field.domIndex) && field.domIndex >= 0 ? { domIndex: field.domIndex } : {}),
            ...(field.nameLocator ? { nameLocator: field.nameLocator } : {}),
            ...(field.valueLocator ? { valueLocator: field.valueLocator } : {})
          }];
        });

        if (!fields.length && !section.exists) return null;
        return {
          name: section.name,
          ...(section.exists ? { exists: true } : {}),
          ...(section.empty ? { empty: true } : {}),
          fields
        };
      })
      .filter(Boolean);

    const fields = sections.flatMap((section) => section.fields);
    const standardProperties = fields.filter((field) => field.fieldOrigin === "mic_standard_property");
    const lengthMetadata = collectFieldLengthMetadata(sections);
    const warnings = sections.flatMap((section) =>
      section.fields.map((field) => getFieldEncodingWarning(section.name, field)).filter(Boolean)
    );

    return {
      schema: "mic-category-form-schema/v1",
      contractVersion: "1.3",
      purpose: "供 AI 复用某个 MIC 类别的真实表单结构；不包含当前产品值，不作为产品事实来源",
      capturedAt: context.extractedAt || new Date().toISOString(),
      category: {
        label: context.page?.category || ""
      },
      source: {
        kind: "mic-product-edit-context/v1",
        productValuesRemoved: true,
        userAddedCustomAttributesExcluded: true,
        nonBulkFillFieldsExcluded: true
      },
      summary: {
        sectionCount: sections.length,
        fieldCount: fields.length,
        standardPropertyCount: standardProperties.length,
        excludedCurrentProductCustomAttributeCount: excludedCurrentProductCustomAttributes.length,
        excludedNonBulkFillFieldCount: excludedNonBulkFillFields.length,
        warningCount: warnings.length
      },
      capabilities: context.capabilities || {},
      lengthMetadata,
      ...(warnings.length ? { warnings } : {}),
      sections
    };
  }

  function extractPageCapabilities() {
    const keywordRoot = findSectionRoot("keywords") || findSectionRoot("basicInfo");
    const keywordControls = keywordRoot
      ? [...keywordRoot.querySelectorAll("textarea[name=\'prodKeyword\'], .J-keyword-value")].filter(isVisible)
      : [];
    const highlightRoot = findSectionRoot("highlights");
    const faqRoot = findSectionRoot("faq");
    const highlightControls = highlightRoot
      ? [...highlightRoot.querySelectorAll("textarea.highlight-text, textarea[placeholder=\'请输入产品亮点\']")].filter(isDisplayed)
      : [];
    const faqBlocks = faqRoot ? [...faqRoot.querySelectorAll(".atom-faq")] : [];
    const customRoot = findSectionRoot("customProperties");
    const customRows = customRoot ? [...customRoot.querySelectorAll(".J-selfprop")] : [];
    const specRoot = findSectionRoot("specManagement");
    const specGroups = specRoot ? getSpecGroups(specRoot) : [];
    const specGroupAddButton = specRoot ? findAddSpecGroupButton(specRoot) : null;
    const specValueSlotsRendered = specGroups.reduce(
      (total, group) => total + getSpecValueInputs(group).length,
      0
    );
    const specHelpText = cleanText(
      specRoot?.querySelector(".J-specsMng-header .help-desc")?.textContent || ""
    );
    const specCombinationLimitMatch = specHelpText.match(/最多可填写\s*(\d+)\s*种组合规格/);
    const specValueAddSupported = specGroups.length
      ? specGroups.every((group) => Boolean(findAddSpecValueButton(group)))
      : null;

    return {
      centerWordMode: "single",
      centerWordCandidateCount: getCenterWordControls().length,
      centerWordDeferredSupported: Boolean(findSectionRoot("basicInfo")?.querySelector("textarea[name='prodName']")),
      keywordSlotsRendered: keywordControls.length,
      keywordAddSupported: Boolean(keywordRoot?.querySelector(".J-keyword-add")),
      keywordPluginInputCeiling: 20,
      customAttributeSlotsRendered: customRows.length,
      customAttributeAddSupported: Boolean(customRoot?.querySelector(".J-prop-add") ||
        customRows.some((row) => !row.querySelector("input[name='customPropName']")?.value.trim())),
      customAttributePluginInputCeiling: 15,
      highlightSlotsRendered: highlightControls.length,
      highlightAddSupported: Boolean(highlightRoot && findAddHighlightButton(highlightRoot)),
      highlightPluginInputCeiling: 20,
      faqSlotsRendered: faqBlocks.length,
      faqAddSupported: Boolean(faqRoot && findAddFaqButton(faqRoot)),
      faqPluginInputCeiling: 12,
      specManagementExists: Boolean(specRoot),
      specGroupsRendered: specGroups.length,
      specGroupAddSupported: Boolean(specGroupAddButton),
      specGroupPluginInputCeiling: 10,
      specValueSlotsRendered,
      specValueAddSupported,
      specValueAddSupportedAfterGroupCreation: true,
      specValuePluginInputCeiling: 20,
      specRecommendedMinimumGroups: /建议填写一个规格/.test(specHelpText) ? 1 : null,
      specCombinationPlatformLimit: specCombinationLimitMatch ? Number(specCombinationLimitMatch[1]) : null,
      specRecommendationText: specHelpText || null,
      shippingTemplateBulkFill: Boolean(findSectionRoot("shipping")?.querySelector("select[name='logTemplateId']")),
      explicitOtherOptionSupported: true,
      checkboxOtherInputSupported: true,
      fieldMaxLengthMetadata: true,
      strictOptionMatching: true,
      fillPostVerification: true,
      productDetailBulkFill: false
    };
  }

  function extractBasicInformation(section, addField) {
    const root = findSectionRoot("basicInfo") || document;
    addControlField(section, addField, "产品名称", root.querySelector("textarea[name='prodName']"));

    // Center-word options are generated after the product title changes. Preserve
    // the field as an inactive dynamic target even when no candidates are rendered.
    const centerWords = getCenterWordControls();
    const candidateReady = centerWords.length > 0;
    if (root.querySelector("textarea[name='prodName']") || candidateReady) {
      addField(section, {
        fieldName: "中心词",
        fieldType: candidateReady ? "页面字段（MIC 默认）" : "动态字段（填写产品名称后生成候选词）",
        controlType: "checkbox-group",
        value: centerWords.filter((item) => item.checked).map(centerWordText),
        valueState: candidateReady ? getControlGroupValueState(centerWords) : "not_rendered",
        options: centerWords.map(centerWordText),
        domLocator: "input[name='prodCenterWord']",
        active: candidateReady
      });
    }

    [...root.querySelectorAll("textarea[name='prodKeyword']")].forEach((control, index) => {
      addControlField(section, addField, `关键词${index + 1}`, control, {
        bulkFillFieldName: index === 0 ? "关键词" : `关键词${index + 1}`
      });
    });

    const productGroup = readProductGroupState();
    if (productGroup) {
      addField(section, {
        fieldName: "产品分组",
        controlType: "selector",
        value: productGroup.label,
        valueState: normalizeProductGroupLabel(productGroup.label) ? "not_comparable" : "placeholder"
      });
    }
    addControlField(section, addField, "产品型号", root.querySelector("input[name='prodModel']"));
  }

  function extractHighlights(section, addField) {
    const root = findSectionRoot("highlights");
    if (!root) return;
    [...root.querySelectorAll("textarea.highlight-text, textarea[placeholder='请输入产品亮点']")]
      .forEach((control, index) => addControlField(section, addField, `产品亮点${index + 1}`, control, {
        domScope: SECTION_ROOTS.highlights,
        domIndex: getScopedDomIndex(SECTION_ROOTS.highlights, control)
      }));
  }

  function extractProductAttributes(section, addField) {
    const root = findSectionRoot("customProperties");
    if (!root) return;

    [...root.querySelectorAll(".J-stand-prop")].forEach((block, blockIndex) => {
      const label = cleanFieldLabel(block.querySelector(".form-label")?.textContent || "") || block.getAttribute("cz-name") || "标准属性";
      const boxes = [...block.querySelectorAll("input[type='checkbox'][name='propertyValue']")];
      const select = block.querySelector("select[name='propertyValue']");
      const other = block.querySelector("input.J-prop-other, input[name='industryPropOtherValue']");
      const otherOption = boxes.length
        ? boxes.some(isOtherChoiceControl)
        : Boolean(select && [...select.options].some((item) => {
            const labels = [item.textContent, item.getAttribute("cz-html") || ""].map(normalize);
            return item.value === "-1" || labels.some((optionLabel) =>
              optionLabel === "other" || optionLabel === "others" || optionLabel === "其他" || optionLabel.startsWith("other")
            );
          }));
      const otherInputSupported = Boolean(other || otherOption);
      let value = "";
      let options = [];
      let optionLabelRepairs = [];
      let controlType = "text";
      const optionLabelContext = [label, block.getAttribute("cz-name") || ""].filter(Boolean).join(" ");

      if (boxes.length) {
        controlType = "checkbox-group";
        options = boxes.map(choiceText);
        value = boxes.filter((item) => item.checked).map((item) => {
          if (!isOtherChoiceControl(item)) return choiceText(item);
          const customValue = String(other?.value || "").trim();
          return customValue ? "Other: " + customValue : "Other";
        });
      } else if (select) {
        controlType = "select";
        options = selectOptions(select, optionLabelContext);
        optionLabelRepairs = getOptionLabelRepairs(select, optionLabelContext);
        const selectedOption = select.options[select.selectedIndex];
        const selectedIsOther = select.value === "-1" ||
          [selectedOption?.textContent, selectedOption?.getAttribute("cz-html") || ""]
            .some((optionLabel) => ["other", "others", "其他"].includes(normalize(optionLabel)));
        const customValue = String(other?.value || "").trim();
        value = selectedIsOther
          ? (customValue ? "Other: " + customValue : "Other")
          : selectedOptionText(select, optionLabelContext);
      }

      const otherMaxLength = Number(other?.getAttribute("maxlength") || 0);
      addField(section, {
        fieldName: label,
        fieldOrigin: "mic_standard_property",
        fieldType: "标准属性（MIC 默认）",
        required: isRequiredField(block),
        controlType,
        value,
        valueState: getControlGroupValueState(boxes.length ? [...boxes, other] : [select, other]),
        options,
        ...(optionLabelRepairs.length ? { optionLabelRepairs } : {}),
        otherInputSupported,
        ...(otherInputSupported ? {
          otherInputLocator: other ? getDomLocator(other) : "input.J-prop-other, input[name='industryPropOtherValue']"
        } : {}),
        ...(Number.isFinite(otherMaxLength) && otherMaxLength > 0 ? { otherInputMaxLength: otherMaxLength } : {}),
        domLocator: getDomLocator(select || boxes[0]),
        domScope: SECTION_ROOTS.customProperties,
        domIndex: blockIndex
      });
    });

    const fixedProperties = [
      ["运输包装", "input[name='prodPacking']"],
      ["规格", "input[name='prodStandard']"],
      ["商标", "input[name='prodTrademark']"],
      ["原产地", "input[name='prodOrigin']"]
    ];
    fixedProperties.forEach(([fieldName, selector]) => {
      const control = root.querySelector(selector);
      if (!control) return;
      addField(section, {
        fieldName,
        fieldOrigin: "mic_builtin_property",
        fieldType: "固定属性（MIC 默认）",
        required: isRequiredField(control.closest(".form-item")),
        controlType: "text",
        value: control.value || "",
        valueState: getControlValueState(control),
        ...(Number(control.getAttribute("maxlength") || 0) > 0 ? { maxLength: Number(control.getAttribute("maxlength")) } : {}),
        domLocator: getDomLocator(control),
        domScope: SECTION_ROOTS.customProperties
      });
    });

    [...root.querySelectorAll(".J-selfprop")].forEach((row, index) => {
      const nameInput = row.querySelector("input[name='customPropName']");
      const valueInput = row.querySelector("input[name='customPropValue']");
      if (!nameInput || !valueInput) return;
      const valueMaxLength = Number(valueInput.getAttribute("maxlength") || 0);
      const nameMaxLength = Number(nameInput.getAttribute("maxlength") || 0);
      const rowScope = SECTION_ROOTS.customProperties + " .prop-drag-fields.J-self-wrap";
      addField(section, {
        fieldName: nameInput.value.trim() || ("未命名自定义属性" + (index + 1)),
        fieldOrigin: "user_added_custom_attribute",
        fieldType: "自定义属性（手动添加）",
        controlType: "custom-attribute-pair",
        value: valueInput.value || "",
        valueState: getControlGroupValueState([nameInput, valueInput]),
        bulkFillFieldName: nameInput.value.trim() || ("未命名自定义属性" + (index + 1)),
        ...(Number.isFinite(valueMaxLength) && valueMaxLength > 0 ? { maxLength: valueMaxLength } : {}),
        ...(Number.isFinite(nameMaxLength) && nameMaxLength > 0 ? { nameMaxLength } : {}),
        domLocator: getDomLocator(nameInput) + " + " + getDomLocator(valueInput),
        domScope: rowScope,
        domIndex: index,
        nameLocator: getDomLocator(nameInput),
        valueLocator: getDomLocator(valueInput)
      });
    });
  }

  function extractSpecifications(section, addField, markSectionExists) {
    const root = findSectionRoot("specManagement");
    if (!root) return;
    markSectionExists(section);
    const groups = [...root.querySelectorAll(".spec-group")];
    if (!groups.length) {
      section.empty = true;
      addSpecificationTemplateFields(section, addField);
      return;
    }
    groups.forEach((group, groupIndex) => {
      const groupNumber = groupIndex + 1;
      addControlField(section, addField, `规格${groupNumber}名称`, group.querySelector("input[name='specName'], .J-inp-specName"), {
        bulkFillFieldName: groupIndex === 0 ? "规格名称" : `规格${groupNumber}名称`
      });
      [...group.querySelectorAll("input[name='specValue'], .J-inp-specValue")].forEach((control, valueIndex) => {
        addControlField(section, addField, `规格${groupNumber}值${valueIndex + 1}`, control, {
          bulkFillFieldName: groupIndex === 0 ? "规格值" : `规格${groupNumber}值`
        });
      });
    });
  }

  function addSpecificationTemplateFields(section, addField) {
    addField(section, {
      fieldName: "规格1名称",
      bulkFillFieldName: "规格名称",
      fieldOrigin: "mic_builtin",
      fieldType: "动态字段（当前未渲染；需先点击添加规格）",
      required: false,
      controlType: "text",
      value: "",
      valueState: "not_rendered",
      active: false,
      domLocator: "button.J-btn-addSpecGroup -> input[name='specName']"
    });
    addField(section, {
      fieldName: "规格1值1",
      bulkFillFieldName: "规格值",
      fieldOrigin: "mic_builtin",
      fieldType: "动态字段（当前未渲染；需先点击添加规格）",
      required: false,
      controlType: "text-list",
      value: "",
      valueState: "not_rendered",
      active: false,
      domLocator: "button.J-btn-addSpecGroup -> input[name='specValue']"
    });
  }

  function extractFobPricing(section, addField) {
    const root = findSectionRoot("specSku");
    if (!root) return;
    const modeControls = [...root.querySelectorAll("input[name='fobPriceType']")];
    const selectedModeControl = modeControls.find((item) => item.checked);
    const selectedModeValue = String(selectedModeControl?.value ?? "").trim();
    // The live MIC form explicitly defines fobPriceType values 0, 1, 2 and 3.
    // Never infer a commercial price mode from DOM order when the value is absent.
    const activeMode = /^[0-3]$/.test(selectedModeValue) ? selectedModeValue : "";
    // FOB price mode is a real Bulk Fill field. Keep its structure in the
    // reusable Category Schema, but never copy the current product's selection.
    if (modeControls.length) {
      addField(section, {
        fieldName: "FOB价格模式",
        bulkFillFieldName: "FOB价格模式",
        fieldOrigin: "mic_builtin",
        fieldType: "页面字段（MIC 默认）",
        required: isRequiredField(modeControls[0].closest(".form-item")),
        controlType: "radio-group",
        value: getFobPriceModeLabel(activeMode, root),
        valueState: getControlGroupValueState(modeControls),
        options: ["一口价销售", "按规格价格销售", "阶梯价销售", "区间价销售", "可洽谈"],
        active: modeControls.some((item) => !item.disabled && isVisible(item.closest("label") || item)),
        disabled: modeControls.every((item) => Boolean(item.disabled)),
        domLocator: "input[name='fobPriceType']",
        domScope: SECTION_ROOTS.specSku,
        domIndex: getScopedDomIndex(SECTION_ROOTS.specSku, modeControls[0])
      });
    }

    // The MOQ strategy is a separate radio group inside the SKU-price panel.
    // It may exist in the DOM while the panel is hidden and its controls disabled.
    // Preserve the selected value and expose the real control state instead of
    // treating an inactive/default value as a confirmed commercial setting.
    const pricingStrategyControls = [...root.querySelectorAll("input[name='pricingStrategy']")];
    if (pricingStrategyControls.length) {
      addFobChoiceGroupField(section, addField, "最小起订量设置", pricingStrategyControls);
    }

    if (activeMode === "0") {
      const fixedRows = getSkuPriceRows(root);
      fixedRows.forEach((row, index) => {
        [
          ["规格最小起订量", "input[name='skuMinOrder'], input[name='skuMinOrder_one']"],
          ["规格商品编码", "input[name='skuCode'], input[name='skuCode_one']"],
          ["规格库存", "input[name='skuStock'], input[name='skuStock_one']"],
          ["规格单价", "input[name='skuPrice'], input[name='skuPrice_one']"]
        ].forEach(([name, selector]) => addFobControlField(section, addField, fixedRows.length > 1 ? `${name}${index + 1}` : name, row.querySelector(selector)));
      });
      return;
    }

    if (activeMode === "1") {
      [...root.querySelectorAll("tr.J-ladder-item")].forEach((row, index) => {
        addFobControlField(section, addField, `价格区间${index + 1}起订量`, row.querySelector("input.J-ladderMOQ"));
        addFobControlField(section, addField, `价格区间${index + 1}单价`, row.querySelector("input.J-ladderprice"));
      });
      addFobControlField(section, addField, "库存", root.querySelector("input.J-ladderstock"));
      return;
    }

    if (activeMode === "2") {
      [
        ["区间价最小起订量", "input.J-reference-MOQ"],
        ["区间价最低价", "input.J-reference-price1"],
        ["区间价最高价", "input.J-reference-price2"],
        ["区间价库存", "input[name='prodStockNewOfBase']"]
      ].forEach(([name, selector]) => addFobControlField(section, addField, name, root.querySelector(selector)));
      return;
    }

    if (activeMode === "3") {
      addFobControlField(section, addField, "可洽谈最小起订量", root.querySelector("input[name='prodMinimumOrderOfNegotiate']"));
      addFobControlField(section, addField, "可洽谈库存", root.querySelector("input[name='prodStockNewOfNegotiate']"));
    }
  }

  function extractUnit(section, addField) {
    const root = findSectionRoot("unit");
    if (!root) return;
    const mode = getCurrentFobPriceMode();
    const selector = mode === "0" || mode === "3" ? "select[name='prodMinimumOrderTypeOfNegotiate']" : mode === "2" ? "select[name='prodMinimumOrderTypeOfBase']" : "select[name='prodMinimumOrderTypeOfLadder']";
    addControlField(section, addField, "计量单位", root.querySelector(selector));
  }

  function extractSimpleSection(section, addField, rootName, bindings) {
    const root = findSectionRoot(rootName);
    if (!root) return;
    bindings.forEach(([name, selector]) =>
      addControlField(section, addField, name, root.querySelector(selector), {
        domScope: SECTION_ROOTS[rootName]
      })
    );
  }

  function extractDelivery(section, addField) {
    const root = findSectionRoot("sent");
    if (!root) return;
    const quantity = [...root.querySelectorAll("input[name='stockingNum']")];
    const days = [...root.querySelectorAll("input[name='stockingDay']")];
    for (let index = 0; index < Math.max(quantity.length, days.length); index += 1) {
      const rowNumber = index + 1;
      addControlField(section, addField, `发货期数量${rowNumber}`, quantity[index], {
        bulkFillFieldName: index === 0 ? "发货期数量" : `发货期数量${rowNumber}`
      });
      addControlField(section, addField, `发货期时间${rowNumber}`, days[index], {
        bulkFillFieldName: index === 0 ? "发货期时间" : `发货期时间${rowNumber}`
      });
    }
    const portControl = root.querySelector("input.J-port");
    addControlField(section, addField, "港口", portControl, {
      domScope: SECTION_ROOTS.sent,
      domIndex: getScopedDomIndex(SECTION_ROOTS.sent, portControl)
    });
  }

  function extractSample(section, addField) {
    const root = findSectionRoot("sample");
    if (!root) return;
    addChoiceGroupField(section, addField, "提供样品", [...root.querySelectorAll("input[name='provideMode']")]);
    addControlField(section, addField, "样品单价", root.querySelector("input[name='samplesPrice']"));
    addControlField(section, addField, "样品单位", root.querySelector("select[name='samplesPricePacking']"));
    addControlField(section, addField, "单次最多拿样数量", root.querySelector("input[name='maxSamplesCount']"));
    addControlField(section, addField, "样品描述", root.querySelector("input[name='samplesDesc']"));
  }

  function extractOtherInformation(section, addField) {
    const root = findSectionRoot("otherInfo");
    if (!root) return;
    addChoiceGroupField(section, addField, "支付方式", [...root.querySelectorAll("input[name='prodPaymentType']")], true);
    addControlField(section, addField, "其他支付方式", root.querySelector("input[name='prodPaymentTypeOther']"));
    addControlField(section, addField, "产量", root.querySelector("input[name='prodProductivity']"));
    addControlField(section, addField, "海关编码", root.querySelector("input[name='hsCode']"));
  }

  function extractFaq(section, addField) {
    const root = findSectionRoot("faq");
    if (!root) return;
    [...root.querySelectorAll(".atom-faq")].forEach((block, index) => {
      const controls = block.querySelectorAll("textarea");
      if (controls[0]) {
        addControlField(section, addField, `FAQ问题${index + 1}`, controls[0], {
          domScope: SECTION_ROOTS.faq,
          domIndex: getScopedDomIndex(SECTION_ROOTS.faq, controls[0])
        });
      }
      if (controls[1]) {
        addControlField(section, addField, `FAQ答案${index + 1}`, controls[1], {
          domScope: SECTION_ROOTS.faq,
          domIndex: getScopedDomIndex(SECTION_ROOTS.faq, controls[1])
        });
      }
    });
  }

  function addControlField(section, addField, fieldName, control, extra = {}) {
    if (!control) return;
    const fieldRoot = control.closest(".form-item, tr, .atom-faq__field") || control.parentElement;
    const type = (control.type || control.tagName || "text").toLowerCase();
    const isSelect = control.tagName === "SELECT";
    const maxLength = Number(control.getAttribute("maxlength") || 0);
    addField(section, {
      fieldName,
      required: isRequiredField(fieldRoot),
      controlType: isSelect ? "select" : type,
      value: isSelect ? selectedOptionText(control) : control.value || "",
      valueState: getControlValueState(control),
      options: isSelect ? selectOptions(control) : [],
      ...(Number.isFinite(maxLength) && maxLength > 0 ? { maxLength } : {}),
      domLocator: getDomLocator(control),
      ...extra
    });
  }

  function addFobControlField(section, addField, fieldName, control) {
    if (!control) return;
    addControlField(section, addField, fieldName, control, {
      active: !control.disabled && isVisible(control),
      disabled: Boolean(control.disabled)
    });
  }

  function addFobChoiceGroupField(section, addField, fieldName, controls) {
    if (!controls.length) return;
    const selected = controls.find((item) => item.checked);
    addField(section, {
      fieldName,
      bulkFillFieldName: fieldName,
      required: isRequiredField(controls[0].closest(".form-item")),
      controlType: "radio-group",
      value: selected ? choiceText(selected) : "",
      valueState: getControlGroupValueState(controls),
      options: controls.map(choiceText),
      active: controls.some((item) => !item.disabled && isVisible(item.closest("label") || item)),
      disabled: controls.every((item) => Boolean(item.disabled)),
      domLocator: getDomLocator(controls[0]),
      domScope: SECTION_ROOTS.specSku,
      domIndex: getScopedDomIndex(SECTION_ROOTS.specSku, controls[0])
    });
  }

  function addChoiceGroupField(section, addField, fieldName, controls, multiple = false) {
    if (!controls.length) return;
    const selected = controls.filter((item) => item.checked).map(choiceText);
    addField(section, {
      fieldName,
      required: isRequiredField(controls[0].closest(".form-item")),
      controlType: multiple ? "checkbox-group" : "radio-group",
      value: multiple ? selected : selected[0] || "",
      valueState: getControlGroupValueState(controls),
      options: controls.map(choiceText),
      domLocator: getDomLocator(controls[0])
    });
  }

  function choiceText(control) {
    return getPreferredOptionLabel([
      control.getAttribute("cz-html"),
      control.closest("label")?.textContent,
      control.textContent,
      control.value
    ]);
  }

  function isOtherChoiceControl(control) {
    if (!control) return false;
    const label = normalize(choiceText(control));
    return control.value === "-1" || label === "other" || label === "others" || label === "其他" || label.startsWith("other");
  }

  function selectedOptionText(select, fieldName = "") {
    const option = select?.selectedOptions?.[0] || [...(select?.options || [])].find((item) => item.selected);
    const text = getPreferredOptionLabel([
      option?.getAttribute("cz-html"),
      option?.textContent
    ], fieldName);
    return /^(请选择|please select)$/i.test(text) ? "" : text;
  }

  function selectOptions(select, fieldName = "") {
    return [...(select?.options || [])]
      .map((option) => getPreferredOptionLabel([
        option.getAttribute("cz-html"),
        option.textContent
      ], fieldName))
      .filter((text) => text && !/^(请选择|please select)$/i.test(text));
  }

  function uniqueOptions(values = []) {
    return [...new Set(
      values
        .map((value) => cleanText(value))
        .filter((text) => text && !/^(请选择|please select)$/i.test(text))
    )];
  }

  function getDomLocator(control) {
    if (!control) return "";
    const tag = control.tagName?.toLowerCase() || "input";
    const id = control.id;
    if (id) return "#" + cssEscape(id);
    const dataId = control.getAttribute("data-id");
    if (dataId) return tag + "[data-id='" + cssEscape(dataId) + "']";
    const name = control.getAttribute("name");
    if (name) return tag + "[name='" + cssEscape(name) + "']";
    const className = [...control.classList || []].find(Boolean);
    return className ? tag + "." + cssEscape(className) : tag;
  }

  function getScopedDomIndex(scopeSelector, control) {
    if (!scopeSelector || !control) return -1;
    const scope = document.querySelector(scopeSelector);
    const locator = getDomLocator(control);
    if (!scope || !locator) return -1;
    return [...scope.querySelectorAll(locator)].indexOf(control);
  }

  function cssEscape(value) {
    return String(value || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  }

  function isRequiredField(root) {
    if (!root) return false;
    const requirement = root.querySelector("[data-required='true']");
    if (requirement) return true;
    const marker = root.querySelector(".form-label em, .form-label-edit em");
    if (!marker) return false;
    return marker.style.display !== "none" && getComputedStyle(marker).display !== "none";
  }

  function hasExtractedValue(value) {
    return Array.isArray(value) ? value.some(hasExtractedValue) : String(value ?? "").trim().length > 0;
  }

  function readControlSnapshot(control) {
    if (!control) return null;
    const tagName = String(control.tagName || "").toUpperCase();
    const type = String(control.type || "").toLowerCase();

    if (tagName === "SELECT") {
      return {
        kind: "select",
        value: Array.from(control.options || [])
          .filter((option) => option.selected)
          .map((option) => String(option.value ?? ""))
      };
    }

    if (type === "checkbox" || type === "radio") {
      return { kind: "checked", value: Boolean(control.checked) };
    }

    if (control.isContentEditable) {
      return { kind: "text", value: String(control.textContent ?? "") };
    }

    if ("value" in Object(control)) {
      return { kind: "value", value: String(control.value ?? "") };
    }

    return null;
  }

  function rememberControlBaseline(control) {
    if (!control || (typeof control !== "object" && typeof control !== "function")) return null;
    if (!controlInitialSnapshots.has(control)) {
      controlInitialSnapshots.set(control, readControlSnapshot(control));
    }
    return controlInitialSnapshots.get(control);
  }

  function rememberChoiceGroupBaseline(control) {
    if (!control) return;
    const type = String(control.type || "").toLowerCase();
    if (type === "radio" && control.name) {
      const group = [...document.querySelectorAll(`input[type='radio'][name="${CSS.escape(control.name)}"]`)];
      (group.length ? group : [control]).forEach(rememberControlBaseline);
      return;
    }
    rememberControlBaseline(control);
  }

  function getControlValueState(control) {
    if (!control) return "not_comparable";
    const initial = rememberControlBaseline(control);
    const current = readControlSnapshot(control);
    if (!initial || !current || initial.kind !== current.kind) return "not_comparable";
    return JSON.stringify(current.value) === JSON.stringify(initial.value)
      ? "unchanged_from_initial"
      : "changed_since_initial";
  }

  function getControlGroupValueState(controls) {
    const states = (controls || []).filter(Boolean).map(getControlValueState);
    if (!states.length) return "not_comparable";
    if (states.includes("changed_since_initial")) return "changed_since_initial";
    return states.every((state) => state === "unchanged_from_initial")
      ? "unchanged_from_initial"
      : "not_comparable";
  }

  function summarizeContextFields(fields) {
    const valueStateCounts = {
      unchanged_from_initial: 0,
      changed_since_initial: 0,
      placeholder: 0,
      not_rendered: 0,
      not_comparable: 0
    };
    (fields || []).forEach((field) => {
      const state = Object.prototype.hasOwnProperty.call(valueStateCounts, field.valueState)
        ? field.valueState
        : "not_comparable";
      valueStateCounts[state] += 1;
    });
    return {
      nonEmptyFieldCount: (fields || []).filter((field) => hasExtractedValue(field.value)).length,
      valueStateCounts
    };
  }

  function normalizeOptionLabelForField(value, fieldName = "") {
    const text = cleanText(value);
    if (!/(分辨率|resolution)/i.test(String(fieldName || ""))) return text;

    // MIC's Resolution options contain U+FFFD in both cz-html and textContent.
    // In this field only, a numeric-dimension separator has one unambiguous meaning.
    const match = text.match(/^(\d+)\s*\uFFFD\s*(\d+)(\s*pixels?)?$/i);
    if (!match) return text;
    return `${match[1]} × ${match[2]}${match[3] || ""}`;
  }

  function getPreferredOptionLabel(values, fieldName = "") {
    const candidates = (Array.isArray(values) ? values : [values])
      .map(cleanText)
      .filter(Boolean);
    const preferred = candidates.find((value) => !value.includes("\uFFFD")) || candidates[0] || "";
    return normalizeOptionLabelForField(preferred, fieldName);
  }

  function getOptionLabelRepairs(select, fieldName = "") {
    return [...(select?.options || [])].flatMap((option) => {
      const candidates = [
        option.getAttribute("cz-html"),
        option.textContent
      ].map(cleanText).filter(Boolean);
      const sourceLabel = candidates.find((value) => !value.includes("\uFFFD")) || candidates[0] || "";
      const normalizedLabel = normalizeOptionLabelForField(sourceLabel, fieldName);
      if (!sourceLabel.includes("\uFFFD") || normalizedLabel === sourceLabel) return [];
      return [{
        optionValue: String(option.value ?? ""),
        normalizedLabel,
        sourceHadReplacementCharacter: true,
        normalization: "numeric-resolution-separator-to-multiplication-sign"
      }];
    });
  }

  function getFieldEncodingWarning(sectionName, field) {
    const affectedValues = [];
    if (String(field.value ?? "").includes("\uFFFD")) affectedValues.push("value");
    (field.options || []).forEach((value, index) => {
      if (String(value ?? "").includes("\uFFFD")) affectedValues.push(`options[${index}]`);
    });
    if (!affectedValues.length) return null;
    return {
      code: "FIELD_TEXT_ENCODING_REPLACEMENT",
      section: sectionName,
      fieldName: field.fieldName,
      affectedValues,
      message: "字段值或平台选项包含 Unicode 替换字符（U+FFFD），可能发生文本编码损坏；请先核对 MIC 页面原文，不得将损坏选项用于严格匹配。"
    };
  }

  function collectFieldLengthMetadata(sections) {
    const textFields = (sections || []).flatMap((section) =>
      (section.fields || [])
        .filter((field) => ["text", "textarea"].includes(field.controlType))
        .map((field) => ({ section: section.name, field }))
    );
    const missing = textFields.filter(({ field }) => !(Number.isFinite(field.maxLength) && field.maxLength > 0));
    return {
      source: "DOM maxlength attribute",
      controlTypes: ["text", "textarea"],
      textControlCount: textFields.length,
      maxLengthProvidedCount: textFields.length - missing.length,
      maxLengthNotProvidedCount: missing.length,
      maxLengthNotProvidedFields: missing.map(({ section, field }) => ({
        section,
        fieldName: field.fieldName,
        controlType: field.controlType,
        ...(field.domLocator ? { domLocator: field.domLocator } : {})
      })),
      interpretation: "未提供 maxlength 仅表示当前 DOM 未暴露该属性，不代表 MIC 平台没有其他长度限制。"
    };
  }

  function cleanText(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function cleanMultilineText(value) {
    return String(value || "")
      .replace(/\u00a0/g, " ")
      .replace(/[ \t]+/g, " ")
      .replace(/\n\s*\n\s*\n+/g, "\n\n")
      .trim();
  }

  async function fillPage(text, shouldApply) {
    const entries = parseBulkText(text);
    const diagnostics = [];
    activeFillDiagnostics = diagnostics;

    let direct;
    try {
      direct = await fillKnownMadeInChinaFields(entries, shouldApply);
    } finally {
      activeFillDiagnostics = null;
    }

    const attempted = direct.filled.map((item) => ({
      ...item,
      fieldIdentity: resolveFilledFieldIdentity(item, entries)
    }));
    const unmatchedCandidates = entries.filter((entry) =>
      !wasDirectlyFilled(entry, attempted) && !shouldIgnoreUnboundEntry(entry.key)
    );

    if (!shouldApply) {
      return {
        filled: attempted,
        failed: [],
        unmatched: unmatchedCandidates,
        skipped: attempted.filter((item) => Number(item.score) === 0),
        skippedHighlights: direct.skippedHighlights ?? 0,
        validation: { status: "NOT_RUN", method: "dry-run" }
      };
    }

    await sleep(250);
    let verification;
    try {
      verification = validateFilledEntries(attempted);
    } catch (error) {
      verification = {
        passed: [],
        failed: attempted
          .filter((item) => Number(item.score) !== 0)
          .map((item) => ({
            key: item.key,
            expected: item.value,
            actual: "",
            target: item.target,
            reason: "无法读取填充后的表单：" + error.message
          }))
      };
    }

    const failed = [...verification.failed];
    for (const issue of diagnostics) {
      if (!failed.some((item) => normalize(item.key) === normalize(issue.key))) {
        failed.push({
          key: issue.key,
          expected: issue.expected ?? "",
          actual: issue.actual ?? "",
          target: issue.target ?? "",
          code: issue.code,
          reason: issue.message
        });
      }
    }

    const failedKeys = new Set(failed.map((item) => normalize(item.key)));
    const unmatched = unmatchedCandidates.filter((entry) => !failedKeys.has(normalize(entry.key)));
    const skipped = attempted.filter((item) => Number(item.score) === 0);
    const status = failed.length || unmatched.length
      ? "FAIL"
      : skipped.length
        ? "PASS_PARTIAL"
        : "PASS";

    return {
      filled: verification.passed,
      failed,
      unmatched,
      skipped,
      skippedHighlights: direct.skippedHighlights ?? 0,
      validation: {
        status,
        method: "post-fill-context-readback",
        checkedCount: verification.passed.length + verification.failed.length,
        passedCount: verification.passed.length,
        failedCount: failed.length,
        unmatchedCount: unmatched.length,
        skippedCount: skipped.length,
        verifiedAt: new Date().toISOString()
      }
    };
  }

  function validateFilledEntries(filled) {
    const context = extractProductEditContext();
    const fields = (context.sections || []).flatMap((section) =>
      (section.fields || []).map((field) => ({ ...field, section: section.name }))
    );
    const passed = [];
    const failed = [];

    for (const item of filled) {
      if (Number(item.score) === 0) continue;

      const actualField = findContextFieldForKey(fields, item.key, item.fieldIdentity || {});
      if (!actualField) {
        failed.push({
          key: item.key,
          expected: item.value,
          actual: "",
          target: item.target,
          reason: "填充后无法唯一定位到对应板块和字段；可能存在同名字段冲突"
        });
        continue;
      }

      if (contextValueMatches(item.value, actualField)) {
        passed.push({ ...item, actual: actualField.value });
      } else {
        failed.push({
          key: item.key,
          expected: item.value,
          actual: actualField.value,
          target: item.target,
          reason: "填充后回读值与预期不一致"
        });
      }
    }

    return { passed, failed };
  }

  function findContextFieldForKey(fields, key, identity = {}) {
    const aliases = [String(key || "")];
    if (key === "规格名称") aliases.push("规格1名称");
    const specValue = String(key || "").match(/^规格值(\d+)$/);
    if (specValue) aliases.push("规格1值" + specValue[1]);
    if (key === "发货期数量") aliases.push("发货期数量1");
    if (key === "发货期时间") aliases.push("发货期时间1");

    const matchesIdentity = (field) => {
      if (identity.section && normalizeBulkSection(field.section) !== normalizeBulkSection(identity.section)) return false;
      if (identity.fieldOrigin && field.fieldOrigin !== identity.fieldOrigin) return false;
      if (identity.controlType && field.controlType !== identity.controlType) return false;
      return true;
    };
    const uniqueMatch = (candidates) => {
      const matches = candidates.filter(matchesIdentity);
      return matches.length === 1 ? matches[0] : null;
    };

    for (const alias of aliases) {
      const candidates = fields.filter((field) => normalize(field.fieldName) === normalize(alias));
      const match = uniqueMatch(candidates);
      if (match) return match;
      if (candidates.filter(matchesIdentity).length > 1) return null;
    }

    for (const alias of aliases) {
      const candidates = fields.filter((field) => normalize(field.bulkFillFieldName || "") === normalize(alias));
      const match = uniqueMatch(candidates);
      if (match) return match;
      if (candidates.filter(matchesIdentity).length > 1) return null;
    }
    return null;
  }

  function contextValueMatches(expected, actualField) {
    const normalizeToken = (value) => String(value ?? "")
      .replace(/^\s*other(?:s)?\s*[:：=]\s*/i, "")
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase()
      .replace(/×/g, "x")
      .replace(/[–—]/g, "-");

    const isChoiceGroup = actualField.controlType === "checkbox-group" || Array.isArray(actualField.value);
    if (isChoiceGroup) {
      const expectedValues = Array.isArray(expected) ? expected : splitValues(expected);
      const actualValues = Array.isArray(actualField.value) ? actualField.value : splitValues(actualField.value);
      const canonical = (values) => values.map(normalizeToken).filter(Boolean).sort();
      return JSON.stringify(canonical(expectedValues)) === JSON.stringify(canonical(actualValues));
    }

    return normalizeToken(expected) === normalizeToken(actualField.value);
  }

  function recordFillIssue(key, code, message, details = {}) {
    if (!activeFillDiagnostics) return;
    activeFillDiagnostics.push({ key: key || "未知字段", code, message, ...details });
  }

  function wasDirectlyFilled(entry, filledItems) {
    const normalizedKey = normalize(entry?.key).replace(/\d+$/, "");
    const entrySection = normalizeBulkSection(entry?.section || "");
    if (!normalizedKey) return false;

    return filledItems.some((item) => {
      const filledKey = normalize(item.key).replace(/\d+$/, "");
      if (filledKey !== normalizedKey) return false;
      const filledSection = normalizeBulkSection(item.fieldIdentity?.section || item.section || "");
      if (entrySection && filledSection && entrySection !== filledSection) return false;
      if (entrySection && !filledSection) return false;
      return true;
    });
  }

  function shouldIgnoreUnboundEntry(key) {
    const normalizedKey = normalize(key);
    return ["产品分组"].some((item) => normalizedKey === normalize(item));
  }

  async function fillKnownMadeInChinaFields(entries, shouldApply) {
    const filled = [];
    const get = makeEntryGetter(entries);
    const getProductAttributes = makeEntryGetter(entries, "产品属性");
    const getFobPricing = makeEntryGetter(entries, "FOB价格设置");
    const exactGet = makeExactEntryGetter(entries);
    const fobPriceMode = determineFobPriceMode(getFobPricing, getCurrentFobPriceMode());
    const pageIdentity = readPageIdentity();

    fillProductNameBeforeCenterWord(get, shouldApply, filled);
    await fillCenterWord(get, shouldApply, filled);
    if (shouldApply && !verifyProductGroupPreserved(pageIdentity, "标题与中心词处理后")) {
      restorePageIdentity(pageIdentity);
      return { filled, skippedHighlights: 0 };
    }
    fillSimpleBoundFields(get, shouldApply, filled, new Set(["产品名称"]));
    await fillKeywords(entries, shouldApply, filled);
    const skippedHighlights = await fillHighlights(get, shouldApply, filled);
    await fillKnownProperties(getProductAttributes, shouldApply, filled);
    await fillDynamicStandardProperties(entries, shouldApply, filled);
    await fillCustomProperties(entries, getProductAttributes, shouldApply, filled);
    await fillSpecManagement(entries, shouldApply, filled);
    await fillFobPrices(getFobPricing, shouldApply, filled, fobPriceMode);
    fillUnit(get, shouldApply, filled);
    fillPaymentMethods(get, shouldApply, filled);
    fillSampleMode(get, shouldApply, filled);
    fillSampleFields(get, shouldApply, filled);
    fillProductDetails(get, shouldApply, filled);
    await fillDeliveryEfficiency(exactGet, shouldApply, filled);
    fillFreightTemplate(get, shouldApply, filled);
    await fillFaq(exactGet, shouldApply, filled);

    if (shouldApply) {
      restorePageIdentity(pageIdentity);
      await sleep(120);
      restorePageIdentity(pageIdentity);
      verifyProductGroupPreserved(pageIdentity, "全部字段填充后");
    }

    return { filled, skippedHighlights };
  }

  function readProductGroupState() {
    const root = findSectionRoot("basicInfo") || document;
    const groupRoot = root.querySelector("[data-anchor='groupId']");
    if (!groupRoot) return null;

    const groupLabel = groupRoot.querySelector(".J-selector-text, .choice-selt-inner")?.cloneNode(true);
    groupLabel?.querySelectorAll("i").forEach((icon) => icon.replaceWith(" > "));
    const idInput = groupRoot.querySelector("input[name='groupId'], input[id='groupId']")
      || root.querySelector("input[name='groupId'], input[id='groupId']");

    return {
      label: cleanText(groupLabel?.textContent || ""),
      id: String(idInput?.value || "")
    };
  }

  function normalizeProductGroupLabel(value) {
    const normalized = normalize(value);
    return ["", normalize("请选择"), normalize("please select")].includes(normalized) ? "" : normalized;
  }

  function sameProductGroupState(expected, actual) {
    if (!expected) return true;
    if (!actual) return false;
    return normalizeProductGroupLabel(expected.label) === normalizeProductGroupLabel(actual.label)
      && (!expected.id || String(expected.id) === String(actual.id || ""));
  }

  function verifyProductGroupPreserved(identity, stage) {
    const expected = identity?.productGroup;
    if (!expected) return true;

    const actual = readProductGroupState();
    if (sameProductGroupState(expected, actual)) return true;

    const alreadyReported = activeFillDiagnostics?.some((issue) => issue.code === "PRODUCT_GROUP_CHANGED");
    if (!alreadyReported) {
      recordFillIssue(
        "产品分组",
        "PRODUCT_GROUP_CHANGED",
        "填充过程中原有产品分组发生变化。产品分组不属于 Bulk Fill 字段；插件不会猜测并自动重选，请在 MIC 页面恢复原分组后重新提取 Context。",
        {
          expected: expected.label || "请选择",
          actual: actual?.label || "无法读取",
          expectedId: expected.id || "",
          actualId: actual?.id || "",
          stage
        }
      );
    }
    return false;
  }

  function readPageIdentity() {
    const form = document.querySelector("form.J-addProduct-form");
    const draftId = document.querySelector("input[name='draftId'], #draftId")?.value || "";
    let prodId = "";
    try {
      prodId = new URL(location.href).searchParams.get("prodId") || "";
    } catch (_error) {
      prodId = "";
    }

    return { form, draftId, prodId, productGroup: readProductGroupState() };
  }

  function restorePageIdentity(identity) {
    if (!identity) return;

    const form = identity.form?.isConnected ? identity.form : document.querySelector("form.J-addProduct-form");
    if (!form) return;

    if (identity.draftId) {
      const draftInput = form.querySelector("input[name='draftId'], #draftId") || document.querySelector("input[name='draftId'], #draftId");
      if (draftInput && !draftInput.value) {
        setNativeValue(draftInput, identity.draftId);
        dispatchEditableEvents(draftInput);
      }
    }

    if (identity.prodId && !form.querySelector("input[name='prodId']")) {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = "prodId";
      input.value = identity.prodId;
      form.prepend(input);
    }
  }

  function fillProductNameBeforeCenterWord(get, shouldApply, filled) {
    const binding = SIMPLE_FIELD_BINDINGS.find((item) => item.key === "产品名称");
    if (!binding) return;
    const value = get(binding.key);
    if (!value) return;
    const control = queryBinding(binding);
    if (!control || !isFillableKnownControl(control)) return;
    if (shouldApply && !applyProductNameWithoutBlur(control, value)) return;
    filled.push({ key: binding.key, value, target: `${binding.root} ${binding.selector}`, score: 120 });
  }

  function applyProductNameWithoutBlur(control, value) {
    const fittedValue = fitControlValue(control, value, "产品名称");
    if (fittedValue === null) return false;
    triggerFieldFocus(control);
    setNativeValue(control, fittedValue);
    dispatchFieldEvent(control, "beforeinput", window.InputEvent || Event, { inputType: "insertText", data: null });
    control.dispatchEvent(new Event("input", { bubbles: true }));
    control.dispatchEvent(new Event("change", { bubbles: true }));
    return String(control.value || "") === fittedValue;
  }

  function fillSimpleBoundFields(get, shouldApply, filled, skipKeys = new Set()) {
    for (const binding of SIMPLE_FIELD_BINDINGS) {
      if (skipKeys.has(binding.key)) continue;
      const value = get(binding.key);
      if (!value) continue;
      const control = queryBinding(binding);
      if (!control || !isFillableKnownControl(control)) continue;
      if (shouldApply && !applyValue(control, value, binding.key)) continue;
      filled.push({ key: binding.key, value, target: `${binding.root} ${binding.selector}`, score: 120 });
    }
  }

  async function fillCenterWord(get, shouldApply, filled) {
    const requestedValues = splitValues(get("中心词", "core word", "core keyword"));
    if (!requestedValues.length) return;

    if (!shouldApply) {
      const result = findMatchingCenterWord(requestedValues);
      if (result?.match) {
        filled.push({ key: "中心词", value: centerWordText(result.match), target: centerWordLocator(result.match), score: 120 });
      }
      return;
    }

    // Refresh the MIC candidate list after updating the title, and do not
    // count this field as filled until a matching on-page option is selected.
    cancelPendingCenterWordFill?.();
    cancelPendingCenterWordFill = null;
    const beforeSnapshot = createCenterWordSnapshot();
    const titleBinding = SIMPLE_FIELD_BINDINGS.find((binding) => binding.key === "产品名称");
    const titleControl = titleBinding ? queryBinding(titleBinding) : null;
    if (titleControl) triggerTitleBlurForCenterWords(titleControl);
    const result = await new Promise((resolve) => {
      cancelPendingCenterWordFill = waitForFreshMatchingCenterWord(requestedValues, beforeSnapshot, {
        timeout: 6000,
        pollInterval: 500,
        onMatch: resolve,
        onTimeout: () => resolve(null)
      });
    });
    if (!result?.match) {
      recordFillIssue("中心词", "CENTER_WORD_NOT_MATCHED", "MIC 没有生成与中心词完全匹配的候选项；请重新提取当前 Context 并选择真实候选词。", { expected: requestedValues.join("; ") });
      return;
    }

    selectSingleCenterWord(result.match, result.controls);
    filled.push({
      key: "中心词",
      value: centerWordText(result.match),
      target: centerWordLocator(result.match),
      score: 120
    });
  }

  function triggerTitleBlurForCenterWords(titleControl) {
    if (!titleControl) return;
    triggerFieldBlur(titleControl);
    clickOutsideControl(titleControl);
  }

  function clickOutsideControl(control) {
    // Never synthesize a click on an arbitrary form item: it may be a selector
    // such as 产品分组. The page body is a neutral blur target.
    const fallback = document.body || document.documentElement;
    if (!fallback || fallback === control) return;
    dispatchMouseIntent(fallback);
  }

  function waitForFreshMatchingCenterWord(requestedValues, previousSnapshot, options = {}) {
    const timeout = options.timeout ?? 6000;
    const pollInterval = options.pollInterval ?? 500;
    const onMatch = options.onMatch || (() => {});
    const onTimeout = options.onTimeout || (() => {});
    let pollTimer = 0;
    let timeoutTimer = 0;
    let done = false;

    const cleanup = () => {
      if (done) return;
      done = true;
      if (pollTimer) clearTimeout(pollTimer);
      if (timeoutTimer) clearTimeout(timeoutTimer);
      if (cancelPendingCenterWordFill === cleanup) cancelPendingCenterWordFill = null;
    };

    const check = () => {
      pollTimer = 0;
      if (done) return;

      if (isFreshCenterWordState(previousSnapshot)) {
        const result = findMatchingCenterWord(requestedValues);
        if (result?.match) {
          cleanup();
          onMatch(result);
          return;
        }
      }

      pollTimer = setTimeout(check, pollInterval);
    };

    // MIC generates the center-word checkbox list asynchronously after the
    // product-name blur event. Poll every 500ms until an exact fresh candidate
    // appears, then clear both timers before selecting it.
    pollTimer = setTimeout(check, pollInterval);
    timeoutTimer = setTimeout(() => {
      cleanup();
      onTimeout();
    }, timeout);
    return cleanup;
  }

  function createCenterWordSnapshot() {
    const controls = getCenterWordControls();
    return {
      controls: new Set(controls),
      signature: centerWordSignature(controls)
    };
  }

  function isFreshCenterWordState(previousSnapshot) {
    const controls = getCenterWordControls();
    if (!controls.length) return false;
    if (!previousSnapshot) return true;
    if (controls.some((control) => !previousSnapshot.controls.has(control))) return true;
    return centerWordSignature(controls) !== previousSnapshot.signature;
  }

  function centerWordSignature(controls = getCenterWordControls()) {
    return controls
      .map((control) => [
        centerWordText(control),
        control.value || "",
        control.id || ""
      ].join(":"))
      .join("|");
  }

  function findMatchingCenterWord(requestedValues) {
    const controls = getCenterWordControls();
    if (!controls.length) return null;
    for (const requested of requestedValues) {
      const match = controls.find((control) => sameOptionExact(requested, centerWordText(control)));
      if (match) return { match, controls };
    }
    return null;
  }

  function getCenterWordBox() {
    return document.querySelector(".center-words-box.J-center-words-box, .J-center-words-box, .center-words-box");
  }

  function getCenterWordControls() {
    const centerWordBox = getCenterWordBox();
    const selectors = [
      ".J-center-words input[name='prodCenterWord']",
      ".center-words input[name='prodCenterWord']",
      ".J-center-words-box input[type='checkbox']",
      "input[name='prodCenterWord']",
      "input[name*='CenterWord' i]",
      "input[name*='centerWord' i]"
    ];
    const controls = selectors.flatMap((selector) => [...document.querySelectorAll(selector)]);
    if (centerWordBox) {
      controls.unshift(...centerWordBox.querySelectorAll("input[type='checkbox'], input[type='radio'], input[name='prodCenterWord']"));
    }
    return uniqueControls(controls)
      .filter((control) => !control.disabled && !isHiddenCenterWordControl(control) && centerWordText(control));
  }

  function uniqueControls(controls) {
    return [...new Set(controls)];
  }

  function isHiddenCenterWordControl(control) {
    const root = control.closest(".J-center-words, .center-words, .form-item") || control;
    const style = window.getComputedStyle?.(root);
    return style?.display === "none" || style?.visibility === "hidden";
  }

  function centerWordText(control) {
    const label = control.closest("label");
    const explicitLabel = control.id ? document.querySelector(`label[for="${CSS.escape(control.id)}"]`) : null;
    return cleanText(
      control.getAttribute("cz-html")
      || control.getAttribute("data-word")
      || control.getAttribute("data-value")
      || control.value
      || label?.textContent
      || explicitLabel?.textContent
      || control.parentElement?.textContent
      || ""
    );
  }

  function centerWordLocator(control) {
    if (control.id) return `#${control.id}`;
    if (control.name) return `input[name='${control.name}']`;
    return "input[name='prodCenterWord']";
  }

  function selectSingleCenterWord(target, controls) {
    const clickable = target.closest("label") || (target.id && document.querySelector(`label[for="${CSS.escape(target.id)}"]`)) || target;
    triggerFieldFocus(target);
    if (!target.checked) clickCenterWordChoice(clickable);
    for (const control of controls) {
      const checked = control === target;
      syncCheckedAttribute(control, checked);
      control.dispatchEvent(new Event("input", { bubbles: true }));
      control.dispatchEvent(new Event("change", { bubbles: true }));
    }
    triggerFieldBlur(target);
  }

  function clickCenterWordChoice(clickable) {
    for (const type of ["mouseover", "mouseenter", "mousedown", "mouseup"]) {
      clickable.dispatchEvent(new MouseEvent(type, { bubbles: type !== "mouseenter", cancelable: true, view: window }));
    }
    try {
      clickable.click?.();
    } catch (_error) {
      // Hidden legacy checkbox; final state is synced by selectSingleCenterWord().
    }
  }

  function queryBinding(binding) {
    const root = findSectionRoot(binding.root);
    if (!root) return null;
    return root.querySelector(binding.selector);
  }

  function normalizeBulkSection(section) {
    const value = normalize(section);
    const aliases = new Map([
      ["产品属性", "productattributes"],
      ["标准属性", "productattributes"],
      ["自定义属性", "productattributes"],
      ["attributes", "productattributes"],
      ["customattributes", "productattributes"],
      ["fob价格设置", "fobpricesettings"],
      ["价格设置", "fobpricesettings"],
      ["fobpricesetting", "fobpricesettings"],
      ["fobpricesettings", "fobpricesettings"],
      ["pricing", "fobpricesettings"],
      ["基本信息", "basicinformation"],
      ["产品信息", "basicinformation"],
      ["basicinformation", "basicinformation"]
    ]);
    return aliases.get(value) || value;
  }

  function getBuiltinFieldCollision(fieldName) {
    const value = normalize(fieldName);
    const fobModeNames = new Set([
      "fob价格模式", "fob价格类型", "fobpricemode", "fobpricingmode",
      "价格模式", "价格类型", "定价方式", "pricingmode", "pricetype"
    ]);
    if (fobModeNames.has(value)) {
      return { fieldName: "FOB价格模式", section: "FOB价格设置" };
    }
    const pricingStrategyNames = new Set([
      "最小起订量设置", "moq策略", "moqstrategy", "pricingstrategy",
      "minimumorderquantitystrategy"
    ]);
    return pricingStrategyNames.has(value)
      ? { fieldName: "最小起订量设置", section: "FOB价格设置" }
      : null;
  }

  function getFobPriceModeLabel(mode, root = null) {
    if (String(mode) === "0" && root) {
      const skuLabel = root.querySelector("span.J-sku-price-radio");
      const fixedLabel = root.querySelector("span.J-fixed-price-radio");
      if (skuLabel && isVisible(skuLabel)) return cleanText(skuLabel.textContent) || "按规格价格销售";
      if (fixedLabel && isVisible(fixedLabel)) return cleanText(fixedLabel.textContent) || "一口价销售";
    }
    return ({
      "0": "一口价/按规格价格销售",
      "1": "阶梯价销售",
      "2": "区间价销售",
      "3": "可洽谈"
    })[String(mode)] || "";
  }

  function resolveFilledFieldIdentity(item, entries) {
    const target = String(item.target || "").toLowerCase();
    const key = normalize(item.key);

    // Check fixed built-in property controls before custom-row markers.
    // The section root "customProperties" must not be confused with "customProp".
    if (/prodpacking|prodstandard|prodtrademark|prodorigin/.test(target)) {
      return { section: "产品属性", fieldOrigin: "mic_builtin_property", controlType: "text" };
    }
    if (target === "customprop" || target.startsWith("customprop ") ||
        target.includes("custompropname") || target.includes("custompropvalue")) {
      return { section: "产品属性", fieldOrigin: "user_added_custom_attribute", controlType: "custom-attribute-pair" };
    }
    if (key === normalize("FOB价格模式") || target.includes("fobpricetype")) {
      return { section: "FOB价格设置", fieldOrigin: "mic_builtin", controlType: "radio-group" };
    }
    if (target.includes("j-stand-prop")) {
      return { section: "产品属性", fieldOrigin: "mic_standard_property" };
    }
    if (/sku|ladder|reference|negotiate/.test(target)) {
      return { section: "FOB价格设置" };
    }

    const aliases = new Set(getAliases(item.key).map(normalize));
    const matches = (entries || []).filter((entry) => aliases.has(normalize(entry.key)));
    const sections = [...new Set(matches.map((entry) => normalizeBulkSection(entry.section)).filter(Boolean))];
    if (sections.length === 1) return { section: matches[0].section };
    return {};
  }

  function getCustomPropertyEntries(entries) {
    return (entries || []).filter((entry) =>
      normalizeBulkSection(entry.section) === "productattributes" &&
      shouldUseCustomProperty(entry.key)
    );
  }

  function hasNonEmptyValue(value) {
    return value !== null && value !== undefined && String(value).trim() !== "";
  }

  function makeEntryGetter(entries, sectionName = "") {
    const expectedSection = sectionName ? normalizeBulkSection(sectionName) : "";
    const scopedEntries = (entries || []).filter((entry) =>
      !expectedSection || normalizeBulkSection(entry.section) === expectedSection
    );
    const byKey = new Map();

    for (const entry of scopedEntries) {
      const key = normalize(entry.key);
      if (!key) continue;
      const values = byKey.get(key) || [];
      values.push(entry.value);
      byKey.set(key, values);
    }

    const resolve = (key) => {
      const normalizedKey = normalize(key);
      const exact = byKey.get(normalizedKey);
      if (exact?.length === 1) return exact[0];
      if (exact?.length > 1) return "";

      const aliases = getAliases(key).map(normalize);
      const matches = [];
      for (const [entryKey, values] of byKey.entries()) {
        if (aliases.includes(entryKey)) matches.push(...values);
      }
      return matches.length === 1 ? matches[0] : "";
    };

    return (...keys) => {
      for (const key of keys) {
        const value = resolve(key);
        if (hasNonEmptyValue(value)) return value;
      }
      return "";
    };
  }

  function makeExactEntryGetter(entries) {
    const byKey = new Map();
    for (const entry of entries) {
      byKey.set(normalize(entry.key), entry.value);
    }

    return (...keys) => {
      for (const key of keys) {
        const exact = byKey.get(normalize(key));
        if (hasNonEmptyValue(exact)) return exact;
      }
      return "";
    };
  }

  function collectKeywordValues(entries) {
    const values = [];
    const numberedValues = new Map();
    const joinedKeys = new Set([normalize("关键词"), normalize("keyword"), normalize("keywords")]);

    for (const entry of entries || []) {
      const key = normalize(entry.key);
      if (joinedKeys.has(key)) {
        // Keep repeated "关键词：" rows in their original order instead of
        // collapsing them into a Map where only the final row survives.
        values.push(...splitValues(entry.value));
        continue;
      }

      const numbered = key.match(/^(?:关键词|keywords?)(\d+)$/);
      if (numbered) {
        const single = splitValues(entry.value)[0];
        if (single) numberedValues.set(Number(numbered[1]), single);
      }
    }

    // Explicitly numbered slots override the corresponding position when both
    // canonical joined rows and numbered fields are supplied.
    for (const [slot, value] of numberedValues) {
      values[slot - 1] = value;
    }

    return values.filter(Boolean).slice(0, 20);
  }

  async function fillKeywords(entries, shouldApply, filled) {
    const keywordValues = collectKeywordValues(entries);
    for (let index = 0; index < keywordValues.length; index += 1) {
      const key = index === 0 ? "关键词" : "关键词" + (index + 1);
      const target = "textarea[name='prodKeyword'] #" + (index + 1);
      const value = keywordValues[index];
      const control = await getSequentialKeywordControl(index, shouldApply);
      if (!control) {
        if (shouldApply) {
          recordFillIssue(
            key,
            "KEYWORD_SLOT_NOT_CREATED",
            "MIC 未能创建第 " + (index + 1) + " 个关键词输入框，后续关键词未填充。",
            { expected: value, target }
          );
        }
        break;
      }
      if (shouldApply && !applyValue(control, value, key)) {
        recordFillIssue(
          key,
          "KEYWORD_FILL_FAILED",
          "第 " + (index + 1) + " 个关键词未能写入 MIC 输入框。",
          { expected: value, target }
        );
        break;
      }
      filled.push({ key, value, target, score: 120 });
    }
  }

  async function getSequentialKeywordControl(index, shouldApply) {
    const root = findSectionRoot("keywords");
    if (!root) return null;

    for (let attempts = 0; attempts < 8; attempts += 1) {
      const controls = [...root.querySelectorAll("textarea[name='prodKeyword'], .J-keyword-value")].filter(isVisible);
      if (controls[index]) return controls[index];

      if (!shouldApply) return null;

      const previous = controls[index - 1];
      if (previous && !previous.value.trim()) return null;

      const button = root.querySelector(".J-keyword-add");
      if (!button) return null;
      button.click();
      await sleep(160);
    }
    return null;
  }

  async function fillHighlights(get, shouldApply, filled) {
    const values = [];
    for (let index = 0; index < 20; index += 1) {
      const value = get(`产品亮点${index + 1}`, `亮点${index + 1}`, `highlight ${index + 1}`);
      if (!value) break;
      values.push({ key: `产品亮点${index + 1}`, value });
    }

    let skippedHighlights = 0;
    const appliedValues = [];
    for (let index = 0; index < values.length; index += 1) {
      const control = await getSequentialHighlightControl(index, shouldApply);
      if (!control) {
        skippedHighlights = values.length - index;
        break;
      }
      const { key, value } = values[index];
      if (shouldApply && !applyValue(control, value, key)) {
        skippedHighlights = values.length - index;
        break;
      }
      filled.push({ key, value, target: `#highlightRoot textarea #${index + 1}`, score: 120 });
      appliedValues.push(shouldApply ? control.value : value);
    }
    if (shouldApply) syncModuleJson("J-highlightJsonStr", "highlight", appliedValues);
    return skippedHighlights;
  }

  async function getSequentialHighlightControl(index, shouldApply) {
    const root = findSectionRoot("highlights");
    if (!root) return null;
    for (let attempts = 0; attempts < 8; attempts += 1) {
      const controls = [...root.querySelectorAll("textarea.highlight-text, textarea[placeholder='请输入产品亮点']")].filter(isDisplayed);
      if (controls[index]) return controls[index];

      if (!shouldApply) return null;

      const previous = controls[index - 1];
      if (previous && !previous.value.trim()) return null;

      const button = findAddHighlightButton(root);
      if (!button) return null;
      button.click();
      await sleep(160);
    }
    return null;
  }

  function findAddHighlightButton(root) {
    const selectors = [
      ".J-add-highlight",
      ".J-highlight-add",
      ".add-highlight",
      ".atom-button--button"
    ];
    for (const selector of selectors) {
      const button = root.querySelector(selector);
      if (button && isVisible(button) && /添加亮点|Add\s*Highlight/i.test(button.textContent || button.title || "")) return button;
    }

    const allButtons = [...root.querySelectorAll("button, a, [role='button']")];
    return allButtons.find((el) => /添加亮点|Add\s*Highlight/i.test(el.textContent || el.title || "")) || null;
  }

  async function fillFaq(exactGet, shouldApply, filled) {
    const faqValues = [];
    for (let index = 0; index < 12; index += 1) {
      const question = exactGet(`FAQ问题${index + 1}`, `问题${index + 1}`, `faq question ${index + 1}`);
      const answer = exactGet(`FAQ答案${index + 1}`, `答案${index + 1}`, `faq answer ${index + 1}`);
      if (!question && !answer) continue;

      const block = await getSequentialFaqBlock(index, shouldApply);
      if (!block) break;

      const textareas = block.querySelectorAll("textarea");
      let appliedQuestion = "";
      let appliedAnswer = "";
      if (question && textareas[0]) {
        if (!shouldApply || applyModuleTextareaValue(textareas[0], question, `FAQ问题${index + 1}`)) {
          appliedQuestion = shouldApply ? textareas[0].value : question;
          filled.push({ key: `FAQ问题${index + 1}`, value: question, target: `#faqRoot question #${index + 1}`, score: 120 });
        }
      }
      if (answer && textareas[1]) {
        if (!shouldApply || applyModuleTextareaValue(textareas[1], answer, `FAQ答案${index + 1}`)) {
          appliedAnswer = shouldApply ? textareas[1].value : answer;
          filled.push({ key: `FAQ答案${index + 1}`, value: answer, target: `#faqRoot answer #${index + 1}`, score: 120 });
        }
      }
      if (appliedQuestion || appliedAnswer) faqValues.push({ question: appliedQuestion, answer: appliedAnswer });
    }
    if (shouldApply) syncModuleJson("J-faqJsonStr", "faq", faqValues);
  }

  async function getSequentialFaqBlock(index, shouldApply) {
    const root = findSectionRoot("faq");
    if (!root) return null;
    for (let attempts = 0; attempts < 8; attempts += 1) {
      const blocks = [...root.querySelectorAll(".atom-faq")];
      if (blocks[index]) return blocks[index];

      if (!shouldApply) return null;

      const previous = blocks[index - 1];
      if (previous) {
        const textareas = previous.querySelectorAll("textarea");
        if ([...textareas].some((textarea) => !textarea.value.trim())) return null;
      }

      const button = findAddFaqButton(root);
      if (!button) return null;
      button.click();
      await sleep(180);
    }
    return null;
  }

  function findAddFaqButton(root = document) {
    const buttons = [...root.querySelectorAll("button, a, [role='button']")];
    return buttons.find((el) => /添加FAQ|Add\s*FAQ/i.test(el.textContent || el.title || "")) || null;
  }

  function syncModuleJson(textareaId, blockName, items) {
    const textarea = document.getElementById(textareaId);
    if (!textarea || !items.length) return;

    let current = null;
    try {
      current = JSON.parse(textarea.value || textarea.textContent || "");
    } catch {
      current = null;
    }

    const block = current?.block?.find?.((item) => item.name === blockName) || { name: blockName, sign: `${blockName}-${Date.now()}` };
    const dataItem = {
      name: blockName,
      sign: block.sign,
      data: blockName === "faq"
        ? { list: items, items, faqList: items }
        : { list: items, items, highlightList: items },
      value: blockName === "faq"
        ? { list: items, items, faqList: items }
        : { list: items, items, highlightList: items }
    };

    const next = {
      dsl: current?.dsl || 1,
      block: current?.block?.length ? current.block : [block],
      data: [dataItem]
    };

    triggerFieldFocus(textarea);
    setNativeValue(textarea, JSON.stringify(next));
    textarea.textContent = textarea.value;
    dispatchEditableEvents(textarea);
  }

  async function fillKnownProperties(get, shouldApply, filled) {
    const propAliases = [
      ["适用门店", "Store Type"],
      ["安装方式", "Mounting Type"],
      ["内容支持", "Content Support"],
      ["显示颜色", "Color Options"],
      ["分辨率", "Resolution"],
      ["屏幕尺寸", "Screen Size"],
      ["显示技术", "Display Technology"],
      ["认证", "Certification"],
      ["功率", "Power"],
      ["发光颜色", "Emitting Color"],
      ["电压", "Voltage"],
      ["防护等级", "IP Rating"]
    ];

    for (const [key, english] of propAliases) {
      const value = get(key, english);
      if (!value) continue;
      const block = findPropertyBlock(key, english);
      if (!block) continue;

      if (block.getAttribute("cz-type") === "checkbox") {
        if (!(await fillCheckboxGroupOrOther(block, value, shouldApply, key))) continue;
      } else {
        const select = block.querySelector("select");
        if (!select || !(await fillSelectOrOther(select, value, block, shouldApply, key))) continue;
      }

      filled.push({ key, value, target: `.J-stand-prop ${english}`, score: 120 });
    }
  }

  async function fillDynamicStandardProperties(entries, shouldApply, filled) {
    const get = makeEntryGetter(entries, "产品属性");
    const alreadyFilled = new Set(filled.map((item) => normalize(item.key)));

    const root = findSectionRoot("customProperties");
    if (!root) return;
    const blocks = [...root.querySelectorAll(".J-stand-prop")];
    for (const block of blocks) {
      const label = cleanFieldLabel(block.querySelector(".form-label")?.textContent || "");
      const english = block.getAttribute("cz-name") || "";
      const value = get(label, english);
      if (!value || alreadyFilled.has(normalize(label)) || alreadyFilled.has(normalize(english))) continue;

      if (block.getAttribute("cz-type") === "checkbox") {
        if (!(await fillCheckboxGroupOrOther(block, value, shouldApply, label || english))) continue;
      } else {
        const select = block.querySelector("select");
        if (!select || !(await fillSelectOrOther(select, value, block, shouldApply, label || english))) continue;
      }

      filled.push({ key: label || english, value, target: ".J-stand-prop " + (english || label), score: 115 });
    }
  }

  function cleanFieldLabel(text) {
    return String(text || "")
      .replace(/\*/g, "")
      .replace(/[：:]\s*$/, "")
      .trim();
  }

  async function fillSpecManagement(entries, shouldApply, filled) {
    const sectionEntries = getSpecManagementEntries(entries);
    const groups = parseSpecGroups(sectionEntries);
    if (!groups.length) return;

    for (let index = 0; index < groups.length; index += 1) {
      const group = groups[index];
      const specGroup = await getSequentialSpecGroup(index, shouldApply);
      if (!specGroup) break;

      const nameInput = specGroup.querySelector("input[name='specName'], .J-inp-specName");
      if (group.name && nameInput) {
        if (shouldApply && !applyValue(nameInput, group.name, `规格${index + 1}名称`)) continue;
        filled.push({ key: index === 0 ? "规格名称" : `规格${index + 1}名称`, value: group.name, target: `specName #${index + 1}`, score: 120 });
      }

      for (let valueIndex = 0; valueIndex < group.values.length; valueIndex += 1) {
        const valueInput = await getSequentialSpecValueInput(specGroup, valueIndex, shouldApply);
        if (!valueInput) break;
        const value = group.values[valueIndex];
        if (shouldApply && !applyValue(valueInput, value, `规格${index + 1}值${valueIndex + 1}`)) break;
        filled.push({ key: index === 0 ? `规格值${valueIndex + 1}` : `规格${index + 1}值${valueIndex + 1}`, value, target: `specValue group ${index + 1} #${valueIndex + 1}`, score: 120 });
      }
    }
  }

  function getSpecManagementEntries(entries) {
    const aliases = SECTION_ALIASES
      .find((section) => section.root === "specManagement")
      ?.names.map(normalize) || [normalize("规格管理")];
    const scoped = entries.filter((entry) => aliases.includes(normalize(entry.section)));
    if (scoped.length) return scoped;

    // Keep old, headerless input compatible. If the text uses section headers,
    // specification fields must be under the actual 规格管理 section.
    return entries.some((entry) => entry.section) ? [] : entries;
  }

  function parseSpecGroups(entries) {
    const exact = new Map(entries.map((entry) => [normalize(entry.key), entry.value]));
    const groups = [];

    const defaultName = exact.get(normalize("规格名称")) || exact.get(normalize("规格管理名称")) || exact.get(normalize("spec name"));
    const defaultValues = exact.get(normalize("规格值")) || exact.get(normalize("规格管理值")) || exact.get(normalize("spec values"));
    if (defaultName || defaultValues) {
      groups.push({
        name: defaultName || "Specification",
        values: splitValues(defaultValues || "")
      });
    }

    for (let index = 1; index <= 10; index += 1) {
      const name = exact.get(normalize(`规格${index}名称`)) || exact.get(normalize(`规格名称${index}`)) || exact.get(normalize(`spec${index}name`));
      const joinedValues = exact.get(normalize(`规格${index}值`)) || exact.get(normalize(`规格值${index}`)) || exact.get(normalize(`spec${index}values`));
      const values = joinedValues ? splitValues(joinedValues) : [];

      for (let valueIndex = 1; valueIndex <= 20; valueIndex += 1) {
        const single = exact.get(normalize(`规格${index}值${valueIndex}`)) || exact.get(normalize(`规格值${index}-${valueIndex}`));
        if (single) values[valueIndex - 1] = single;
      }

      if (name || values.length) {
        groups[index - 1] = {
          name: name || `Specification ${index}`,
          values: values.filter(Boolean)
        };
      }
    }

    return groups.filter((group) => group && (group.name || group.values.length));
  }

  async function getSequentialSpecGroup(index, shouldApply) {
    const root = findSectionRoot("specManagement");
    if (!root) return null;
    for (let attempts = 0; attempts < 12; attempts += 1) {
      const groups = getSpecGroups(root);
      if (groups[index]) return groups[index];

      if (!shouldApply) return null;

      const button = findAddSpecGroupButton(root);
      if (!button) return null;

      if (button.disabled) {
        await sleep(100);
        continue;
      }

      const previousCount = groups.length;
      button.click();
      await waitFor(() => getSpecGroups(root).length > previousCount, 1400);
    }
    return null;
  }

  async function getSequentialSpecValueInput(specGroup, index, shouldApply) {
    for (let attempts = 0; attempts < 20; attempts += 1) {
      const inputs = getSpecValueInputs(specGroup);
      if (inputs[index]) return inputs[index];

      if (!shouldApply) return null;

      const button = findAddSpecValueButton(specGroup);
      if (!button) return null;

      if (button.disabled) {
        await sleep(100);
        continue;
      }

      const previousCount = inputs.length;
      button.click();
      await waitFor(() => getSpecValueInputs(specGroup).length > previousCount, 1200);
    }
    return null;
  }

  function getSpecGroups(root) {
    return [...root.querySelectorAll(".spec-group")];
  }

  function getSpecValueInputs(specGroup) {
    return [...specGroup.querySelectorAll("input[name='specValue'], .J-inp-specValue")];
  }

  function findAddSpecGroupButton(root) {
    return root.querySelector(".J-btn-addSpecGroup") ||
      [...root.querySelectorAll("button, [role='button']")]
        .find((button) => /^(\+\s*)?添加规格$/i.test(cleanText(button.textContent || button.title || ""))) ||
      null;
  }

  function findAddSpecValueButton(specGroup) {
    return specGroup.querySelector(".J-btn-addSpecValue") ||
      [...specGroup.querySelectorAll("button, [role='button']")]
        .find((button) => /^(\+\s*)?添加(规格值)?$/i.test(cleanText(button.textContent || button.title || ""))) ||
      null;
  }

  function normalizePricingStrategy(value) {
    const text = normalize(value);
    if (!text) return null;
    if (text === "2" || /(单规格|single.?spec|single.?sku)/i.test(text)) return "2";
    if (text === "3" || /(混批|mixed.?batch|multi.?batch)/i.test(text)) return "3";
    return null;
  }

  async function fillPricingStrategy(root, rawValue, shouldApply, filled) {
    const strategy = normalizePricingStrategy(rawValue);
    if (!strategy) {
      recordFillIssue("最小起订量设置", "MOQ_STRATEGY_UNRECOGNIZED", "无法识别最小起订量策略；请明确选择“单规格最小起订量”或“混批最小起订量”。", {
        expected: "单规格最小起订量 / 混批最小起订量",
        actual: rawValue
      });
      return false;
    }

    const control = root?.querySelector("input[name='pricingStrategy'][value='" + strategy + "']");
    if (!control) {
      recordFillIssue("最小起订量设置", "MOQ_STRATEGY_CONTROL_MISSING", "MIC 页面中找不到对应的最小起订量策略选项。", {
        expected: strategy === "2" ? "单规格最小起订量" : "混批最小起订量"
      });
      return false;
    }

    if (shouldApply) {
      const choice = control.closest("label") || control;
      const available = await waitFor(() => !control.disabled && isVisible(choice), 1200);
      if (!available) {
        recordFillIssue("最小起订量设置", "MOQ_STRATEGY_NOT_ACTIVE", "最小起订量策略控件仍处于隐藏或不可用状态；插件没有擅自启用隐藏策略。请确认规格名称和规格值已成功填入。", {
          expected: strategy === "2" ? "单规格最小起订量" : "混批最小起订量"
        });
        return false;
      }

      if (!control.checked) {
        rememberChoiceGroupBaseline(control);
        control.closest("label")?.click();
        control.checked = true;
        control.dispatchEvent(new Event("input", { bubbles: true }));
        control.dispatchEvent(new Event("change", { bubbles: true }));
        syncRadioGroupAttribute(control);
      }
      if (!control.checked) {
        recordFillIssue("最小起订量设置", "MOQ_STRATEGY_SELECTION_FAILED", "MIC 页面未能选中指定的最小起订量策略。", {
          expected: strategy === "2" ? "单规格最小起订量" : "混批最小起订量"
        });
        return false;
      }
    }

    filled.push({
      key: "最小起订量设置",
      value: strategy === "2" ? "单规格最小起订量" : "混批最小起订量",
      target: "input[name='pricingStrategy'][value='" + strategy + "']",
      score: 120
    });
    return true;
  }

  async function fillFixedPrice(get, shouldApply, filled) {
    const binding = await activateFobPriceMode("0", shouldApply);
    const section = binding?.section;
    if (!section) return;

    const requestedStrategy = get("最小起订量设置", "MOQ策略", "MOQ Strategy", "Pricing Strategy", "Minimum Order Quantity Strategy");
    if (requestedStrategy) {
      const selected = await fillPricingStrategy(binding.root, requestedStrategy, shouldApply, filled);
      if (!selected) return;
    } else {
      const requestedMode = normalize(get("FOB价格模式", "FOB价格类型", "价格模式", "价格类型", "定价方式"));
      const explicitlySkuPricing = /(按规格|sku|spec)/i.test(requestedMode) && !/(一口价|fixed)/i.test(requestedMode);
      const currentModeLabel = binding.root?.querySelector
        ? getFobPriceModeLabel("0", binding.root)
        : "";
      const pageShowsSkuPricing = currentModeLabel === "按规格价格销售";
      if ((explicitlySkuPricing || pageShowsSkuPricing) && getCheckedPricingStrategy(binding.root) === null) {
        recordFillIssue("最小起订量设置", "MOQ_STRATEGY_REQUIRED", "选择“按规格价格销售”时，必须明确指定“单规格最小起订量”或“混批最小起订量”；插件不会自动猜测。", {
          expected: "单规格最小起订量 / 混批最小起订量"
        });
        return;
      }
    }

    const values = getSkuPriceDefaults(get);

    // Use the same FOB root as Context extraction. On MIC's live edit form,
    // SKU rows are not guaranteed to be descendants of the visual .J-sku-price
    // wrapper even though the wrapper itself exists.
    const skuRows = getSkuPriceRows(binding.root);
    if (skuRows.length) {
      fillSkuPriceRows(skuRows, values, shouldApply, filled);
      if (shouldApply) syncProdSkuHidden(binding.root, "0");
      return;
    }

    const fields = [
      { key: "规格最小起订量", value: values.minOrder, selector: "input[name='skuMinOrder_one'], input[name='skuMinOrder'], .J-sku-MOQ", label: "skuMinOrder" },
      { key: "规格商品编码", value: values.code, selector: "input[name='skuCode_one'], input[name='skuCode']", label: "skuCode" },
      { key: "规格库存", value: values.stock, selector: "input[name='skuStock_one'], input[name='skuStock']", label: "skuStock" },
      { key: "规格单价", value: values.price, selector: "input[name='skuPrice_one'], input[name='skuPrice']", label: "skuPrice" }
    ];

    for (const field of fields) {
      if (!hasNonEmptyValue(field.value)) continue;
      const control = binding.root?.querySelector?.(field.selector) || section.querySelector(field.selector);
      if (!control) {
        recordFillIssue(field.key, "FOB_FIELD_CONTROL_MISSING", "已提供 FOB 规格字段值，但在当前 MIC 价格区域中找不到对应输入控件。", {
          expected: String(field.value),
          target: field.selector
        });
        continue;
      }
      if (shouldApply) {
        enableFobControl(control);
        if (!applyValue(control, field.value, field.key)) continue;
      }
      filled.push({ key: field.key, value: String(field.value), target: field.selector, score: 110 });
    }

    if (shouldApply) syncProdSkuHidden(binding.root, "0");
  }

  function getSkuPriceDefaults(get) {
    return {
      minOrder: get("规格最小起订量", "SKU最小起订量", "最小起订量"),
      code: get("规格商品编码", "SKU商品编码", "商品编码"),
      stock: get("规格库存", "SKU库存", "库存", "Stock"),
      price: get("规格单价", "SKU单价", "单价", "Price")
    };
  }

  function getSkuPriceRows(section) {
    const rows = [...section.querySelectorAll(".sku-info-table-body tbody tr")].filter((row) =>
      row.querySelector("input[name='skuMinOrder'], input[name='skuCode'], input[name='skuStock'], input[name='skuPrice']")
    );
    if (rows.length) return rows;
    return [...section.querySelectorAll("tr.min-order-fixed")].filter((row) =>
      row.querySelector("input[name='skuMinOrder_one'], input[name='skuCode_one'], input[name='skuStock_one'], input[name='skuPrice_one']")
    );
  }

  function fillSkuPriceRows(rows, values, shouldApply, filled) {
    const fields = [
      { key: "规格最小起订量", value: values.minOrder, selector: "input[name='skuMinOrder'], input[name='skuMinOrder_one'], .J-sku-MOQ", label: "skuMinOrder" },
      { key: "规格商品编码", value: values.code, selector: "input[name='skuCode'], input[name='skuCode_one']", label: "skuCode" },
      { key: "规格库存", value: values.stock, selector: "input[name='skuStock'], input[name='skuStock_one']", label: "skuStock" },
      { key: "规格单价", value: values.price, selector: "input[name='skuPrice'], input[name='skuPrice_one']", label: "skuPrice" }
    ];

    for (const field of fields) {
      // Numeric 0 is a valid value (not an empty field), especially for stock.
      if (!hasNonEmptyValue(field.value)) continue;
      let count = 0;
      let missingCount = 0;
      for (const row of rows) {
        const control = row.querySelector(field.selector);
        if (!control) {
          missingCount += 1;
          continue;
        }
        if (shouldApply) {
          enableFobControl(control);
          if (!applyValue(control, field.value, field.key)) continue;
        }
        count += 1;
      }
      if (missingCount) {
        recordFillIssue(field.key, "FOB_FIELD_CONTROL_MISSING", "已提供 FOB 规格字段值，但部分规格行缺少对应输入控件。", {
          expected: String(field.value),
          missingRows: missingCount,
          totalRows: rows.length,
          target: field.label
        });
      }
      if (count) {
        filled.push({ key: field.key, value: String(field.value), target: `${field.label} x ${count}`, score: 120 });
      }
    }
  }

  // Guard only unambiguous name-equivalent native attributes.
  // Semantic overlap beyond these aliases remains an upstream AI review task.
  function canonicalMicAttributeName(value) {
    const compact = normalize(value).replace(/[\s_\-\/()]+/g, "");
    const aliases = {
      "pixelpitch": "像素间距", "像素间距": "像素间距",
      "iprating": "ip等级", "ip等级": "ip等级",
      "certification": "认证", "certifications": "认证", "认证": "认证",
      "pixeldensity": "像素密度", "像素密度": "像素密度",
      "brightness": "brightness", "亮度": "brightness",
      "specification": "规格", "规格": "规格",
      "trademark": "商标", "商标": "商标",
      "countryoforigin": "原产地", "原产地": "原产地"
    };
    return aliases[compact] || compact;
  }

  async function fillCustomProperties(entries, get, shouldApply, filled) {
    const reserved = new Set([
      "产品名称", "中心词", "关键词", "产品分组", "产品型号", "产品亮点1", "产品亮点2", "产品亮点3",
      "适用门店", "安装方式", "内容支持", "显示颜色", "分辨率", "屏幕尺寸", "显示技术", "运输包装",
      "规格名称", "规格管理名称", "规格值", "规格管理值", "规格最小起订量", "规格商品编码", "规格库存", "规格单价", "库存",
      "认证", "Certification", "功率", "Power", "发光颜色", "Emitting Color", "电压", "Voltage", "防护等级", "IP Rating",
      "规格", "商标", "原产地", "FOB价格模式", "FOB价格类型", "价格模式", "价格类型", "定价方式",
      "最小起订量设置", "MOQ策略", "MOQ Strategy", "Pricing Strategy", "Minimum Order Quantity Strategy",
      "FOB Price Mode", "FOB Pricing Mode", "Pricing Mode", "Price Type",
      "价格区间1起订量", "价格区间1单价", "价格区间1库存", "价格区间2起订量",
      "价格区间2单价", "价格区间2库存", "价格区间3起订量", "价格区间3单价", "价格区间3库存",
      "价格区间4起订量", "价格区间4单价", "价格区间4库存", "价格区间5起订量", "价格区间5单价", "价格区间5库存",
      "区间价最小起订量", "区间价最低价", "区间价最高价", "区间价库存",
      "计量单位", "单个包裹内产品数量", "单个包裹长", "单个包裹宽", "单个包裹高", "单个包裹毛重",
      "港口", "提供样品", "样品单价", "样品单位", "单次最多拿样数量", "样品描述", "支付方式",
      "产量", "海关编码", "产品详情", "FAQ问题1", "FAQ答案1", "FAQ问题2", "FAQ答案2", "FAQ问题3", "FAQ答案3",
      "发货期数量", "发货期时间", "运费模板", "Package Gross Weight"
    ].map(normalize));

    const customRoot = findSectionRoot("customProperties");
    if (!customRoot) return;
    const rows = [...customRoot.querySelectorAll(".J-selfprop")];
    const customMap = new Map();
    for (const row of rows) {
      const nameInput = row.querySelector("input[name='customPropName']");
      const valueInput = row.querySelector("input[name='customPropValue']");
      if (nameInput && valueInput) customMap.set(normalize(nameInput.value), valueInput);
    }

    const customNameInputs = [...customRoot.querySelectorAll("input[name='customPropName']")];
    for (const entry of customNameInputs) {
      const name = String(entry.value || "").trim();
      const normalizedName = normalize(name);
      if (!name || reserved.has(normalizedName) || !shouldUseCustomProperty(name)) continue;
      const value = get(name);
      const rowValue = entry.closest(".J-selfprop")?.querySelector("input[name='customPropValue']");
      if (!value || !rowValue) continue;
      if (shouldApply && !applyValue(rowValue, value, name)) continue;
      filled.push({ key: name, value, target: "customProp " + name, score: 120 });
    }

    const nativeNames = new Set(
      [...customRoot.querySelectorAll(".J-stand-prop")]
        .map((block) => cleanFieldLabel(block.querySelector(".form-label")?.textContent || "") || block.getAttribute("cz-name") || "")
        .filter(Boolean)
        .map(canonicalMicAttributeName)
    );
    ["运输包装", "规格", "商标", "原产地"].forEach((name) => nativeNames.add(canonicalMicAttributeName(name)));
    const existingNames = new Set(
      [...customMap.keys()].filter(Boolean).map(canonicalMicAttributeName)
    );
    const customEntries = getCustomPropertyEntries(entries);
    const usedCustomKeys = new Set(filled.map((item) => normalize(item.key)));
    const MAX_CUSTOM_PROPS = 15;
    const occupiedRows = rows.filter((row) => row.querySelector("input[name='customPropName']")?.value.trim()).length;
    let addedCount = 0;

    for (let index = 0; index < customEntries.length; index += 1) {
      const entry = customEntries[index];
      if (usedCustomKeys.has(normalize(entry.key))) continue;
      const semanticName = canonicalMicAttributeName(entry.key);
      if (nativeNames.has(semanticName) || existingNames.has(semanticName)) continue;
      if (occupiedRows + addedCount >= MAX_CUSTOM_PROPS) break;
      const row = await getSequentialCustomPropertyRow(shouldApply);
      if (!row) break;
      const nameInput = row.querySelector("input[name='customPropName']");
      const valueInput = row.querySelector("input[name='customPropValue']");
      if (shouldApply) {
        const nameApplied = applyValue(nameInput, entry.key, "自定义属性名");
        const valueApplied = applyValue(valueInput, entry.value, entry.key);
        if (!nameApplied || !valueApplied) continue;
      }
      filled.push({ key: entry.key, value: entry.value, target: "customProp " + entry.key, score: 120 });
      usedCustomKeys.add(normalize(entry.key));
      existingNames.add(semanticName);
      addedCount += 1;
    }

    for (const [normalizedName, control] of customMap.entries()) {
      if (reserved.has(normalizedName) || !shouldUseCustomProperty(normalizedName)) continue;
      if (usedCustomKeys.has(normalizedName)) continue;
      const value = get(normalizedName);
      if (!value) continue;
      if (shouldApply && !applyValue(control, value, normalizedName)) continue;
      filled.push({ key: normalizedName, value, target: "customProp", score: 110 });
    }
  }

  async function getSequentialCustomPropertyRow(shouldApply) {
    const root = findSectionRoot("customProperties");
    if (!root) return null;
    const queryRows = () => [...root.querySelectorAll(".J-selfprop")];

    for (let attempts = 0; attempts < 8; attempts += 1) {
      const rows = queryRows();
      const emptyRow = rows.find((row) => {
        const nameInput = row.querySelector("input[name='customPropName']");
        const valueInput = row.querySelector("input[name='customPropValue']");
        return nameInput && valueInput && !nameInput.value.trim() && !valueInput.value.trim();
      });
      if (emptyRow) return emptyRow;

      if (!shouldApply) return null;

      const incompleteRow = rows.find((row) => {
        const nameInput = row.querySelector("input[name='customPropName']");
        const valueInput = row.querySelector("input[name='customPropValue']");
        return nameInput && valueInput && (!nameInput.value.trim() || !valueInput.value.trim());
      });
      if (incompleteRow) return null;

      const button = root.querySelector(".J-prop-add");
      if (!button) return null;
      button.click();
      await sleep(160);
    }
    return null;
  }

  async function fillLadderPrices(get, shouldApply, filled) {
    const binding = await activateFobPriceMode("1", shouldApply);
    const section = binding?.section;
    if (!section) return;

    for (let index = 0; index < 5; index += 1) {
      const num = index + 1;
      const moq = get(`价格区间${num}起订量`, `阶梯价${num}起订量`, `MOQ${num}`);
      const price = get(`价格区间${num}单价`, `阶梯价${num}单价`, `Price${num}`);
      if (!moq && !price) continue;

      const rowControls = await getSequentialLadderControls(section, index, shouldApply);
      if (!rowControls) break;
      const { moqInput, priceInput } = rowControls;

      if (moq && moqInput) {
        if (shouldApply) applyValue(moqInput, moq, `价格区间${num}起订量`);
        filled.push({ key: `价格区间${num}起订量`, value: moq, target: `J-ladderMOQ #${index + 1}`, score: 120 });
      }
      if (price && priceInput) {
        if (shouldApply) applyValue(priceInput, price, `价格区间${num}单价`);
        filled.push({ key: `价格区间${num}单价`, value: price, target: `J-ladderprice #${index + 1}`, score: 120 });
      }
    }

    const stock = get(`价格区间1库存`, `价格区间2库存`, `价格区间3库存`, `价格区间4库存`, `价格区间5库存`, `阶梯价1库存`, `阶梯价2库存`, `库存`, `Stock`);
    if (stock) {
      const stockInput = section.querySelector("#prodStockNewOfLadder0, input.J-ladderstock");
      if (stockInput) {
        if (shouldApply) {
          enableFobControl(stockInput);
          applyValue(stockInput, stock, "库存");
          syncDirectSaleNum(binding.root, stock);
        }
        filled.push({ key: "库存", value: stock, target: "#prodStockNewOfLadder0", score: 120 });
      }
    }

    if (shouldApply) syncProdSkuHidden(binding.root, "1");
  }

  async function getSequentialLadderControls(section, index, shouldApply) {
    for (let attempts = 0; attempts < 8; attempts += 1) {
      const rows = [...section.querySelectorAll("tr.J-ladder-item")];
      const row = rows[index];
      if (row) {
        const moqInput = row.querySelector("input.J-ladderMOQ, input[name='prodMinimumOrderOfLadder']");
        const priceInput = row.querySelector("input.J-ladderprice, input[name='prodPriceNewOfLadder']");
        if (!moqInput || !priceInput) return null;
        if (shouldApply) {
          enableFobControl(moqInput);
          enableFobControl(priceInput);
        }
        return {
          moqInput,
          priceInput
        };
      }

      if (!shouldApply) return null;

      const previous = rows[index - 1];
      const previousMoq = previous?.querySelector("input.J-ladderMOQ, input[name='prodMinimumOrderOfLadder']");
      const previousPrice = previous?.querySelector("input.J-ladderprice, input[name='prodPriceNewOfLadder']");
      if ((previousMoq && !previousMoq.value.trim()) || (previousPrice && !previousPrice.value.trim())) return null;

      const button = section.querySelector(".J-add-ladder");
      if (!button) return null;
      button.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      button.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await sleep(180);
    }
    return null;
  }

  async function fillReferencePrices(get, shouldApply, filled) {
    const binding = await activateFobPriceMode("2", shouldApply);
    const section = binding?.section;
    if (!section) return;

    const fields = [
      ["区间价最小起订量", "input[name='prodMinimumOrderOfBase'], .J-reference-MOQ"],
      ["区间价最低价", "input[name='prodPriceNewStartOfBase'], .J-reference-price1"],
      ["区间价最高价", "input[name='prodPriceNewEndOfBase'], .J-reference-price2"],
      ["区间价库存", "input[name='prodStockNewOfBase'], #prodStockNewOfBase"]
    ];

    for (const [key, selector] of fields) {
      const value = get(key);
      const control = section.querySelector(selector);
      if (!value || !control) continue;
      if (shouldApply) {
        enableFobControl(control);
        applyValue(control, value, key);
        if (key === "区间价库存") syncDirectSaleNum(binding.root, value);
      }
      filled.push({ key, value, target: selector, score: 120 });
    }

    if (shouldApply) syncProdSkuHidden(binding.root, "2");
  }

  function getCurrentFobPriceMode() {
    const root = findSectionRoot("specSku") || document;
    const checked = root.querySelector("input[name='fobPriceType']:checked");
    const value = String(checked?.value ?? "").trim();
    return /^[0-3]$/.test(value) ? value : null;
  }

  function determineFobPriceMode(get, currentMode = null) {
    const explicitMode = normalizeFobPriceMode(get("FOB价格模式", "FOB价格类型", "价格模式", "价格类型", "定价方式"));
    if (explicitMode) return explicitMode;

    if (["区间价最低价", "区间价最高价", "区间价最小起订量", "区间价库存"].some(key => hasNonEmptyValue(get(key)))) return "2";
    if (["价格区间1起订量", "价格区间1单价", "阶梯价1起订量", "阶梯价1单价"].some(key => hasNonEmptyValue(get(key)))) return "1";
    if (["可洽谈最小起订量", "可洽谈库存"].some(key => hasNonEmptyValue(get(key)))) return "3";
    if (["规格最小起订量", "规格单价", "规格库存", "规格商品编码"].some(key => hasNonEmptyValue(get(key)))) return "0";
    return null;
  }

  function normalizeFobPriceMode(value) {
    const text = normalize(value);
    if (!text) return null;
    if (/(多规格|规格报价|sku|按规格|一口价|fixed|spec)/i.test(text)) return "0";
    if (/(阶梯|区间价格|ladder|tier)/i.test(text)) return "1";
    if (/(参考|范围|区间价|价格区间|reference|range)/i.test(text)) return "2";
    if (/(可洽谈|洽谈|negotiat|negotiab)/i.test(text)) return "3";
    return null;
  }

  function syncDirectSaleNum(root, value) {
    const input = root?.querySelector("input[type='hidden'][name='directSaleNum'], #directSaleNum");
    if (!input || !value) return;
    setNativeValue(input, value);
    dispatchEditableEvents(input);
  }

  function syncProdSkuHidden(root, mode) {
    const input = root?.querySelector("input[type='hidden'][name='prodSku']");
    if (!input?.value) return;

    let data;
    try {
      data = JSON.parse(input.value);
    } catch (_error) {
      return;
    }

    if (mode === "0") syncSkuModeHidden(root, data);
    if (mode === "1") syncLadderModeHidden(root, data);
    if (mode === "2") syncReferenceModeHidden(root, data);

    setNativeValue(input, JSON.stringify(data));
    dispatchEditableEvents(input);
  }

  function syncSkuModeHidden(root, data) {
    const selectedStrategy = getCheckedPricingStrategy(root);
    if (selectedStrategy !== null) data.pricingStrategy = selectedStrategy;

    // Context extraction locates SKU rows from the FOB section root. Keep hidden
    // prodSku synchronization on the same root instead of assuming rows live
    // inside the visual .J-sku-price wrapper.
    const rows = getSkuPriceRows(root);
    if (!Array.isArray(data.skus) || !rows.length) return;

    rows.forEach((row, index) => {
      const sku = data.skus[index];
      if (!sku) return;
      copyInputValueToObject(row, sku, "skuMinOrder", "input[name='skuMinOrder'], input[name='skuMinOrder_one']");
      copyInputValueToObject(row, sku, "skuCode", "input[name='skuCode'], input[name='skuCode_one']");
      copyInputValueToObject(row, sku, "skuStock", "input[name='skuStock'], input[name='skuStock_one']");
      copyInputValueToObject(row, sku, "skuPrice", "input[name='skuPrice'], input[name='skuPrice_one']");
    });
  }

  function syncLadderModeHidden(root, data) {
    normalizeNonSkuProdSkuData(root, data);
    data.pricingStrategy = 1;
    const section = root.querySelector(".J-ladder-price");
    if (!section) return;
    const rows = [...section.querySelectorAll("tr.J-ladder-item")];
    const ladderPrices = rows.map((row) => ({
      minOrder: valueOf(row.querySelector("input.J-ladderMOQ, input[name='prodMinimumOrderOfLadder']")),
      price: valueOf(row.querySelector("input.J-ladderprice, input[name='prodPriceNewOfLadder']"))
    })).filter((item) => item.minOrder || item.price);
    const stock = valueOf(section.querySelector("#prodStockNewOfLadder0, input.J-ladderstock"));
    if (ladderPrices.length) {
      data.ladderPrices = ladderPrices;
      data.ladders = ladderPrices;
    }
    if (stock) {
      data.stock = stock;
      data.directSaleNum = stock;
    }
  }

  function syncReferenceModeHidden(root, data) {
    normalizeNonSkuProdSkuData(root, data);
    data.pricingStrategy = 0;
    const section = root.querySelector(".J-reference-price");
    if (!section) return;
    const minOrder = valueOf(section.querySelector("input[name='prodMinimumOrderOfBase'], .J-reference-MOQ"));
    const priceStart = valueOf(section.querySelector("input[name='prodPriceNewStartOfBase'], .J-reference-price1"));
    const priceEnd = valueOf(section.querySelector("input[name='prodPriceNewEndOfBase'], .J-reference-price2"));
    const stock = valueOf(section.querySelector("input[name='prodStockNewOfBase'], #prodStockNewOfBase"));
    Object.assign(data, {
      prodMinimumOrderOfBase: minOrder || data.prodMinimumOrderOfBase,
      prodPriceNewStartOfBase: priceStart || data.prodPriceNewStartOfBase,
      prodPriceNewEndOfBase: priceEnd || data.prodPriceNewEndOfBase,
      prodStockNewOfBase: stock || data.prodStockNewOfBase,
      directSaleNum: stock || data.directSaleNum
    });
  }

  function normalizeNonSkuProdSkuData(root, data) {
    if (!Array.isArray(data.skus)) return;

    const versionSku = readFirstSkuVersion(root);
    const existing = data.skus[0] || {};
    const stock = valueOf(root.querySelector("#prodStockNewOfLadder0, input.J-ladderstock, input[name='prodStockNewOfBase'], #prodStockNewOfBase"));
    data.skus = [{
      specs: [],
      skuCode: null,
      skuMinOrder: null,
      skuPrice: null,
      skuStock: stock || existing.skuStock || 0,
      stockVersion: versionSku.stockVersion ?? existing.stockVersion,
      skuId: versionSku.skuId ?? existing.skuId
    }];
  }

  function readFirstSkuVersion(root) {
    const input = root?.querySelector("input[name='skuPageVersionData'], #skuPageVersionData") ||
      document.querySelector("input[name='skuPageVersionData'], #skuPageVersionData");
    if (!input?.value) return {};

    try {
      const data = JSON.parse(input.value);
      return Array.isArray(data) && data[0] ? data[0] : {};
    } catch (_error) {
      return {};
    }
  }

  function getCheckedPricingStrategy(root) {
    const checked = root.querySelector(".J-sku-price input[name='pricingStrategy']:checked");
    const value = checked?.value;
    if (value === "" || value == null) return null;
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : null;
  }

  function copyInputValueToObject(row, target, prop, selector) {
    const value = valueOf(row.querySelector(selector));
    if (value !== "") target[prop] = value;
  }

  function valueOf(control) {
    return control?.value?.trim?.() || "";
  }

  async function activateFobPriceMode(mode, shouldApply) {
    const root = findSectionRoot("specSku");
    if (!root) return null;

    const bindings = {
      "0": { section: ".J-sku-price", unitWrap: ".J-unit-wrap-negotiate", radio: "input[name='fobPriceType'][value='0']" },
      "1": { section: ".J-ladder-price", unitWrap: ".J-unit-wrap-ladder", radio: "input[name='fobPriceType'][value='1']" },
      "2": { section: ".J-reference-price", unitWrap: ".J-unit-wrap-reference", radio: "input[name='fobPriceType'][value='2']" },
      "3": { section: ".J-negotiate-price", unitWrap: ".J-unit-wrap-negotiate", radio: "input[name='fobPriceType'][value='3']" }
    };
    const binding = bindings[mode];
    if (!binding) return null;

    const radio = root.querySelector(binding.radio);
    const section = root.querySelector(binding.section);
    if (!section) return null;

    if (shouldApply && radio) {
      rememberChoiceGroupBaseline(radio);
      enableFobControl(radio);
      radio.closest("label")?.click();
      radio.checked = true;
      radio.dispatchEvent(new Event("input", { bubbles: true }));
      radio.dispatchEvent(new Event("change", { bubbles: true }));
      syncRadioGroupAttribute(radio);
    }

    if (shouldApply) {
      bindFobModeDom(root, section, binding.unitWrap);
      await waitFor(() => isDisplayed(section), 800);
      bindFobModeDom(root, section, binding.unitWrap);
    }

    return { root, section, radio };
  }

  function bindFobModeDom(root, activeSection, activeUnitWrapSelector) {
    for (const area of root.querySelectorAll(".J-fobPrice")) {
      const isTarget = area === activeSection;
      area.style.display = isTarget ? "block" : "none";
      if (isTarget) {
        area.classList.remove("J-ignore", "J-submit-ignore");
      } else {
        area.classList.add("J-ignore", "J-submit-ignore");
        for (const control of area.querySelectorAll("input, select, textarea")) {
          control.disabled = true;
          control.setAttribute("disabled", "disabled");
        }
      }
    }
    for (const wrap of document.querySelectorAll(".J-unit-wrap-negotiate, .J-unit-wrap-ladder, .J-unit-wrap-reference")) {
      wrap.style.display = wrap.matches(activeUnitWrapSelector) ? "" : "none";
      if (wrap.matches(activeUnitWrapSelector)) wrap.classList.remove("J-ignore", "J-submit-ignore");
    }
    for (const control of activeSection.querySelectorAll("input[disabled], select[disabled], textarea[disabled]")) {
      enableFobControl(control);
    }
  }

  function enableFobControl(control) {
    control.disabled = false;
    control.removeAttribute("disabled");
  }

  async function fillFobPrices(get, shouldApply, filled, mode = null) {
    mode = mode || determineFobPriceMode(get);
    if (!mode) return;

    if (mode === "0") {
      await fillFixedPrice(get, shouldApply, filled);
    } else if (mode === "1") {
      await fillLadderPrices(get, shouldApply, filled);
    } else if (mode === "2") {
      await fillReferencePrices(get, shouldApply, filled);
    } else if (mode === "3") {
      recordFillIssue("FOB价格模式", "FOB_NEGOTIATE_MODE_UNSUPPORTED", "MIC 页面提供“可洽谈”模式，但插件尚未实现该模式的隐藏价格数据同步；本次未切换模式，也未写入洽谈价格字段。", {
        expected: "可洽谈"
      });
      return;
    }

    const root = findSectionRoot("specSku");
    const modeControl = root?.querySelector("input[name='fobPriceType'][value='" + mode + "']") || null;
    if (!modeControl) {
      recordFillIssue("FOB价格模式", "FOB_MODE_CONTROL_MISSING", "FOB 价格模式对应的 MIC 单选控件不存在。", {
        expected: getFobPriceModeLabel(mode, root)
      });
      return;
    }
    const selected = modeControl.checked || getCurrentFobPriceMode() === mode;
    if (shouldApply && !selected) {
      recordFillIssue("FOB价格模式", "FOB_MODE_NOT_SELECTED", "FOB 价格模式未能在 MIC 页面选中。", {
        expected: getFobPriceModeLabel(mode),
        actual: getCurrentFobPriceMode()
      });
      return;
    }
    filled.push({
      key: "FOB价格模式",
      value: getFobPriceModeLabel(mode, root),
      target: "input[name='fobPriceType']",
      score: 120
    });
  }

  function fillUnit(get, shouldApply, filled) {
    const value = get("计量单位", "unit");
    if (!value) return;

    const root = findSectionRoot("unit");
    if (!root) return;
    const selects = [
      ...root.querySelectorAll([
        "select.J-ladder-unitselect",
        "select[name='prodMinimumOrderTypeOfLadder']",
        "select[name='prodMinimumOrderTypeOfBase']",
        "select[name='prodMinimumOrderTypeOfNegotiate']"
      ].join(","))
    ];
    const uniqueSelects = [...new Set(selects)].filter((select) => !select.disabled);
    if (!uniqueSelects.length) return;

    if (shouldApply) {
      for (const select of uniqueSelects) {
        if (!fillSelect(select, value, "计量单位")) return;
      }
    }

    filled.push({ key: "计量单位", value, target: "计量单位下拉框", score: 115 });
  }

  function shouldUseCustomProperty(key) {
    const reserved = new Set([
      "产品名称", "中心词", "关键词", "产品分组", "产品型号", "产品亮点1", "产品亮点2", "产品亮点3",
      "适用门店", "安装方式", "内容支持", "显示颜色", "分辨率", "屏幕尺寸", "显示技术", "运输包装",
      "规格名称", "规格管理名称", "规格值", "规格管理值", "规格最小起订量", "规格商品编码", "规格库存", "规格单价", "库存",
      "认证", "Certification", "功率", "Power", "发光颜色", "Emitting Color", "电压", "Voltage", "防护等级", "IP Rating",
      "规格", "商标", "原产地", "FOB价格模式", "FOB价格类型", "价格模式", "价格类型", "定价方式",
      "最小起订量设置", "MOQ策略", "MOQ Strategy", "Pricing Strategy", "Minimum Order Quantity Strategy",
      "FOB Price Mode", "FOB Pricing Mode", "Pricing Mode", "Price Type",
      "价格区间1起订量", "价格区间1单价", "价格区间1库存", "价格区间2起订量",
      "价格区间2单价", "价格区间2库存", "价格区间3起订量", "价格区间3单价", "价格区间3库存",
      "价格区间4起订量", "价格区间4单价", "价格区间4库存", "价格区间5起订量", "价格区间5单价", "价格区间5库存",
      "区间价最小起订量", "区间价最低价", "区间价最高价", "区间价库存",
      "计量单位", "单个包裹内产品数量", "单个包裹长", "单个包裹宽", "单个包裹高", "单个包裹毛重",
      "港口", "提供样品", "样品单价", "样品单位", "单次最多拿样数量", "样品描述", "支付方式",
      "产量", "海关编码", "产品详情", "发货期数量", "发货期时间", "运费模板", "Package Gross Weight"
    ].map(normalize));

    if (reserved.has(normalize(key))) return false;
    if (/^规格\d*(名称|值)|^规格(名称|值)\d|^spec\d*/i.test(key)) return false;
    if (/^faq(问题|答案)|^(问题|答案)\d+|^faqquestion|^faqanswer/i.test(key)) return false;
    if (/^关键词\d+$/i.test(key)) return false;
    if (/^产品亮点\d+$/i.test(key)) return false;
    if (/^价格区间\d+(起订量|单价|库存)$/i.test(key)) return false;
    if (/^阶梯价\d+(起订量|单价|库存)$/i.test(key)) return false;
    if (normalize(key) === normalize("库存")) return false;
    if (/^区间价/i.test(key)) return false;
    if (/^发货期/i.test(key)) return false;
    return true;
  }

  function findSectionRoot(name) {
    const selector = SECTION_ROOTS[name];
    if (!selector) return null;
    return document.querySelector(selector);
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function waitFor(predicate, timeout = 1000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if (predicate()) return true;
      await sleep(80);
    }
    return false;
  }

  function fillPaymentMethods(get, shouldApply, filled) {
    const value = get("支付方式", "payment method");
    if (!value) return;

    const values = splitValues(value);
    const root = findSectionRoot("otherInfo");
    const boxes = root ? [...root.querySelectorAll("input[name='prodPaymentType']")] : [];
    const unmatchedValues = values.filter((item) => !boxes.some((box) =>
      sameOptionExact(item, box.getAttribute("cz-html") || box.closest("label")?.textContent || "")
    ));
    if (unmatchedValues.length) {
      recordFillIssue("支付方式", "OPTION_NOT_FOUND", `MIC 页面不存在这些付款方式：${unmatchedValues.join(", ")}`, { expected: value });
      return;
    }
    if (shouldApply) boxes.forEach(rememberControlBaseline);
    for (const box of boxes) {
      const label = box.getAttribute("cz-html") || box.closest("label")?.textContent || "";
      const shouldCheck = values.some((item) => sameOptionExact(item, label));
      if (shouldApply && box.checked !== shouldCheck) box.click();
      if (shouldApply) syncCheckedAttribute(box, shouldCheck);
    }
    filled.push({ key: "支付方式", value, target: "input[name='prodPaymentType']", score: 120 });
  }

  function fillSampleMode(get, shouldApply, filled) {
    const value = get("提供样品");
    const implicitYes = ["样品单价", "样品单位", "单次最多拿样数量", "样品描述"].some((key) => Boolean(get(key)));
    if (!value && !implicitYes) return;
    const yes = value ? isYesValue(value) : true;
    const root = findSectionRoot("sample");
    const control = root?.querySelector(`input[name='provideMode'][value='${yes ? "1" : "0"}']`);
    if (control) {
      if (shouldApply) rememberChoiceGroupBaseline(control);
      if (shouldApply && !control.checked) control.click();
      if (shouldApply) syncRadioGroupAttribute(control);
      if (shouldApply && yes) enableSampleControls();
      filled.push({ key: "提供样品", value: value || "是", target: `input[name='provideMode'][value='${yes ? "1" : "0"}']`, score: 120 });
    }
  }

  function fillSampleFields(get, shouldApply, filled) {
    const root = findSectionRoot("sample");
    if (!root) return;
    const fields = [
      ["样品单价", "input[name='samplesPrice']"],
      ["样品单位", "select[name='samplesPricePacking']"],
      ["单次最多拿样数量", "input[name='maxSamplesCount']"],
      ["样品描述", "input[name='samplesDesc']"]
    ];

    if (shouldApply) enableSampleControls();

    for (const [key, selector] of fields) {
      const value = get(key);
      const control = root.querySelector(selector);
      if (!value || !control) continue;
      if (shouldApply && !applyValue(control, value, key)) continue;
      filled.push({ key, value, target: selector, score: 115 });
    }
  }

  function enableSampleControls() {
    const root = findSectionRoot("sample");
    if (!root) return;
    for (const row of root.querySelectorAll(".J-sample-price, .J-max-sample-count, .J-sample-desc")) {
      row.style.display = "";
      row.classList.remove("J-ignore");
    }
    for (const control of root.querySelectorAll("input[name='samplesPrice'], select[name='samplesPricePacking'], input[name='maxSamplesCount'], input[name='samplesDesc']")) {
      control.disabled = false;
    }
  }

  function isYesValue(value) {
    const normalizedValue = normalize(value);
    return ["是", "yes", "true", "1"].some((item) => normalizedValue.includes(normalize(item)));
  }

  function fillProductDetails(get, shouldApply, filled) {
    const value = get("产品详情", "product details", "description", "overview");
    if (!value) return;

    filled.push({ key: "产品详情", value, target: "跳过：需在产品详情编辑器页面手动编辑", score: 0 });
  }

  function htmlFromPlainText(value) {
    return String(value)
      .split(/\n{2,}/)
      .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, "<br>")}</p>`)
      .join("");
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fillFreightTemplate(get, shouldApply, filled) {
    const root = findSectionRoot("shipping");
    const select = root?.querySelector("select[name='logTemplateId']");
    if (!select) return;
    const requested = get("运费模板") || "官方物流运费模板（默认推荐）";
    const choices = [...select.options];
    const match = choices.find((option) => normalize(option.textContent) === normalize(requested)) ||
      (normalize(requested) === normalize("官方物流运费模板（默认推荐）")
        ? choices.find((option) =>
            normalize(option.textContent).includes("官方物流") &&
            normalize(option.textContent).includes("默认推荐"))
        : null);
    if (!match || !match.value) return;
    if (shouldApply) {
      triggerFieldFocus(select);
      select.value = match.value;
      dispatchEditableEvents(select);
      if (select.value !== match.value) return;
    }
    filled.push({ key: "运费模板", value: cleanText(match.textContent), target: "select[name='logTemplateId']", score: 120 });
  }

  async function fillDeliveryEfficiency(exactGet, shouldApply, filled) {
    const values = [];
    const num1 = exactGet("发货期数量", "发货期数量1", "stockingNum", "stockingNum1");
    const day1 = exactGet("发货期时间", "发货期时间1", "stockingDay", "stockingDay1");
    if (num1 || day1) values.push({ num: num1, day: day1 });

    for (let index = 2; index <= 3; index += 1) {
      const num = exactGet(`发货期数量${index}`, `stockingNum${index}`);
      const day = exactGet(`发货期时间${index}`, `stockingDay${index}`);
      if (num || day) values.push({ num, day });
    }

    for (let index = 0; index < values.length; index += 1) {
      const row = await getSequentialStockingRow(index, shouldApply);
      if (!row) break;
      const { numInput, dayInput } = row;
      const { num, day } = values[index];
      if (num && numInput) {
        if (shouldApply && !applyValue(numInput, num, `发货期数量${index + 1}`)) continue;
        filled.push({ key: `发货期数量${index + 1}`, value: num, target: `stockingNum #${index + 1}`, score: 120 });
      }
      if (day && dayInput) {
        if (shouldApply && !applyValue(dayInput, day, `发货期时间${index + 1}`)) continue;
        filled.push({ key: `发货期时间${index + 1}`, value: day, target: `stockingDay #${index + 1}`, score: 120 });
      }
    }
  }

  async function getSequentialStockingRow(index, shouldApply) {
    const root = findSectionRoot("sent");
    if (!root) return null;

    for (let attempts = 0; attempts < 8; attempts += 1) {
      const numInputs = [...root.querySelectorAll("input[name='stockingNum']")];
      const dayInputs = [...root.querySelectorAll("input[name='stockingDay']")];
      if (numInputs[index] && dayInputs[index]) {
        return { numInput: numInputs[index], dayInput: dayInputs[index] };
      }

      if (!shouldApply) return null;

      const previousNum = numInputs[index - 1];
      const previousDay = dayInputs[index - 1];
      if ((previousNum && !previousNum.value.trim()) || (previousDay && !previousDay.value.trim())) return null;

      const button = root.querySelector(".J-add-stock");
      if (!button) return null;
      button.click();
      await sleep(180);
    }
    return null;
  }

  function propertyBlockMatches(block, chinese, english) {
    const label = normalize(cleanFieldLabel(block.querySelector(".form-label")?.textContent || ""));
    const czName = normalize(block.getAttribute("cz-name") || "");
    return Boolean(
      (chinese && label === normalize(chinese)) ||
      (english && czName === normalize(english))
    );
  }

  function findPropertyBlock(chinese, english) {
    const root = findSectionRoot("customProperties");
    if (!root) return null;
    const blocks = [...root.querySelectorAll(".J-stand-prop")];
    const matches = blocks.filter((block) => propertyBlockMatches(block, chinese, english));
    return matches.length === 1 ? matches[0] : null;
  }

  async function fillCheckboxGroupOrOther(block, value, shouldApply = true, key = "") {
    const boxes = [...block.querySelectorAll("input[type='checkbox'][name='propertyValue'], input[type='checkbox']")];
    if (!boxes.length) return false;
    if (shouldApply) boxes.forEach(rememberControlBaseline);

    const otherBox = boxes.find(isOtherChoiceControl) || null;
    const findOtherInput = () =>
      block.querySelector("input.J-prop-other, input[name='industryPropOtherValue']") || null;
    const selected = new Set();
    const customValues = [];

    for (const token of splitValues(value)) {
      const explicitOther = token.match(/^other(?:s)?\s*[:：=]\s*(.+)$/i);
      if (explicitOther) {
        if (!otherBox) {
          recordFillIssue(key, "OTHER_OPTION_MISSING", "该复选属性没有 Other 选项，无法填写自定义值。", { expected: token });
          return false;
        }
        selected.add(otherBox);
        customValues.push(explicitOther[1].trim());
        continue;
      }

      const match = boxes.find((box) => sameOptionExact(token, choiceText(box)));
      if (match) {
        selected.add(match);
        if (isOtherChoiceControl(match)) {
          const existing = findOtherInput();
          if (existing?.value.trim()) customValues.push(existing.value.trim());
        }
        continue;
      }

      if (otherBox) {
        selected.add(otherBox);
        customValues.push(token);
      } else {
        recordFillIssue(key, "OPTION_NOT_FOUND", `复选属性没有匹配选项：${token}`, { expected: token });
        return false;
      }
    }

    if (shouldApply) {
      for (const box of boxes) {
        const shouldCheck = selected.has(box);
        if (box.checked !== shouldCheck) box.click();
        syncCheckedAttribute(box, shouldCheck);
      }
    }

    if (customValues.length) {
      if (!otherBox) return false;
      let otherInput = findOtherInput();
      if (shouldApply && !otherInput) {
        await waitFor(() => Boolean(findOtherInput()), 1200);
        otherInput = findOtherInput();
      }
      if (!otherInput) {
        recordFillIssue(key, "OTHER_INPUT_MISSING", "已选择 Other，但 MIC 没有生成对应的自定义输入框。", { expected: customValues.join(", ") });
        return false;
      }

      if (shouldApply) {
        otherInput.disabled = false;
        if (otherInput.style) otherInput.style.display = "";
        const customValue = [...new Set(customValues)].join(", ");
        if (!applyValue(otherInput, customValue, key)) return false;
      }

      const expectedCustom = [...new Set(customValues)].join(", ");
      if (shouldApply && normalizeVerificationText(otherInput.value) !== normalizeVerificationText(expectedCustom)) {
        recordFillIssue(key, "OTHER_INPUT_MISMATCH", "Other 自定义值回读不一致。", { expected: expectedCustom, actual: otherInput.value });
        return false;
      }
    } else if (selected.has(otherBox)) {
      const otherInput = findOtherInput();
      if (otherInput && !String(otherInput.value || "").trim()) {
        recordFillIssue(key, "OTHER_INPUT_EMPTY", "Other 已选中，但对应的自定义输入框为空。");
        return false;
      }
    }

    return true;
  }

  function normalizeVerificationText(value) {
    return String(value ?? "")
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase()
      .replace(/×/g, "x")
      .replace(/[–—]/g, "-");
  }

  async function fillSelectOrOther(select, value, block, shouldApply = true, key = "") {
    const rawValue = String(value ?? "").trim();
    const explicitOtherValue = rawValue.match(/^other(?:s)?\s*[:：=]\s*(.+)$/i);
    const normalizedValue = normalize(rawValue);
    const explicitOther = Boolean(explicitOtherValue) || normalizedValue === "other" || normalizedValue === "others";
    const customValue = explicitOtherValue
      ? explicitOtherValue[1].trim()
      : explicitOther ? "" : rawValue;

    const isOtherOption = (item) => {
      if (!item) return false;
      const labels = [item.textContent, item.getAttribute("cz-html") || ""].map(normalize);
      return item.value === "-1" || labels.some((label) =>
        label === "other" || label === "others" || label === "其他" || label.startsWith("other")
      );
    };
    const findOtherOption = () => [...select.options].find(isOtherOption);
    const findOtherInput = () =>
      block?.querySelector("input.J-prop-other, input[name='industryPropOtherValue']") || null;

    const selectOption = async (option) => {
      if (!option) return false;
      if (!shouldApply) return true;
      rememberControlBaseline(select);
      triggerFieldFocus(select);
      select.value = option.value;
      syncSelectAttribute(select);
      dispatchEditableEvents(select);
      return select.value === option.value;
    };

    const fillCompanion = async (requestedCustomValue) => {
      if (!shouldApply) {
        const existingInput = findOtherInput();
        return requestedCustomValue ? true : existingInput ? Boolean(String(existingInput.value || "").trim()) : true;
      }

      let otherInput = findOtherInput();
      if (!otherInput) {
        await waitFor(() => Boolean(findOtherInput()), requestedCustomValue ? 1200 : 1500);
        otherInput = findOtherInput();
      }
      if (!otherInput) {
        if (requestedCustomValue) recordFillIssue(key, "OTHER_INPUT_MISSING", "MIC 没有生成 Other 自定义输入框。", { expected: requestedCustomValue });
        return !requestedCustomValue;
      }

      otherInput.disabled = false;
      if (otherInput.style) otherInput.style.display = "";

      if (requestedCustomValue) {
        if (!applyValue(otherInput, requestedCustomValue, key)) return false;
        const matches = normalizeVerificationText(otherInput.value) === normalizeVerificationText(requestedCustomValue);
        if (!matches) recordFillIssue(key, "OTHER_INPUT_MISMATCH", "Other 自定义值回读不一致。", { expected: requestedCustomValue, actual: otherInput.value });
        return matches;
      }

      return Boolean(String(otherInput.value || "").trim());
    };

    const option = explicitOther
      ? findOtherOption()
      : [...select.options].find((item) => matchesSelectOptionLabel(rawValue, item, key));

    if (option) {
      if (!(await selectOption(option))) return false;
      if (!isOtherOption(option)) return true;
      return fillCompanion(customValue);
    }

    const otherOption = findOtherOption();
    if (!otherOption) {
      recordFillIssue(key, "OPTION_NOT_FOUND", `下拉框没有精确匹配选项或 Other：${rawValue}`, { expected: rawValue });
      return false;
    }
    if (!(await selectOption(otherOption))) return false;
    return fillCompanion(customValue);
  }

  function matchesSelectOptionLabel(value, option, fieldName = "") {
    if (!option) return false;
    return [
      option.textContent,
      option.getAttribute("cz-html") || ""
    ].some((label) => sameOptionExact(value, normalizeOptionLabelForField(label, fieldName)));
  }

  function sameOptionExact(value, label) {
    const a = normalize(value);
    const b = normalize(label);
    return Boolean(a && b && a === b);
  }

  function isFillableKnownControl(control) {
    return control && canFill(control) && !control.disabled;
  }

  function parseBulkText(text) {
    const trimmed = text.trim();
    if (!trimmed) return [];

    const jsonEntries = parseJsonEntries(trimmed);
    if (jsonEntries.length) return jsonEntries;

    const entries = [];
    let current = null;
    let currentSection = "";
    for (const rawLine of trimmed.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith("#")) {
        currentSection = cleanSectionName(line);
        current = null;
        continue;
      }

      const bullet = line.replace(/^[-*•]\s*/, "");
      const pair = bullet.match(/^([^:：=]{1,60})\s*[:：=]\s*(.*)$/);
      if (pair) {
        current = { key: pair[1].trim(), value: pair[2].trim(), section: currentSection };
        entries.push(current);
      } else if (current && looksLikeContinuation(current.key)) {
        current.value = `${current.value}\n${bullet}`.trim();
      }
    }

    return entries.filter((entry) => entry.key && entry.value);
  }

  function cleanSectionName(line) {
    return String(line || "")
      .replace(/^#+\s*/, "")
      .replace(/^[-–—]+\s*/, "")
      .replace(/[（(].*?[）)]/g, "")
      .trim();
  }

  function parseJsonEntries(text) {
    if (!/^[{[]/.test(text)) return [];
    try {
      const parsed = JSON.parse(text);
      const flat = [];
      flattenJson(parsed, "", flat);
      return flat;
    } catch {
      return [];
    }
  }

  function flattenJson(value, prefix, out) {
    if (Array.isArray(value)) {
      out.push({ key: prefix, value: value.join("; ") });
      return;
    }

    if (value && typeof value === "object") {
      for (const [key, child] of Object.entries(value)) {
        flattenJson(child, prefix ? `${prefix}.${key}` : key, out);
      }
      return;
    }

    out.push({ key: prefix, value: String(value ?? "") });
  }

  function expandEntries(entries) {
    const expanded = [];
    for (const entry of entries) {
      if (isMultiValueKey(entry.key)) {
        const values = splitValues(entry.value);
        if (entry.key.includes("关键词") || /keywords?/i.test(entry.key)) {
          values.forEach((value, index) => expanded.push({ ...entry, key: `${entry.key}${index + 1}`, value }));
        } else {
          expanded.push(entry);
        }
      } else {
        expanded.push(entry);
      }
    }
    return expanded;
  }

  function splitValues(value) {
    return String(value ?? "")
      .split(/\r?\n|[;；]/)
      .map((part) => part.replace(/^[-*•]\s*/, "").trim())
      .filter(Boolean);
  }

  function isMultiValueKey(key) {
    const normalized = normalize(key);
    return MULTI_VALUE_KEYS.some((item) => normalized.includes(normalize(item)));
  }

  function looksLikeContinuation(key) {
    return isMultiValueKey(key) || /详情|description|overview|答案|answer/i.test(key);
  }

  function getAliases(key) {
    const base = key.replace(/\d+$/, "").replace(/价格区间\d+/, "价格区间");
    const aliases = [key, base];

    for (const [canonical, values] of KEY_ALIASES.entries()) {
      const normalizedKey = normalize(base);
      if (normalize(canonical) === normalizedKey || values.some((value) => normalizedKey === normalize(value))) {
        aliases.push(canonical, ...values);
      }
    }

    if (/价格区间\d+起订量/.test(key)) aliases.push("最小起订量", "MOQ", "采购数量");
    if (/价格区间\d+单价/.test(key)) aliases.push("单价", "price", "US$");
    if (/价格区间\d+库存/.test(key)) aliases.push("库存", "stock");

    return [...new Set(aliases)];
  }

  function canFill(control) {
    const type = (control.getAttribute("type") || "").toLowerCase();
    return !["file", "button", "submit", "reset", "image"].includes(type);
  }

  function applyValue(control, value, key) {
    if (!control) return false;
    rememberChoiceGroupBaseline(control);
    const type = (control.getAttribute("type") || "").toLowerCase();
    if (type === "checkbox" || type === "radio") {
      fillChoice(control, value);
      return true;
    }

    if (control.tagName === "SELECT") {
      return fillSelect(control, value, key);
    }

    const fittedValue = fitControlValue(control, value, key);
    if (fittedValue === null) return false;

    if (control.isContentEditable) {
      triggerFieldFocus(control);
      control.textContent = fittedValue;
      dispatchEditableEvents(control);
      return String(control.textContent || "") === fittedValue;
    }

    if (isRichModuleTextarea(control)) {
      return fillByUserLikeTextInput(control, fittedValue);
    }

    triggerFieldFocus(control);
    setNativeValue(control, fittedValue);
    dispatchEditableEvents(control);
    return String(control.value ?? "") === fittedValue;
  }

  function fitControlValue(control, value, key = "") {
    const text = String(value ?? "");
    const maxLengthAttribute = control?.getAttribute?.("maxlength");
    const maxLength = maxLengthAttribute === null || maxLengthAttribute === undefined
      ? 0
      : Number(maxLengthAttribute);
    if (Number.isFinite(maxLength) && maxLength > 0 && text.length > maxLength) {
      recordFillIssue(
        key,
        "MAX_LENGTH_EXCEEDED",
        `字段最多允许 ${maxLength} 个字符，输入内容为 ${text.length} 个字符；已跳过该字段，未截断填入。`,
        { maxLength, actualLength: text.length, expected: text }
      );
      return null;
    }
    return text;
  }

  function isRichModuleTextarea(control) {
    return control.matches?.("#highlightRoot textarea, #faqRoot textarea");
  }

  function fillByUserLikeTextInput(control, value) {
    triggerFieldFocus(control);
    control.select?.();
    const inserted = document.execCommand?.("insertText", false, value);
    if (!inserted) setNativeValue(control, value);
    dispatchEditableEvents(control);
    return String(control.value ?? "") === String(value ?? "");
  }

  function applyModuleTextareaValue(control, value, key = "") {
    const fittedValue = fitControlValue(control, value, key);
    if (fittedValue === null) return false;
    triggerFieldFocus(control);
    setNativeValue(control, fittedValue);
    dispatchEditableEvents(control);
    return String(control.value ?? "") === fittedValue;
  }

  function setNativeValue(control, value) {
    rememberControlBaseline(control);
    const prototype = control instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
    if (setter) setter.call(control, value);
    else control.value = value;
    if (control instanceof HTMLTextAreaElement) {
      control.defaultValue = value;
      control.textContent = value;
    } else if (control instanceof HTMLInputElement) {
      control.defaultValue = value;
      control.setAttribute("value", value);
    }
  }

  function fillSelect(select, value, key = "") {
    rememberControlBaseline(select);
    const normalizedAliases = unitAliases(value).map(normalize);
    const option = [...select.options].find((item) => {
      const optionValues = [
        normalizeOptionLabelForField(item.textContent, key),
        item.value,
        item.getAttribute("cz-unit"),
        normalizeOptionLabelForField(item.getAttribute("cz-html") || "", key)
      ].map(normalize);
      return optionValues.some((optionValue) =>
        optionValue && (sameOptionExact(value, optionValue) || normalizedAliases.includes(optionValue))
      );
    });
    if (!option) {
      recordFillIssue(key, "OPTION_NOT_FOUND", `下拉框没有精确匹配选项：${String(value ?? "")}`, { expected: value });
      return false;
    }
    triggerFieldFocus(select);
    select.value = option.value;
    syncSelectAttribute(select);
    dispatchEditableEvents(select);
    return select.value === option.value;
  }

  function syncSelectAttribute(select) {
    for (const option of select.options) {
      if (option.value === select.value) {
        option.selected = true;
        option.setAttribute("selected", "selected");
      } else {
        option.selected = false;
        option.removeAttribute("selected");
      }
    }
  }

  function unitAliases(value) {
    const normalizedValue = normalize(value);
    const aliases = {
      meter: ["米", "m"],
      metre: ["米", "m"],
      meters: ["米", "m"],
      metres: ["米", "m"],
      piece: ["个", "pcs", "pc"],
      pieces: ["个", "pcs", "pc"],
      pcs: ["个", "piece", "pieces"],
      pc: ["个", "piece", "pieces"],
      kilogram: ["千克", "kg"],
      kilograms: ["千克", "kg"],
      kg: ["千克", "kilogram"],
      carton: ["箱"],
      box: ["箱"],
      boxes: ["箱"],
      set: ["套"],
      sets: ["套"],
      roll: ["卷"],
      rolls: ["卷"]
    };
    return aliases[normalizedValue] || [];
  }

  function fillChoice(control, value) {
    rememberChoiceGroupBaseline(control);
    triggerFieldFocus(control);
    const type = (control.getAttribute("type") || "").toLowerCase();
    const normalizedValue = normalize(value);
    const nearby = normalize(getNearbyText(control));
    const shouldCheck = ["是", "yes", "true", "1"].some((yes) => normalizedValue.includes(normalize(yes))) || nearby.includes(normalizedValue);
    if (control.checked !== shouldCheck) {
      control.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }
    control.checked = shouldCheck;
    if (type === "radio") syncRadioGroupAttribute(control);
    else syncCheckedAttribute(control, shouldCheck);
    dispatchEditableEvents(control);
  }

  function syncCheckedAttribute(control, checked = control.checked) {
    rememberControlBaseline(control);
    control.checked = checked;
    control.defaultChecked = checked;
    if (checked) control.setAttribute("checked", "checked");
    else control.removeAttribute("checked");
  }

  function syncRadioGroupAttribute(control) {
    rememberChoiceGroupBaseline(control);
    if ((control.getAttribute("type") || "").toLowerCase() !== "radio" || !control.name) {
      syncCheckedAttribute(control);
      return;
    }
    for (const item of document.querySelectorAll(`input[type='radio'][name="${CSS.escape(control.name)}"]`)) {
      syncCheckedAttribute(item, item === control);
    }
  }

  function dispatchEditableEvents(control) {
    dispatchFieldEvent(control, "beforeinput", window.InputEvent || Event, { inputType: "insertText", data: null });
    control.dispatchEvent(new Event("input", { bubbles: true }));
    control.dispatchEvent(new Event("change", { bubbles: true }));
    triggerFieldBlur(control);
  }

  function triggerFieldFocus(control) {
    if (!control || typeof control.dispatchEvent !== "function") return;
    dispatchMouseIntent(control);
    try {
      control.focus?.();
    } catch (_error) {
      // Some hidden controls cannot be focused; synthetic focus events still notify validators.
    }
    dispatchFieldEvent(control, "focus", window.FocusEvent || Event);
    dispatchFieldEvent(control, "focusin", window.FocusEvent || Event);
  }

  function triggerFieldBlur(control) {
    if (!control || typeof control.dispatchEvent !== "function") return;
    dispatchFieldEvent(control, "blur", window.FocusEvent || Event);
    dispatchFieldEvent(control, "focusout", window.FocusEvent || Event);
    try {
      control.blur?.();
    } catch (_error) {
      // Ignore unfocusable controls.
    }
  }

  function dispatchMouseIntent(control) {
    for (const type of ["mouseover", "mouseenter", "mousedown", "mouseup", "click"]) {
      control.dispatchEvent(new MouseEvent(type, { bubbles: type !== "mouseenter", cancelable: true, view: window }));
    }
  }

  function dispatchFieldEvent(control, type, EventConstructor = Event, extra = {}) {
    try {
      control.dispatchEvent(new EventConstructor(type, { bubbles: type === "focusin" || type === "focusout" || type === "beforeinput", cancelable: true, ...extra }));
    } catch (_error) {
      control.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
    }
  }

  function getNearbyText(control) {
    const parts = [];
    let node = control;
    for (let depth = 0; depth < 4 && node; depth += 1) {
      const previous = node.previousElementSibling;
      if (previous) parts.push(previous.textContent);
      const parent = node.parentElement;
      if (parent) {
        parts.push(parent.getAttribute("aria-label"));
        parts.push(parent.querySelector("label")?.textContent);
        parts.push(parent.textContent?.slice(0, 220));
      }
      node = parent;
    }
    return compact(parts).join(" ");
  }

  function isVisible(element) {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
  }

  function isDisplayed(element) {
    const style = getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden";
  }

  function normalize(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/\s+/g, "")
      .replace(/[：:：*＊()（）\[\]【】,，;；。.\-_/\\]/g, "");
  }

  function compact(values) {
    return values
      .map((value) => String(value || "").trim())
      .filter(Boolean);
  }
})();
