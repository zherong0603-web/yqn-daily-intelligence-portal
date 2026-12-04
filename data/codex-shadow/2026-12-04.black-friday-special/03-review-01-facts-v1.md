# 一审一校｜美国 FBA 事实、日期和算式

结论 **返工后复核**。库存页和货件页路径有美国站官方文档支持。第 6 天首次缺 20 件、基准十天缺 40 件、整段未补到缺 100 件均通过。即时可售、买家下单和加急收益需在口播中分开，补货延迟的时间条件需明确。

审校对象：02-editor-cut-v1.md，SHA-256 `1c0b1c0c971522de5768d70b29a767a2b1e3161faeacbc6fead7278f13048631`，同时核对 00-candidates-and-sources.md。核验日期 2026-12-04 上海时间。Seller Central 部分地址的匿名实时直开呈登录外壳，下列帮助正文为同一官方地址的可索引版本。SP-API 新址直接验证可开。未登录真实店铺复现界面。

## 美国站后台事实

- 库存页通过。官方页标题为 Manage Amazon inventory。可搜索商品编码，在 At fulfillment 打开明细读取 Available。规划时使用同一美国站 FBA SKU，当前快照的 Available 只计一次。在途、仓内调拨和已接收数字不能直接叠加到快照。官方还说明 Available 为零仍可能允许客户下单，FC-transfer 可以带更晚配送时间，预计补货也可能通过 In-Stock Head Start 向买家开放。口播首次提及断货时应明确本例计算即时可售库存缺口。商品页是否可下单、配送承诺及可挽回销量需另行判断。[美国站 Manage Amazon inventory](https://sellercentral.amazon.com/gp/help/external/GTMXYZN64UJL7TT6?mons_sel_locale=en_US)
- 货件页通过。Shipping Queue 可按货件号进入 Shipment summary，再到 Contents 核对同一 SKU 的发出与接收数量。承运商送达、Amazon 开始扫码和该批的可售进度应独立记录。Receiving 是货件进程，实收单件也可能进入跨仓调拨。货件页的发出或收到数与 SKU 当前 Available 类型不同，两页无法直接相减得出该批还会增加多少 Available。可填账把该字段写成待核实的、尚未进入快照的预计新增可售件数即可，无法确认时做区间或单列风险。 [美国站 Track your shipments](https://sellercentral.amazon.com/gp/help/external/G201022330?mons_sel_locale=en_US) · [美国站 Troubleshoot receiving issues](https://sellercentral.amazon.com/help/hub/reference/external/200795880)
- 证据表需修订。200795880 的官方页名是 Troubleshoot receiving issues，正文可支持 Shipment summary 路径。原 SP-API 链接跳转 404，替换为以下实测可开页面。该页面独立定义 Fulfillable 和 Inbound。 [FBA Inventory API](https://developer-docs.amazon/sp-api/docs/fba-inventory-api)

## 日期边界

- 12 月 4 日是核账建议日。美国站官方旺季指南列有不同活动和分仓方式的到仓节点，稿件无需引入其他活动节点。把“平台未设本教程统一截止”写成“12 月 4 日先核账，按自己的 SKU 缺口倒排预计可售时间”，避免外推为无任何官方旺季期限。
- 统一一个报表时区和销售统计口径。留存当前快照时刻、日界线和每天可售时点。例子按十个完整天、日初库存 100 件计算。真实快照落在日中时，用当日剩余需求与后续完整日拆开。货件及海外仓报价时区分别记录，再换算到同一计划口径。 [美国站 Q4 2026 peak readiness playbook](https://sellercentral.amazon.com/help/hub/reference/external/G4QH4XCRWUXRJBLY?language=en_us)

## 算式与加急条件

固定口径为当前 100 件、每天需求 20 件、十天 200 件，唯一在途批次为 60 件，均按到达日一早转为 Available。日缺口取当日需求超出当日可用数量的部分，日末余额最小为零，晚到货不追记以前错过的销量。

| 60 件转为 Available | 缺口日 | 十天缺口 |
| --- | --- | ---: |
| 第 6 天一早 | 第 9、10 天各缺 20 件 | 40 件 |
| 第 7 天一早 | 第 6、10 天各缺 20 件 | 40 件 |
| 第 8 天一早 | 第 6、7 天各缺 20 件 | 40 件 |
| 第 9 天一早 | 第 6、7、8 天各缺 20 件 | 60 件 |
| 第 10 天一早 | 第 6、7、8、9 天各缺 20 件 | 80 件 |
| 十天内均未转可售 | 第 6 至 10 天各缺 20 件 | 100 件 |

- 口播明确说“这批货十天内都没转成可售，缺口就会到 100 件”。推迟一天的场景仍可能缺 40 件。
- 普通和加急两个方案各重算逐日缺口，再估算其中能被加急挽回的实际销售，乘每件贡献利润，和加急相对常规增加的费用比较。按本例，同批从第 7 天提前到第 6 天，十天都有 40 件缺口，累计差是零件。提前能减少后来缺口时，也可从实际到货日开始算收益，已经错过的日期不能回补。将“首个缺货前”写成避免首日不足的目标，不用作否定后续所有加急价值的门槛。统一使用“贡献利润”，原稿表格末尾的“增量毛利”口径可收敛为同一个数。

## v2 事实复核

结论 **PASS**。02-editor-cut-v2.md，SHA-256 `275632bd485445f02829182a19fa4c5a1195162afcd31d6fa404f605d294758a`。已修正零 Available 仍可能可下单、不到货的 100 件只适用于十天内始终未转可售、分别重算普通和加急、首日之后仍可评估增量收益，且统一按每件贡献利润估算。12 月 5 日为第 1 天的示例，12 月 10、11、14 日分别是第 6、7、10 天。当前版本的 SP-API 链接直接打开正常。货件汇总二级路径有官方帮助页支持。

口播可把“亚马逊美站卖家”收窄为“亚马逊美站 FBA 卖家”，与操作对象完全一致。行动窗口可直接写“以自己 SKU 的预计现货缺口倒排”，此处的日期只用于经营测算。两处均属口径优化。未登录真实店铺确认即时可售字段的布局或履约承诺。
