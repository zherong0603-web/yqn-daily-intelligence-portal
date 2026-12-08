# 12 月 8 日黑五特辑事实一审

结论为 **RETURN**。两个报道数字和假设算式通过。口播和行动账要补齐广告回本的实际判据、订单贡献算法和买家下单截止时间，再对修订稿复核。

- 审核人：独立事实一审 `dec8_facts`
- 审核日期：2026-12-08
- 审核稿：`02-editor-cut-v1.md`
- SHA-256：`9129bb481871b35e5cf9d2f3c6c29e09f112d1dadbc9cb0b99592602cb2aa200`

## 需要改正

1. **RETURN｜第 12、27 至 29 行，补上单笔贡献的分母和取数入口。** 写明 `C＝样本订单扣广告前总贡献 ÷ 样本订单数`。按下单时间选取实际已收款订单，订单号去重，保留后来退款的订单。剔除未收款和测试订单。单件订单用订单详情的折后货款和买家支付运费。若使用未扣退款的收入，只扣已退货款和运费，税款及退税另列。若收入已扣退款，直接沿用净额。退回可再售货值只冲回一次。仓配和运费查仓库或承运商账单，收款费查支付对账单。使用 Shopify Payments 的，从「财务 → 付款」查交易明细的 `Order`、`Fee`、`Currency`。计算前把订单、账单和广告花费统一成同一币种。没有合格样本就把 C 标待核。将第 26 行的「常价、同折扣」改为「记录两段实际售价、折扣与免邮条件，选条件相近的时段」。[订单导出字段](https://help.shopify.com/en/manual/fulfillment/managing-orders/exporting-orders) [Shopify Payments 账单字段](https://help.shopify.com/en/manual/payments/shopify-payments/payouts/view-details)
2. **RETURN｜第 16、28 行，明确 Google 取数方式。** 官方简中菜单写「广告系列 → 细分 → 转化 → 发生转化所需的天数」。用报告结束日距今至少 30 天的历史数据查点击到购买的时长。若设定的转化窗口更长，历史截止日再往前推。这个 30 天是取历史样本的条件。近期数据的复查时间按账户实际转化时长和处理延迟判断，写下复查日。口播可说「先查顾客点广告后一般多久下单，等这批数据基本回齐再算」。用商品 `Item ID` 核对只投该款的广告系列，核唯一且已去重的购买动作。默认转化列按点击日归属，用它和同段广告花费做初筛。Shopify 下单对照按实际购买时间。若无法排除跨商品成交，只能写「该系列归因购买」，单品结果留待核。开通购物车数据的账户可核已购商品；商品 ID 在广告报告中可能只表示展示了哪款。[简中转化时长](https://support.google.com/google-ads/answer/6239119?hl=zh-Hans) [转化列时间](https://support.google.com/google-ads/answer/6270625) [购物广告报告](https://support.google.com/google-ads/answer/3455573) [广告商品与实购商品](https://support.google.com/google-ads/answer/16564103)
3. **RETURN｜第 18、29 至 30 行，落实维持、降预算和暂停的判据。** 现在「成熟样本明显超线」缺明确指标，听众容易直接拿平台的 S÷N 停投。新增订单记作 `I`。同 SKU、售价、履约条件和观察长度接近的对照只能用于粗估，不同的投放花费应同时记录。条件允许时用同期可比的留出组；平日对照只记估算。以 `I×C−S` 决定盈亏，成本贴线或对照不足时先设可承受花费上限，写清复查日，履约风险可以先触发限投。确认 `C≤0` 且 `S>0` 时，这款的新增订单不能覆盖这笔广告费，先处理售价或成本。口播可改为「估出来的新增订单够回本，货也发得出，就先维持。接近回本线，就小额再试。数据回齐，估出来还是差得多，就暂停这款广告。」[Google Ads 的新增转化与归因转化说明](https://support.google.com/google-ads/answer/14102450)
4. **RETURN｜第 18、24、30 行，补齐买家下单截止。** 最晚出库日只保护已经处理好的包裹。店铺承诺要在「最晚接单时间」撤下。行动账填发货仓邮编、目标邮编、服务、计划交寄日、当地最晚揽收时间和仓库处理时间。用承运商工具核交寄日到预计送达日，再往前倒推仓库处理时间和买家最晚下单时间，记录当地时区。承诺覆盖多个邮编时按承诺范围检查，典型邮编只代表已核查路线。库存和时效分别处理。买家所在地区确实缺货时，停掉该款对应广告并校验商品可用状态。仍有库存但赶不上节日时，撤掉对应圣诞送达承诺。[UPS 2026 节假日运营表](https://www.ups.com/us/en/support/shipping-support/shipping-services/holiday-shipping-schedule) [UPS 时效查询](https://wwwapps.ups.com/ctc/request?loc=locale) [Google 购物商品可用状态](https://support.google.com/google-ads/answer/3455573)

## 逐项复核

| 项目 | 核验与改法 | 结果 |
| --- | --- | --- |
| Adobe 第 34 行 | 12 月 1 日原件页首显示 10:00 AM，未见时区。正文的美国线上黑五单日为 131 亿美元，同比增加 11.1%，可补 11 月 27 日。Adobe 当篇同时有网一和五天总额，当前单日数字引用正确。[Adobe 原始公告](https://news.adobe.com/news/2026/12/us-cyber-monday-hits-record) | PASS |
| Shopify 第 35 行 | 12 月 1 日原件未见可见发布时刻或时区。黑五至网一为 11 月 27 日至 30 日，全球商户 181 亿美元，同比增加 24%（固定汇率为 25%）。删掉含糊的「包含 Shopify 披露口径中的交易范围」，写明「平台披露的全球商户线上和线下 GMV，已扣退款，含运费、处理费、关税和增值税。数字约计，未经审计，年度统计方法可能变化」。以官网披露的同比措辞为准。[Shopify 原始公告](https://www.shopify.com/news/bfcm-data-2026) | 数字 PASS，补口径 |
| Shopify 订单第 27 行 | 「订单 → 导出 → 按日期」成立，按日期导出的 CSV 通过邮件发送。字段核对为 `Name`、`Created at`、`Financial Status`、`Paid at`、`Lineitem SKU`、`Lineitem quantity`、`Lineitem price`、`Discount Amount`、`Lineitem discount`、`Shipping`、`Taxes`、`Refunded Amount`。`Lineitem discount` 的说明不含订单商品折扣，`Discount Code` 不含自动折扣。订单详情复核能防止漏扣或重复扣。[Shopify 订单导出](https://help.shopify.com/en/manual/fulfillment/managing-orders/exporting-orders) | 路径和字段 PASS，账法 RETURN |
| Shopify 库存第 30、36 行 | 「商品 → 库存」成立。先选实际发货地点，再看目标变体的 Available。该库存状态排除已占用、被留置和在途件。仓库仍需确认实物数量和当班处理能力。库存跟踪未开、地点无该款履约权限或可售值为横线时，记待核。[查看库存](https://help.shopify.com/en/manual/inventory-and-locations/adjusting-inventory/viewing-inventory) [库存状态](https://help.shopify.com/en/manual/inventory-and-locations/fundamentals/inventory-states) | PASS |
| Google Ads 第 16、28 至 30、37 行 | 官方购物报告和新旧点击转化口径已核。购买数只可初筛。转化时长菜单、历史样本窗口、购买动作与决策指标按上面第 2、3 项修改。[转化时长](https://support.google.com/google-ads/answer/6239119?hl=zh-Hans) [购物报告](https://support.google.com/google-ads/answer/3455573) | RETURN |
| UPS 第 18、24、30、38 行 | 11 月 2 日美国官网文章日期和指向 2026 日程的链接成立。日程明确最后交寄时间取决于服务、出发地、目的地及所需到达时间。文章可作节日提醒。实际接单截止按上面第 4 项核。[UPS 11 月 2 日原文](https://about.ups.com/us/en/our-stories/customer-first/beat-the-holiday-rush--shop-early--ship-early-with-ups.html) [UPS 2026 日程](https://www.ups.com/us/en/support/shipping-support/shipping-services/holiday-shipping-schedule) | 来源 PASS，行动账 RETURN |
| 假设算式第 14、29 行 | 独立复算通过。一单一件、每单广告前贡献 8 美元、广告费 96 美元时，96÷8＝12。12×8−96＝0，10×8−96＝−16 美元。回本只指这笔投放的增量贡献覆盖广告费。 | PASS |

## 复核结论

此结论只对应上方 SHA-256。两项报道和示例算式核实。修订后重新核对口播与行动账，用一笔带运费及部分含税退款的订单演算 C，用一轮购买回填演算 I 的边界，再用一条真实配送线路演算买家接单截止。实际卖家账户、订单和仓库线路待卖家填表核验。
