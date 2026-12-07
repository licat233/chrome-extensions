# MIC Product Assistant Field Bindings

这份表用于维护插件的“板块 -> DOM 区域 -> 字段”绑定规则。它是插件调试文档，不是跨类别通用表单模板。某字段是否属于目标 MIC 类别，应以当前编辑页 Context 或 `mic-category-form-schema/v1` 为准。插件应优先按板块填充，不使用全页面字段猜测。

## 板块顺序

| 顺序 | 文本板块 | 页面区域 |
| --- | --- | --- |
| 1 | `# 基本信息` | `data-anchor="prodName"` |
| 2 | `# 产品亮点` | `#highlightRoot` |
| 3 | `# 产品属性` | `data-anchor="prodAttrs"` |
| 4 | `# 规格管理` | `data-anchor="specsMng"` |
| 5 | `# FOB价格设置` | `data-anchor="skuFob"` |
| 6 | `# 计量单位` | `data-anchor="unit"` |
| 7 | `# 包裹尺寸` | `data-anchor="package"` |
| 8 | `# 运费信息` | `data-anchor="shipping"` / `select[name="logTemplateId"]` |
| 9 | `# 发货效率信息` | `data-anchor="sent"` |
| 10 | `# 样品单交易设置` | `data-anchor="sample"` |
| 11 | `# 其他信息设置` | `data-anchor="other"` / `data-anchor="otherInfo"` |
| 12 | `# FAQ` | `#faqRoot` |

`产品展示` 和 `产品详情` 不参与一键提取。运费信息通过当前页面真实的 `select[name="logTemplateId"]` 提取，并由 `capabilities.shippingTemplateBulkFill` 标明是否支持回填。

## 明确绑定字段

| 文本字段 | 页面板块 | 页面控件 |
| --- | --- | --- |
| `产品名称` | 基本信息 | `textarea[name="prodName"]` |
| `中心词` | 基本信息 | `input[name="prodCenterWord"]`；产品名称更新后异步生成候选，空态仍导出 `active:false` 动态字段 |
| `产品型号` | 基本信息 | `input[name="prodModel"]` |
| `关键词` | 基本信息 | 可重复关键词输入；插件技术输入 ceiling 为 20，但 MIC 业务允许/推荐数量由上游当前平台规则决定 |
| `产品亮点1..N` | 产品亮点 | 亮点输入框，按序添加 |
| `认证` | 产品属性 | 标准属性 |
| `功率` | 产品属性 | 标准属性 |
| `发光颜色` | 产品属性 | 标准属性 |
| `电压` | 产品属性 | 标准属性 |
| `防护等级` | 产品属性 | 标准属性 |
| `运输包装` | 产品属性 | `input[name="prodPacking"]` |
| `规格` | 产品属性 | `input[name="prodStandard"]` |
| `商标` | 产品属性 | `input[name="prodTrademark"]` |
| `原产地` | 产品属性 | `input[name="prodOrigin"]` |
| 自定义属性 | 产品属性 | 自定义属性行，按键值对添加 |
| `规格名称` / `规格值` | 规格管理 | 动态规格组；空态先点击 `.J-btn-addSpecGroup` 创建 |
| `规格2名称` / `规格2值` | 规格管理 | 第二规格组 |
| `运费模板` | 运费信息 | `select[name="logTemplateId"]` |
| `FOB价格模式` | FOB价格设置 | `input[name='fobPriceType']` radio-group；不得映射为自定义属性 |
| `最小起订量设置` | FOB价格设置 | `input[name="pricingStrategy"]` radio-group；选项为“单规格最小起订量”或“混批最小起订量” |
| `规格最小起订量` / `规格商品编码` / `规格库存` / `规格单价` | FOB价格设置 | 按规格价格销售/一口价销售；有规格组合时批量填入每一行 SKU |
| `价格区间N起订量` / `价格区间N单价` / `库存` | FOB价格设置 | 按采购数量-阶梯价销售 |
| `区间价最小起订量` / `区间价最低价` / `区间价最高价` / `区间价库存` | FOB价格设置 | 区间价销售 |
| `计量单位` | 计量单位 | 单位选择框 |
| `单个包裹内产品数量` | 包裹尺寸 | `input[name="packProdNum"]` |
| `单个包裹长` | 包裹尺寸 | `input[name="packDepth"]` |
| `单个包裹宽` | 包裹尺寸 | `input[name="packWidth"]` |
| `单个包裹高` | 包裹尺寸 | `input[name="packHeight"]` |
| `单个包裹毛重` | 包裹尺寸 | `input[name="grossWeight"]` |
| `港口` | 发货效率信息 | `input.J-port` |
| `发货期数量` / `发货期时间` | 发货效率信息 | 第一行发货期 |
| `发货期数量2..N` / `发货期时间2..N` | 发货效率信息 | 指定编号发货期 |
| `提供样品` | 样品单交易设置 | 样品开关 |
| `样品单价` | 样品单交易设置 | `samplesPrice` |
| `样品单位` | 样品单交易设置 | `samplesPricePacking` |
| `单次最多拿样数量` | 样品单交易设置 | `maxSamplesCount` |
| `样品描述` | 样品单交易设置 | `samplesDesc` |
| `支付方式` | 其他信息设置 | 支付方式复选项 |
| `产量` | 其他信息设置 | `input[name="prodProductivity"]` |
| `海关编码` | 其他信息设置 | `input[name="hsCode"]` |
| `FAQ问题N` / `FAQ答案N` | FAQ | FAQ 行，按序添加 |

