# MIC Product Assistant

这是一个本地 Chrome 插件，用来提取 Made-in-China 产品编辑页表单上下文，并把 AI 生成的产品资料文本自动填入 Made-in-China 产品上传/修改页面。

插件现在按页面板块填充，不再用全页面字段猜测。每个板块会先绑定自己的 DOM 区域，再只在这个区域里查找和填写输入框，避免 A 板块的信息误填到 B 板块。

## 安装

1. 打开 Chrome，进入 `chrome://extensions/`
2. 打开右上角“开发者模式”
3. 点击“加载已解压的扩展程序”
4. 选择这个文件夹：

   ``<插件解压目录>/mic-product-assistant``

## 使用

1. 打开 Made-in-China 产品上传或修改页面
2. 点击浏览器右上角插件图标
3. 粘贴 EAF MIC 产品优化与填充 Skill 生成的产品资料
4. 点击“填充当前页面”
5. 查看插件弹窗的回读校验报告；只有实际值与预期一致的字段才计为成功，异常字段修正后再填

也可以先复制好整段资料，然后点“读取剪贴板并填充”。

## 一键提取产品信息

在 MIC 产品上传或编辑页面点击“一键提取并复制”，插件会读取当前页面可回填的表单字段，把结构化 JSON 放入插件文本框并复制到剪贴板。该 JSON 可直接交给 AI，内容包括：

- 字段所在板块、字段名、当前值、必填状态、控件类型和平台可选值
- `bulkFillFieldName` 兼容字段名，表示 AI 生成回填文本时应该使用的字段名
- `domLocator` 轻量 DOM 定位信息，便于和页面字段绑定规则对照
- MIC 默认标准属性与固定属性
- 用户通过“添加自定义属性”手动新增的属性
- 当前定价模式及该模式下正在启用的价格字段

`select`、`radio`、`checkbox` 字段会包含 `options: [...]`。select/radio 只接受一个精确选项；checkbox 可多选。只有字段明确支持 Other 动态输入时，才允许用 `Other: 自定义值` 写入附加输入框。`产品展示` 和 `产品详情` 不参与一键提取。`运费信息` 中的 `运费模板` 会从当前页面提取为真实 select 字段及 options；默认选择“官方物流运费模板（默认推荐）”，选项不存在时不虚报成功。

当前产品编辑 Context 的 contractVersion 为 1.6，类别 Schema 的 contractVersion 为 1.3。提取结果包含 capabilities，并为输入字段提供 maxLength、nameMaxLength 和 otherInputMaxLength（页面实际提供时）。另有 lengthMetadata 汇总 text/textarea 控件的 maxlength 属性覆盖情况，并列出未提供该属性的字段；缺少 maxlength 只表示当前 DOM 未暴露该属性，不代表 MIC 平台没有其他长度限制。 Context 使用 `summary.nonEmptyFieldCount` 统计所有非空值（包括页面默认值和占位值），并通过 `summary.valueStateCounts` 与字段级 `valueState` 区分 `unchanged_from_initial`、`changed_since_initial`、`placeholder`、`not_rendered`、`not_comparable`。这些状态只描述 DOM 初始值与当前值的关系，不证明某个值是人工填写、已保存或已获批准；不能把非空计数当成真实产品资料数量。重复控件会提供 domScope 与 domIndex，供 AI 精确识别板块内的字段位置。平台选项优先使用未损坏的可见文本；若所有来源仍包含 Unicode 替换字符（U+FFFD），Context warnings 会标记 FIELD_TEXT_ENCODING_REPLACEMENT，不能把损坏文本用于严格选项匹配。capabilities 描述单选中心词、关键词/亮点/FAQ、自定义属性、规格组、Other 动态输入和填充后回读校验等实际能力。ceiling 只描述插件能处理多少输入，不代表 MIC 平台当前允许/推荐填写多少。EAF Skill 必须按当前 MIC 运营规则决定业务数量，并按真实控件类型和字段长度生成文本。

提取结果里的 `fieldName` 表示当前页面的具体表单槽位，`bulkFillFieldName` 表示生成回填文本时应使用的字段名。例如多个规格值槽位会提取为 `规格1值1`、`规格1值2`，但它们的 `bulkFillFieldName` 都是 `规格值`，AI 应生成 `规格值：A; B`。

