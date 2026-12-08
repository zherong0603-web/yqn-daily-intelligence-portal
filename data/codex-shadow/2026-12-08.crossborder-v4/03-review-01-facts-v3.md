# 12 月 8 日跨境晨报事实复审

**RETURN。** v3 已补清旧店继续运行的适用边界和后台检查项。行动窗口漏写一条适用条件，改一处即可复核。

审阅版本为 `02-editor-cut-v3.md`。源文件 SHA-256 已核对为 `0f54b145065375f89e49aaeb2552ff67514f04a7f6895ff205ba7ee37cdd9609`。

## 退回修改

- 第 24 行“适用的组织外定制应用部署会被拒绝”漏写“缺声明的”。按字面，完成声明的适用组织外定制应用也会被拒绝。替换为“缺声明的适用组织外定制应用也会被拒绝部署”。口播第 12 行已经写了这个条件。 [网络访问专项公告](https://shopify.dev/changelog/posts/network-access-declarations-are-now-required-for-apps-that-run-on-the-online-store) [安全期限总表](https://shopify.dev/docs/apps/build/security#upcoming-security-deadlines)

## 已核实

- 2026 年 11 月 19 日的公告及 12 月 3 日的延期说明均核实。2026 年 12 月 8 日和 2027 年 1 月 1 日的两阶段日期准确，所查原文未列具体时刻或时区。旧店继续运行的结论已限于这项声明，其他安全停用提示另查。组织外安装按开发者组织核对，仍有既往组织外安装的适用应用缺声明时，限制该组织的新增组织外安装。 [网络访问专项公告](https://shopify.dev/changelog/posts/network-access-declarations-are-now-required-for-apps-that-run-on-the-online-store) [延期说明](https://shopify.dev/changelog/blog/app-security-updates-new-protections-on-the-way) [安全期限总表](https://shopify.dev/docs/apps/build/security#upcoming-security-deadlines)
- 分发类型、前台能力、例外和空列表处理准确。口播称呼美国站卖家，正文按应用的分发和能力说明适用范围。 [声明开发者文档](https://shopify.dev/docs/apps/build/security/storefront/declare-network-access)
- 经营账用英文帮助原字段 `Declared allowed sources`，分开处理缺失、未知和未显示。中文版只用于核对入口，本轮未登录卖家店铺验证界面。 [应用管理英文帮助](https://help.shopify.com/en/manual/apps/managing-apps#review-an-app-s-security-checks) [应用管理中文帮助](https://help.shopify.com/zh-CN/manual/apps/managing-apps)
- 同一时区同一时刻，2027 年 1 月 2 日减 3 个日历天为 2026 年 12 月 30 日。首月费用假设为 60 美元，加 3 小时乘每小时 30 美元，合计 150 美元。续费与返工另算。测试店用例与上线前复验分开，未将测试示例写作生产店测试结果。

下一步是修正第 24 行，再核对新稿的这一处与版本校验值。