标准属性的下拉选项若包含 `Other`，并且 Context / Category Schema 标记 `otherInputSupported: true`，则该选项对应一个附加输入框。Bulk Fill 应填写真实自定义值（例如 `显示技术：E-Paper`），插件会自动选择 `Other` 并填写附加输入框；不要只输出 `Other`。如果没有可靠的自定义值，应留空，不得将空白附加输入框报告为完成。

中心词空态时：`centerWordMode: single` 且产品名称输入框存在，但 `centerWordCandidateCount: 0`，并不等于该字段不存在。v0.3.5 将 `中心词` 作为动态字段导出；AI 可以提出从标题中提炼的候选，但最终必须匹配 MIC 更新标题后实际生成的选项。填充时先完成产品名称，再主动触发产品名称表单的 blur 事件；随后每 500ms 使用递归 `setTimeout` 检查 MIC 是否生成了新候选，只有精确匹配的真实 Checkbox 出现后才选择，并立即清除轮询与超时定时器。最长等待 6 秒，超时或没有精确候选时报告失败，不得伪报已填。

规格管理空态时，MIC 页面可能只渲染“添加规格”按钮，不会预先渲染 `spec-group` 输入框。提取器仍需输出 `规格1名称` / `规格1值1` 动态字段模板，并在 capabilities 暴露 `specGroupAddSupported`、`specGroupsRendered`、`specValueAddSupportedAfterGroupCreation` 等信息。插件回填器负责先创建规格组，再填写名称和值；不能把空态误判为没有规格字段。


## 自定义属性保留字段

这些字段不要作为自定义属性填写：

`认证`、`功率`、`发光颜色`、`电压`、`防护等级`、`IP Rating`、`运输包装`、`规格`、`商标`、`原产地`、`产品名称`、`产品型号`、`关键词`、`规格名称`、`规格值`、`FOB价格模式`、`FOB价格类型`、`价格模式`、`价格类型`、`定价方式`、`包裹尺寸` 相关字段、`样品单交易设置` 相关字段、`FAQ`、`产品详情`。

## 同名字段与重复 DOM 定位

- Bulk Fill 的字段身份是“板块 + 字段名”；读取产品 Context 时，还必须结合 `fieldOrigin` 与 `controlType`。
- `FOB价格模式` 只属于 `# FOB价格设置` 的 MIC 内置 radio 字段。无论它出现在自定义属性输入行还是 Bulk Fill 的其他板块，都不得把它新增或写入自定义属性。
- 自定义属性只接受 `# 产品属性` 板块中通过 `.J-selfprop` 行定义的普通自定义字段；不能把其他板块的未知字段兜底转成自定义属性。
- 同名字段若无法通过板块、来源和控件类型唯一确定，必须停止映射并报告未匹配/异常，禁止选择首个结果。
- 标准属性名称采用精确匹配，不使用 `includes()` 的部分匹配。
- DOM 定位优先使用唯一 `id`，其次使用 `data-id`，再使用 `name`；重复控件还应携带 `domScope` 和 `domIndex`，自定义属性名和值必须在同一 `.J-selfprop` 行内配对。
- 回读校验必须在目标板块内查找，并核对 `fieldOrigin` / `controlType`；存在多个候选时不计为通过。
- `产品分组` 是基本信息中的页面级 selector，不属于 Bulk Fill 字段；仅提取用于保留与审计，不输出到填充文本。填充前记录现有分组标签/ID，填充后回读核对；变化时返回 `PRODUCT_GROUP_CHANGED`。不得通过点击任意表单项触发标题失焦，也不得猜测并自动重选分组。