如果 `规格管理` 模块存在但当前没有渲染任何规格输入框（MIC 空态通常只显示“添加规格”按钮），提取结果仍会保留该 section，并标记 `exists: true, empty: true`；同时输出 `规格1名称` 和 `规格1值1` 两个动态字段模板，映射到 `bulkFillFieldName: 规格名称` / `规格值`，并标记 `active: false`，表示它们需要先创建规格组才会在 DOM 中出现。Capabilities 会额外提供 `specGroupAddSupported`、`specGroupsRendered`、`specValueAddSupportedAfterGroupCreation`、插件输入上限、页面建议规格数和组合规格上限。MIC 页面建议填写一个规格，最多 300 种组合规格；AI 不得因当前输入框尚未渲染而认为该板块没有字段。

产品属性的来源由 DOM 结构判定：`.J-stand-prop` 是 MIC 标准属性，固定的运输包装/规格/商标/原产地是 MIC 固定属性，`.J-selfprop` 中的属性名和值是手动添加的自定义属性，不依赖字段名称猜测。

## 导出类别表单 Schema

当你想为某个 MIC 类别建立可复用模板时，打开该类别任意一个真实产品编辑页，点击“导出类别表单”。

插件会输出：

`schema: "mic-category-form-schema/v1"`

这个 Schema 用来告诉 AI：

- 当前类别实际有哪些可回填字段
- 每个字段属于哪个板块
- `bulkFillFieldName`
- 是否必填
- 控件类型
- MIC 当前可选项
- 当前插件/页面 capabilities

类别 Schema 会主动删除当前产品已经填写的值，也会排除这个产品手工新增的自定义属性，避免把某一个产品的 24V、IP 等级、价格或自定义属性污染成整个类别的固定规则。

因此两个导出入口用途不同：

- “提取当前产品” → `mic-product-edit-context/v1`，保留当前值，用于优化已有 Listing。
- “导出类别表单” → `mic-category-form-schema/v1`，只保留结构，用于同类别产品复用。

如果 MIC 后续修改了该类别表单，重新打开真实编辑页导出一次即可更新 Schema。

## 文本格式

每个板块使用 `# 板块名称`，每个字段使用 `字段名：内容`。

板块顺序必须按页面视觉顺序输出：

1. `# 基本信息`
2. `# 产品亮点`
3. `# 产品属性`
4. `# 规格管理`
5. `# FOB价格设置`
6. `# 计量单位`
7. `# 包裹尺寸`
8. `# 运费信息`
9. `# 发货效率信息`
10. `# 样品单交易设置`
11. `# 其他信息设置`
12. `# FAQ`

## 关键规则

- 产品属性不存在跨类别通用的固定字段集合；以当前编辑页 Context 或已保存的 Category Form Schema 为准。
- 标准属性的 `options` 必须按 MIC 当前页面提供的选项处理，不要从旧类别模板猜测。
- 当前编辑页 Context 的优先级高于已保存的 Category Form Schema，因为 MIC 可能调整类别字段。
- `中心词` 页面为单选；插件只接受与当前候选项精确匹配的单个词，不再使用产品标题短语部分匹配。
- 插件的 `keywordPluginInputCeiling` 只是技术输入上限，不代表 MIC 当前业务规则允许或推荐填写多少关键词。
- `FOB价格设置` 会根据实际输出字段选择一口价/阶梯价/区间价；不要混用多种价格模式字段。
- `规格管理` 与 FOB 定价模式相互独立。
- `运费信息` 的 `运费模板` 属于 canonical Bulk Fill 文本；只有当前页面实际支持的选项才可回填。`产品展示` 与 `产品详情` 仍不属于 canonical Bulk Fill。
- 未知价格、MOQ、包装、港口、认证、IP、交期等值必须留空，由 EAF `mic-product-optimization` 事实层决定，插件不负责猜测。

## 推荐入口

在 EAF 中使用共享技能 `operations/mic-product-optimization/SKILL.md` 完成产品事实、关键词、类别 Schema 和 Listing 决策；使用 `operations/mic-made-in-china-fill/SKILL.md` 将审核后的内容转换为插件填充文本并检查回读结果。插件本身不承担产品知识或 MIC 运营策略。

## 0.3.1｜FAQ 与标准属性回填保护

