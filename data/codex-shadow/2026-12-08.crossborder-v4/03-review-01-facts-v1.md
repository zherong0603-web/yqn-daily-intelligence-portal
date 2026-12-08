# 12 月 8 日跨境晨报事实一审

**RETURN。** 稿件中的日期、分发范围和倒推算例有官方证据。口播需补清旧店继续运行的适用边界，并让卖家能按实际字段找到检查项。

审阅版本为 `02-editor-cut-v1.md`。文件 SHA-256 已核对为 `0e661b901ea7c746e69295f3498d1b8babcbfb3d04244a5c919badd464edef13`。本报告核对官方文档，未登录实际卖家店铺验证界面。

## 退回修改

1. **把旧店继续运行限定在网络访问声明这一项。** 口播“店里装好的公开应用继续用”及末尾保留现有部署的建议容易读成适用于所有安全警告。专项公告明确，12 月 8 日现有公开应用版本继续工作，1 月 1 日未申报的适用公开应用下架并阻止新装，已有安装继续工作。帮助中心另有通用安全横幅，公开应用可能因未解决的安全问题被停用。建议口播写“按这项声明要求，旧店已经装好的公开应用可以继续用。后台有其他安全提示，按具体项目问开发者。”行动窗保留已装和新装的区分。组织外定制应用的 1 月 1 日条款可精确写为“开发者组织已有外部安装的适用应用中，只要有一款缺声明，该组织的应用就无法在其他组织外店铺新装，直到这些适用应用都完成声明。”开发者另有 IP 白名单和令牌等安全期限，试装结果仍需在目标店确认。 [网络访问专项公告](https://shopify.dev/changelog/posts/network-access-declarations-are-now-required-for-apps-that-run-on-the-online-store) [安全期限总表](https://shopify.dev/docs/apps/build/security#upcoming-security-deadlines) [应用管理英文帮助](https://help.shopify.com/en/manual/apps/managing-apps#review-an-app-s-security-checks)
2. **把后台入口写成可找的字段，并区分缺失与未知。** 官方英文帮助列的是 `Settings → Apps → 点击已安装应用名称 → Security → Declared allowed sources`。口播用“点应用名称，打开‘安全性’，找 Declared allowed sources（开发者声明的来源）”。若显示缺失，联系开发者问发布时间和目标店新装情况。若加载失败，先刷新。若状态未知或字段未显示，向开发者确认适用性和已发布版本。部分应用不显示该项，员工还需要“管理和安装应用及渠道”权限。中文帮助页可证实“安全性”入口，本次核对未看到该页列出这个检查项的中文名称。 [应用管理英文帮助](https://help.shopify.com/en/manual/apps/managing-apps#review-an-app-s-security-checks) [应用管理中文帮助](https://help.shopify.com/zh-CN/manual/apps/managing-apps)

## 已核实

- **日期与时区。** 原公告发布于 2026 年 11 月 19 日。12 月 3 日公告确认将第一轮期限从 12 月 1 日延至 12 月 8 日。12 月 8 日，缺声明的适用公开应用部署和商店提交被拒，缺声明的适用组织外定制应用部署被拒。2027 年 1 月 1 日进入下一阶段。所查官方公告及总表未给出执行时刻或时区。开场可把“规则变了”收窄为“12 月 8 日，Shopify 开始卡一部分店铺前台应用的更新”。 [网络访问专项公告](https://shopify.dev/changelog/posts/network-access-declarations-are-now-required-for-apps-that-run-on-the-online-store) [12 月 3 日更新](https://shopify.dev/changelog/blog/app-security-updates-new-protections-on-the-way) [安全期限总表](https://shopify.dev/docs/apps/build/security#upcoming-security-deadlines)
- **适用与例外。** 前台能力清单吻合，包括主题应用区块或嵌入、网店脚本标签、应用代理、`write_themes` 和使用 `write_open_pixels` 的网页像素。仅写内容、仅有结账界面扩展且无指定能力、仅安装于开发者组织内、商家自建应用和严格沙盒像素例外表述吻合。可补一句“适用应用即使不请求外部服务器，开发者也要提交空列表”，避免把零外部连接当成豁免。 [网络访问专项公告](https://shopify.dev/changelog/posts/network-access-declarations-are-now-required-for-apps-that-run-on-the-online-store) [网络访问声明文档](https://shopify.dev/docs/apps/build/security/storefront/declare-network-access)
- **算例与测试。** 同一时区和时刻，2027 年 1 月 2 日倒推 3 个日历天是 2026 年 12 月 30 日。安装配置 2 天、验收 1 天是算例假设。测试店加购检查折扣只能证明这次测试的购物车结果。稿件已把测试店和正式上线前复验分开，并建议保留线上现有安装。开发者负责声明、测试和部署。

下一步由编辑按两处退回项修订，复审时核对新版本和后台字段措辞。
