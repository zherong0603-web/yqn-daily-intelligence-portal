# 12 月 8 日黑五特辑事实一审复核

结论为 **RETURN**。V2 补齐了每单贡献的分母和 Shopify 大促口径。还要补清广告对照的起点与买家最晚下单时间。这两处会改变停投判断和节前送达承诺。

- 审核人：独立事实一审 `dec8_facts`
- 审核日期：2026-12-08
- 审核稿：`02-editor-cut-v2.md`
- SHA-256：`b6d99d22f40ec1190984245d1bbef27ee5313548ca3de8637d072c0e23997bf5`

## 需要改正

1. **RETURN｜第 16、29 行，对照段须明确该款广告是否在投。** 用测试段全部广告费 S 核整条广告能否回本时，基线应来自该款待测广告未投放的可比正常日或同期留出组。若基准期已经投放这款，测试的是一档额外预算，应比较每组同口径、同期换算的花费差与订单差，两边按相同币种。只找到有同款广告的历史日且无法确认这两段的投放金额，整条广告的新增订单先记无法判断。例：基准花 76 美元、8 单，测试花 96 美元、12 单，若每单贡献 8 美元，预算变动的贡献估计为 `(12−8)×8−(96−76)＝12` 美元。把 4 单和全部 96 美元比较会报出亏 64 美元。口播可简化为「找条件接近、这款没投这条广告的正常日，对照店铺订单，先粗估多了几单」。历史差额仍受需求与流量变化影响。[Google Ads 对照组与新增转化](https://support.google.com/google-ads/answer/12003020)
2. **RETURN｜第 18、24、30 行，按买家最晚下单时间撤节前到货文案。** 现有表仍用最晚安全出库日。新增发货仓和收件邮编、承运服务、计划交寄日、仓库处理时间、当地揽收截止和买家最晚下单本地时点。例：仓库需要一个工作日处理，周三是该线路最后安全交寄日，营销承诺可能要在周二的接单截止前撤下。典型邮编号只支撑对应线路。有货但时效达不到时，须撤掉相应店铺承诺；缩窄广告范围后也要检查店铺仍会把承诺展示给哪些买家。[UPS 节日运营与最后交寄条件](https://www.ups.com/us/en/support/shipping-support/shipping-services/holiday-shipping-schedule) [UPS 时效查询](https://wwwapps.ups.com/ctc/request?loc=locale)

## 已核与顺手修正

| 项目 | 复核结论 |
| --- | --- |
| Adobe 和 Shopify 两组披露 | PASS。12 月 1 日第一方发布。Adobe 是 11 月 27 日美国线上支出约 131 亿美元，同比增加 11.1%。Shopify 是 11 月 27 日至 30 日全球商户线上线下约 181 亿美元，同比增加 24%，V2 补全了公开的费用、退款与方法口径。[Adobe 公告](https://news.adobe.com/news/2026/12/us-cyber-monday-hits-record) [Shopify 公告](https://www.shopify.com/news/bfcm-data-2026) |
| Shopify 订单贡献 | 退款和分母的方向已通过。第 12 行可说「扣掉已退的货款和运费，再给还没发生的退货留一点」。第 27 至 28 行补支付费来源与统一换算币种。Shopify Payments 用「财务 → 付款」交易明细的 `Order`、`Fee`、`Currency`，仓配与尾程用账单。合成核算样例：实收款项中的货款 100、买家运费 10，部分退款 22 中含退税 2，扣 20。再扣到仓 45、仓配 5、尾程 8、支付费 3、剩余预计退货损耗 2，贡献为 27 美元。该付过款订单在分母留 1 单。[Shopify 订单导出](https://help.shopify.com/en/manual/fulfillment/managing-orders/exporting-orders) [Shopify Payments 对账字段](https://help.shopify.com/en/manual/payments/shopify-payments/payouts/view-details) |
| Google Ads 路径和归因 | 购物系列取数和区别平台归因、下单日期的方向通过。第 28 行简中菜单换成官方名「发生转化所需的天数」。第 16 行可说「先看顾客点广告后一般多久下单，再等近期数据基本回齐」，以区分用户转化时长与系统处理时间。字段记录可单列对应的购买动作，避免将其他目标混进购买数。[转化时长简中帮助](https://support.google.com/google-ads/answer/6239119?hl=zh-Hans) [报表时间与处理延迟](https://support.google.com/google-ads/answer/6270625) [购物广告商品报告](https://support.google.com/google-ads/answer/3455573) |
| Shopify 库存和 UPS 日期 | 路径及官方文章 11 月 2 日日期 PASS。Shopify 应在实际履约地点查目标变体的 Available，再与仓库核库存和处理能力。[Shopify 库存](https://help.shopify.com/en/manual/inventory-and-locations/adjusting-inventory/viewing-inventory) [UPS 原文](https://about.ups.com/us/en/our-stories/customer-first/beat-the-holiday-rush--shop-early--ship-early-with-ups.html) |
| 假设算式 | PASS。96÷8＝12，12×8−96＝0，10×8−96＝−16。C 小于或等于零时已补广告前贡献分支，相关结论的场景为有正广告支出。 |

## 复核结论

按上述两项修订后，复核新稿指纹、回本对照和节前接单规则。例子只验证算法。店铺真实订单、广告记录和仓库路线仍由卖家填表核对。