- FAQ 技术回填上限由 10 组增加到 12 组；实际可回填数量仍取决于编辑页存在的 FAQ 行与添加按钮。
- 当前编辑上下文中的 MIC 标准属性提供 `otherInputSupported` 和 `otherInputLocator`；select 与 checkbox-group 均可在页面提供动态输入时填写 Other 自定义值。
- 当目标值不在标准属性下拉选项内，且页面不存在自定义输入控件时，插件不再仅选择 `Other` 并把字段虚报为已完成。
- 更新后在 Chrome 扩展程序页面点击“重新加载”，重新提取 MIC 产品 JSON，以获取正确的 `faqPluginInputCeiling: 12` 和自定义输入能力信息。
- **注意**：插件只负责表单字段映射，不会验证产品型号、认证或价格。提交 MIC 页面前仍需检查实际保存结果。

## 0.3.2｜V2 运费模板支持

- 产品编辑上下文和类别表单 Schema 增加“运费信息 / 运费模板”字段、选项和实际已选值。
- `capabilities.shippingTemplateBulkFill` 标明页面是否存在可填的运费模板 select 控件。
- `capabilities.customAttributeAddSupported`、`customAttributeSlotsRendered`、`customAttributePluginInputCeiling` 为 V2 分批优化提供实际页面容量；新增属性会在 DOM 中与标准/固定属性做名称及常见中英同义项去重，不保证自动检测所有语义重复。
- 插件支持 `# 运费信息` 下的 `运费模板：官方物流运费模板（默认推荐）`，省略时仍采用官方默认选项。
- 如果默认选项不存在或写入失败，不再将其误报为已填充。
- 安装更新后必须在 Chrome 扩展程序页面重新加载，再重新提取页面 JSON；以前的 11 板块导出不包含运费模板。


## 0.3.4｜规格管理动态字段结构

- 空态规格管理不再只暴露两个无说明的空字段；明确标记它们是点击“添加规格”后才创建的动态字段。
- Context / Category Schema capabilities 新增规格组添加能力、当前规格组/规格值槽位数量、规格值动态添加能力、插件输入上限、页面建议规格数和组合规格上限。
- Category Schema 保留规格管理 section 的 `empty` 与动态字段 `active` 状态，避免模型误认为该板块不存在。
- 规格值动态创建循环支持与解析器一致的 20 个值输入上限。
- 更新后必须在 Chrome 扩展程序页面重新加载插件，再重新提取当前 MIC 产品 JSON；旧 JSON 不包含这些规格结构能力。

## 0.3.3｜显式 Other 合法选项回填

- 用户明确要求选择 **Other** 且当前 MIC select 实际包含该选项时，按合法选项直接选择，不再误判为空值/占位符。
- 当下拉没有 Other 时不可硬填；需要表示具体自定义技术数值时，仍要求真实的 Other 附加输入框，否则不报告成功。
- 导出能力新增 `explicitOtherOptionSupported: true`；旧版导出没有该标志，历史填充流程只能报告部分可回填。
- 用 `node tests/test-explicit-other.cjs`、`node tests/test-fill-validation.cjs`、`node tests/test-center-word-deferred.cjs` 和 `node tests/test-specification-context.cjs` 运行插件回归测试。


### v0.3.5 — 标题生成中心词的空态处理

- 原先 MIC 编辑页没有中心词候选时（常见于产品名称尚未填写），导出 JSON 会整个缺失 `中心词` 字段。现在产品名称输入框存在时，导出 `中心词` 动态字段；`active:false` 表示候选尚未生成，而非字段不需要填写。
- 用户或 Assistant 可依据标题提出一个中心词候选；Chrome 回填先输入产品名称，触发 MIC 动态候选更新，等待并尝试严格匹配。候选词由 MIC 页面决定，不得把推测词当成已经验证的可选值。
- 插件只有成功匹配并勾选真实中心词候选后才计入已填字段。等待超时或无匹配应显示为未匹配，不能假报回填成功。
- 更新插件后应刷新 MIC 编辑页并重新导出 Context。完整列表在中心词候选未验证时必须保留待验证状态。


## 0.3.6｜标准属性 Other 附加输入框