## 维护原则

- 新增字段时，先确认它属于哪个页面板块，再在该板块根节点内绑定控件。
- 不要重新加入全页面字段匹配。
- 如果页面出现同名字段，优先通过 `data-anchor`、模块根节点、模式区域来缩小范围。
- 如果字段属于标准属性，不要同时输出同义自定义属性。
- FOB 价格区有一口价/按规格价格（共用 `.J-sku-price`）、阶梯价（`.J-ladder-price`）、区间价（`.J-reference-price`）和可洽谈（`.J-negotiate-price`）四种模式。填价格前必须先激活对应模式，并同步隐藏的 `prodSku` 数据。


### Context 值状态与非空值统计（v0.3.13）

- 产品编辑 Context contractVersion 升级为 1.5。
- `summary.nonEmptyFieldCount` 只统计当前值非空的字段；平台默认值、占位值、服务器载入的已有产品值均可能计入，不代表真实产品资料已填写数量。
- `summary.valueStateCounts` 统计各字段的 DOM 初始状态：
  - `unchanged_from_initial`：当前值与初始 DOM 值一致；可能是页面默认值，也可能是服务器载入的已有产品值。
  - `changed_since_initial`：当前值与初始 DOM 值不同；不证明是人工填写或已获批准。
  - `placeholder`：页面占位值，例如“请选择”。
  - `not_rendered`：动态字段尚未渲染。
  - `not_comparable`：无法从 DOM 比较。
- 以上状态不能代替产品资料来源核验。特别是新建 Listing 的库存默认值 `0`，不能仅凭非空或 active 就当成实际库存；MOQ 和 FOB 单价没有可靠来源时仍须留空。

### FOB 规格价格控件状态（v0.3.11）

- 产品 Context 会单独导出“最小起订量设置” radio-group 的 options、当前 value、active、disabled 和 DOM 定位信息。
- `active` 表示控件当前可见且未禁用；`disabled` 反映浏览器原生控件禁用状态。
- MOQ、SKU 单价、库存等输入框保留页面原始 value，并额外导出 active/disabled；特别是禁用输入框中的库存 `0` 不得解释为已确认的实际库存。


### 类别 Schema 控件状态（v0.3.12）

- `mic-category-form-schema/v1` 不包含当前产品字段的 `value`，只保存可复用的表单结构。
- 字段 `active` 与 `disabled` 均应从当前产品 Context 原样保留；`active` 表示采集时可见且未禁用，`disabled` 表示浏览器原生控件禁用状态。
- 类别 Schema 的控件状态是采集时的页面状态快照，不应代替当前产品编辑页最新 Context；填充前仍须以当前页面 Context 为准。


## v0.3.14｜实时规格与 FOB/MOQ

- `fobPriceType` 的真实 radio value：0（一口价/按规格价格区域）、1（阶梯价）、2（区间价）、3（可洽谈）。
- value 0 是同一个 radio，页面通过可见标签显示“一口价销售”或“按规格价格销售”；后端通过 `prodSku.pricingStrategy` 判断一口价/规格定价方式。
- `pricingStrategy`：2=单规格最小起订量，3=混批最小起订量。只有 Bulk Fill 明确提供策略时才选择；控件在规格填入后仍不可见/不可用则报告异常，不得强行启用。
- 不得因规格值数量或产品资料推断单规格/混批；不得默认写入 2。
- 可洽谈模式的字段已可读取，但隐藏 `prodSku` 同步未完成真实回读验证，当前插件继续拒绝该模式写入。
- 规格管理真实动态结构为 `.spec-group`，名称 `input[name="specName"]`，值 `input[name="specValue"]`，添加组和值分别使用 `.J-btn-addSpecGroup` 与 `.J-btn-addSpecValue`。
