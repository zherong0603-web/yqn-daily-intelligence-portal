# 12 月 8 日黑五特辑事实一审复核

结论为 **PASS**。V3 已改清广告回本的基线和花费口径，并按买家最晚下单时间撤节前到货文案。两组报道数字、后台路径和示例算式已复核。

- 审核人：独立事实一审 `dec8_facts`
- 审核日期：2026-12-08
- 审核稿：`02-editor-cut-v3.md`
- SHA-256：`134dab4f045e88302bb131133779a0886e92d80724838b2a6dab568174d43150`

## 修订点复核

- **广告对照 PASS。** 口播和行动账都用该款待测广告关闭的可比日作基线，用整段花费算回本。基线已投时，行动账另用新增花费与额外订单核增投效果。日均基线按测试天数换算，历史差额保留为估算。例：基线 8 单花 76 美元，测试 12 单花 96 美元，每单贡献 8 美元。预算变动贡献为 `(12−8)×8−(96−76)＝12` 美元。[Google Ads 新增转化与对照组](https://support.google.com/google-ads/answer/12003020)
- **履约截止 PASS。** 行动账填目标邮编、承运服务、预计到达、最晚揽收及仓内耗时，倒推买家最晚下单并换算到店铺时区。口播与行动窗口均要求到点撤相应承诺。模拟检查：洛杉矶仓当地 12 月 23 日 15:00 最晚揽收，假设仓内处理并交接需一个工作日，店铺采用纽约时间，则买家最晚下单为 12 月 22 日 18:00。此例仅验证时间换算。各邮编时效仍由卖家核对实际路线。[UPS 11 月 2 日文章](https://about.ups.com/us/en/our-stories/customer-first/beat-the-holiday-rush--shop-early--ship-early-with-ups.html) [UPS 节日时效规则](https://www.ups.com/us/en/support/shipping-support/shipping-services/holiday-shipping-schedule)
- **订单账和库存 PASS。** Shopify「订单 → 导出」支持按日期导出。订单号去重后以同批已付订单为分母，后来退款的订单仍保留。税和退税另列，支付费查支付机构对账单，仓配和尾程查实单账。原币种、汇率和日期留痕，统一成美元。模拟一笔 100 美元货款、10 美元买家运费、22 美元退款含 2 美元退税，扣到仓 45、仓配 5、尾程 8、支付费 3、剩余预计退货损耗 2 美元，广告前贡献为 27 美元。库存按实际发货地点查 Available，与仓库核对可发数量。[订单导出](https://help.shopify.com/en/manual/fulfillment/managing-orders/exporting-orders) [付款对账](https://help.shopify.com/en/manual/payments/shopify-payments/payouts/view-details) [库存查看](https://help.shopify.com/en/manual/inventory-and-locations/adjusting-inventory/viewing-inventory) [库存状态](https://help.shopify.com/en/manual/inventory-and-locations/fundamentals/inventory-states)
- **Google Ads 路径 PASS。** 官方简中菜单为「细分 → 转化 → 发生转化所需的天数」。取至少 30 天前结束的历史报告查转化时长。账户归因窗口更长时，历史截止日往前推。常用标准转化列按广告点击日期回填，Shopify 按下单日期登记。S÷N 用于初筛，已明确混合目标和跨商品购买须先核口径。[Google Ads 转化时长](https://support.google.com/google-ads/answer/6239119?hl=zh-Hans) [Google Ads 转化报告日期](https://support.google.com/google-ads/answer/6270625) [购物广告商品维度](https://support.google.com/google-ads/answer/3455573)

## 原始数字与算式

| 项目 | 证据 |
| --- | --- |
| Adobe | 12 月 1 日发布。11 月 27 日美国线上黑五单日支出约 131 亿美元，同比增加 11.1%。页首显示 10:00 AM，未见时区。[Adobe 原始公告](https://news.adobe.com/news/2026/12/us-cyber-monday-hits-record) |
| Shopify | 12 月 1 日发布。11 月 27 日至 30 日，全球 Shopify 商户线上与线下 GMV 约 181 亿美元，同比增加 24%。已扣退款，含运费、处理费、关税和增值税。数字未经审计，年度口径可能变化。未见发布时区。[Shopify 原始公告](https://www.shopify.com/news/bfcm-data-2026) |
| 回本示例 | 独立计算得到 `96÷8＝12`、`12×8−96＝0`、`10×8−96＝−16`。适用一单一件、每单贡献固定且广告费为 96 美元的假设。 |

事实关通过。第 30 行的「缩窄广告范围或撤下节前到货表述」执行时以第 18、24 行的接单截止为准。店铺若仍向赶不上的买家显示承诺，需同步撤下。真实店铺、投放和配送数据由卖家填表核对。