- 产品 Context 与 Category Form Schema 均保留标准属性的 `otherInputSupported` / `otherInputLocator`；当附加输入框会在选择 `Other` 后才生成时，也会根据真实 Other 选项暴露该能力。
- 当标准属性选中 `Other` 且 MIC 生成附加输入框时，插件会等待该输入框出现并填入真实自定义值；直接填写自定义值（如 `显示技术：E-Paper`）即可自动选择 `Other`。
- 也支持显式写法 `显示技术：Other: E-Paper`。
- 如果只提交 `Other`，但页面已生成的附加输入框仍为空，插件不会把该字段计为成功。
- 更新后重新加载 Chrome 扩展并刷新 MIC 产品编辑页，再重新提取 Context / Category Schema。

## 0.3.7｜控件语义、长度保护与填充后回读校验

- 表单 Context 与 Category Schema 增加字段 `maxLength`、自定义属性名称长度及 Other 附加输入长度元数据。
- `select` 与中心词改为精确选项匹配，不再使用部分字符串包含匹配；单选框不会因为输入包含某个选项，就错误地只选中该选项。
- `checkbox-group` 支持 `Other: 自定义值`，选择 Other 后等待 MIC 动态输入框并写入实际值；回读 Context 会保留 Other 及自定义值。
- 文本超过页面 `maxlength` 时拒绝写入并报告 `MAX_LENGTH_EXCEEDED`，不再静默截断。
- 填充结束后重新提取页面 Context，逐字段比对预期值与实际值。只有回读一致的字段计入成功。
- 插件弹窗显示验证通过、异常、未匹配和跳过字段；异常包含字段名及原因。
- 更新后在 Chrome 扩展程序页面点击“重新加载”，刷新 MIC 编辑页，再重新导出当前 Context / Category Schema。旧版导出没有长度元数据和回读验证能力。

## 0.3.8｜板块身份、同名字段隔离与定位增强

- Bulk Fill 字段匹配现在同时考虑板块；全局出现同名字段时不再采用最后写入或首个匹配，而是拒绝歧义匹配。
- 自定义属性只读取 `# 产品属性` 板块中的自定义属性行；FOB 价格模式及其同义名称列为 MIC 内置字段，禁止新增或回填到自定义属性。
- FOB 模式从 `# FOB价格设置` 独立读取，并在回读校验时按板块、`fieldOrigin` 和 `controlType` 定位到内置 radio 控件。
- 标准属性使用精确字段名匹配，避免名称包含关系导致选中相邻属性。
- Context 对自定义属性名与 MIC 内置字段重名的情况增加 warning；重复控件定位信息增加 `domScope` / `domIndex`，DOM 定位优先使用唯一 `id` / `data-id`。
- 新增同名字段隔离、跨板块未匹配报告、回读唯一定位及重复 DOM 定位回归测试。
- 产品分组作为受保护的既有选择项：标题/中心词处理后及全部填充后均回读核对；若分组改变，返回 `PRODUCT_GROUP_CHANGED`，并在标题/中心词阶段发现变化时停止后续填充。
- 标题失焦不再对任意表单项发送模拟点击，避免误触产品分组等选择器。
- 更新后请在 Chrome 扩展程序页面重新加载插件，再刷新 MIC 编辑页并重新提取 Context。


## 0.3.9｜修复表单板块注册表遗漏

- 恢复 MIC 表单板块与 DOM 选择器的 `SECTION_ROOTS` 注册表，修复 v0.3.8 执行时出现的 `SECTION_ROOTS is not defined`。
- 增加板块注册表回归测试，确保所有提取、填充和回读所需的页面根节点均已定义。
- 更新后请在 Chrome 扩展程序页面重新加载插件，并刷新 MIC 编辑页。


## 0.3.10｜Context 字段定位与文本质量

- 当前产品编辑 Context contractVersion 升级为 1.3；类别 Schema contractVersion 升级为 1.2。
- select、radio 与 checkbox 选项标签优先采用未包含 U+FFFD 的来源；如果 DOM 提供的所有文本来源均已损坏，会在 warnings 中输出 `FIELD_TEXT_ENCODING_REPLACEMENT`，避免 AI 将损坏文本当作可精确匹配选项。
- Context 新增 `lengthMetadata`，统计 text/textarea 的 `maxlength` 属性覆盖情况并列出未提供属性的字段。未提供 `maxlength` 不等于平台没有长度限制。
- 产品亮点、FAQ 与港口字段增加 `domScope` / `domIndex`；类别 Schema 同步保留字段定位元数据。
- 更新后在 Chrome 扩展程序页面重新加载插件，并刷新 MIC 产品编辑页后重新提取 Context。


## 0.3.11｜FOB 规格价格字段状态提取

- 产品 Context contractVersion 升级为 1.4。
- FOB 价格设置新增“最小起订量设置”单选组，提取“单规格最小起订量 / 混批最小起订量”的真实选项及当前选中值。
- FOB 价格输入字段新增 `active` 与 `disabled` 状态；隐藏或禁用的 MOQ、SKU 单价、库存等控件仍保留原始值，但不会被误认为当前有效商业数据。
- 库存字段的 `0` 仅是页面读数；当控件处于禁用/非激活状态时，不代表真实库存为零。
- 更新后重新加载 Chrome 扩展、刷新 MIC 产品编辑页并重新提取 Context。


## 0.3.12｜类别 Schema 保留控件禁用状态

- 类别 Schema contractVersion 升级为 1.3。
- 从产品编辑 Context 投影为类别 Schema 时，同步保留字段的 `disabled` 状态，避免隐藏/禁用控件的状态信息在转换过程中丢失。
- 类别 Schema 仍会删除当前产品字段的 `value`；它只描述类别表单结构及采集时的控件状态，不作为当前产品事实来源。
- 更新后重新加载 Chrome 扩展，并分别使用“提取当前产品”和“导出类别表单”验证两种 JSON。


## 0.3.14｜实时规格与 FOB/MOQ 适配

- Product Context contractVersion 升级至 1.6；控件初始状态使用独立快照基线，不再依赖可能被填充过程修改的 DOM 默认属性。
- 规格管理适配实际生成的 `.spec-group`、`specName`、`specValue`、隐藏 ID 及添加规格组/规格值按钮；Bulk Fill 可先创建规格组，再按需添加规格值。
- FOB `fobPriceType` 使用 MIC 明确的 value 0/1/2/3；value 0 根据页面当前可见标签区分“一口价销售”和“按规格价格销售”。
- `pricingStrategy` 的真实 value 为 2（单规格最小起订量）与 3（混批最小起订量）。只有 Bulk Fill 明确提供策略且控件已显示、可用时才选择；不自动猜测、不创建默认值。
- 明确要求按规格价格但缺少已选策略或明确策略时，报告 `MOQ_STRATEGY_REQUIRED`。
- 可洽谈模式已支持读取，但隐藏 `prodSku` 同步尚未经过真实回读验证，写入继续 FAIL-CLOSED。
- 新增正确实时 DOM 回归测试，覆盖规格组结构、FOB 枚举、MOQ 策略及 mode 0 动态标签。

## 0.3.18｜公共类目 Schema 保留 FOB 价格模式

- 修复 Category Form Schema 投影时错误排除 FOB价格模式的问题；该字段属于 MIC 内置 Bulk Fill 字段，不再列入非 Bulk Fill 排除名单。
- FOB价格模式导出真实选项、active/disabled、DOM scope 与 domIndex；公共 Schema 继续删除当前产品的 value/valueState，避免将某个产品的商业选择带入通用模板。
- 继续排除产品分组等页面专属状态；若 MIC 页面未找到真实 FOB 模式控件，不创建虚构字段。
- 新增 Category Schema 导出回归测试，覆盖字段保留、当前值剔除、控件状态及缺少控件时不生成虚构字段。
- 更新后重新加载 Chrome 扩展并刷新 MIC 页面，再重新导出 Electronic Price Tag 类目的 Category Form Schema。不要手工编辑旧 JSON 补字段。

## 0.3.19｜修复重复关键词行填充

- 修复 Bulk Fill 使用多条“关键词：内容”行时，解析阶段因 Map 同名键覆盖而只保留最后一条关键词的问题。
- 兼容重复关键词行、单行分号分隔关键词，以及“关键词1”/“关键词2”等编号字段，保留原始顺序并最多处理 20 条。
- 动态关键词输入框创建失败或写入失败时，明确报告对应槽位和失败原因，不再把部分填充误认为完整成功。
- 新增关键词回归测试，覆盖十条重复行、分号合并行、编号字段、动态输入框创建及槽位缺失失败状态。
- 更新后请重新加载 Chrome 扩展并刷新 MIC 产品编辑页；填充后以 Context 回读结果确认实际关键词数量及内容。
