import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { get as httpsGet } from "node:https";
import { Readable } from "node:stream";
import { checkServerIdentity } from "node:tls";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { z } from "zod";
import { parse as parseHtml } from "parse5";

const execFileAsync = promisify(execFile);

const focusSchema = z.enum(["us_warehouse", "mexico_warehouse", "us_mexico_bridge"]);
const evidenceRoleSchema = z.enum(["seller_signal", "market_signal", "fact_basis"]);

const calendarDateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, "Invalid calendar date");

const webUrlSchema = z.string().url().refine((value) => {
  const protocol = new URL(value).protocol;
  return protocol === "https:" || protocol === "http:";
}, "Only HTTP(S) source URLs are allowed");

const secureSourceUrlSchema = z.string().url().refine((value) => {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password) return false;
  return ![...url.searchParams.keys()].some((key) => /(?:token|secret|signature|password|api[_-]?key|credential|auth)/i.test(key));
}, "V2 sources must use HTTPS without embedded credentials or sensitive query parameters");

function singleLine(min: number, max: number): z.ZodString {
  return z.string().min(min).max(max).refine((value) => !/[\r\n]/.test(value), "Must be a single line");
}

const evidenceSchema = z.object({
  title: singleLine(2, 140),
  url: webUrlSchema,
  source_type: z.enum(["official", "platform_announcement", "seller_forum", "media", "internal_approved"]),
  published_at: calendarDateSchema.nullable(),
  effective_at: calendarDateSchema.nullable(),
  checked_at: z.string().datetime({ offset: true }),
  roles: z.array(evidenceRoleSchema).min(1).max(2),
  supports: singleLine(8, 240),
});

const problemSignalSchema = z.object({
  market_focus: focusSchema,
  title: singleLine(4, 90),
  seller_problem: singleLine(20, 360),
  affected_sellers: singleLine(8, 180),
  why_now: singleLine(12, 260),
  business_impact: singleLine(12, 220),
  market_angle: singleLine(8, 160),
  sales_question: singleLine(8, 160),
  yqn_entry: singleLine(12, 260),
  evidence: z.array(evidenceSchema).min(1).max(4),
  value_score: z.number().int().min(0).max(100),
  confidence_label: z.enum(["high", "medium", "low"]),
});

const publicationSchema = z.object({
  target: z.literal("yqn_livestream_group"),
  status: z.literal("ready_for_review"),
  send_allowed: z.literal(false),
  approval_required: z.literal(true),
  proposed_send_at: z.string().datetime({ offset: true }),
});

export const sellerProblemBriefSchema = z.object({
  date: calendarDateSchema,
  title: singleLine(8, 100),
  market_stage: singleLine(20, 360),
  signals: z.array(problemSignalSchema).length(3),
  watchlist: z.array(z.object({
    title: singleLine(4, 100),
    reason: singleLine(8, 220),
    url: webUrlSchema,
  })).max(5),
  generated_at: z.string().datetime(),
  publication: publicationSchema,
});

export type SellerProblemBrief = z.infer<typeof sellerProblemBriefSchema>;

const crossborderV2RegionSchema = z.enum(["us", "mexico", "europe", "other"]);

const crossborderV2EvidenceSchema = z.object({
  title: singleLine(2, 160),
  url: secureSourceUrlSchema,
  source_type: z.enum(["official", "platform_announcement", "media", "seller_forum", "internal_approved"]),
  published_at: calendarDateSchema,
  published_at_source_url: secureSourceUrlSchema.optional(),
  checked_at: z.string().datetime({ offset: true }),
  roles: z.array(evidenceRoleSchema).min(1).max(2),
  supports: singleLine(8, 280),
  markers: z.array(singleLine(2, 180)).min(1).max(6),
});

const crossborderV2CandidateScoreSchema = z.object({
  relevance: z.number().int().min(0).max(35),
  money_impact: z.number().int().min(0).max(30),
  concrete_evidence: z.number().int().min(0).max(15),
  hook_potential: z.number().int().min(0).max(10),
  timeliness: z.number().int().min(0).max(10),
  total: z.number().int().min(0).max(100),
}).superRefine((score, context) => {
  const calculated = score.relevance + score.money_impact + score.concrete_evidence + score.hook_potential + score.timeliness;
  if (score.total !== calculated) {
    context.addIssue({ code: "custom", path: ["total"], message: `Score total must equal ${calculated}` });
  }
});

const crossborderV2EditorialCandidateSchema = z.object({
  title: singleLine(4, 100),
  region: crossborderV2RegionSchema,
  published_at: calendarDateSchema,
  source_url: secureSourceUrlSchema,
  score: crossborderV2CandidateScoreSchema,
  decision: z.enum(["selected", "rejected"]),
  reason: singleLine(12, 240),
});

const crossborderV2ContentEditorReviewSchema = z.object({
  status: z.literal("approved"),
  hook_conflict: z.literal(true),
  first_10_seconds_clear: z.literal(true),
  single_theme: z.literal(true),
  no_unrelated_news: z.literal(true),
  no_number_dump: z.literal(true),
  assumptions_labeled: z.literal(true),
  specific_takeaway: z.literal(true),
  notes: z.array(singleLine(8, 220)).min(1).max(5),
});

const crossborderV2EditorialSchema = z.object({
  theme: singleLine(8, 100),
  candidate_count_researched: z.number().int().min(10).max(15),
  candidates: z.array(crossborderV2EditorialCandidateSchema).length(5),
  editor_review: crossborderV2ContentEditorReviewSchema,
});

const crossborderV2SignalSchema = z.object({
  region: crossborderV2RegionSchema,
  title: singleLine(4, 100),
  what_happened: singleLine(16, 300),
  numbers: z.array(singleLine(2, 140)).min(1).max(5),
  effective_at: singleLine(3, 120),
  affected_sellers: singleLine(8, 180),
  money_impact: singleLine(10, 260),
  calculation: z.object({
    basis: singleLine(6, 180),
    formula: singleLine(6, 220),
    result: singleLine(4, 180),
  }),
  action: singleLine(8, 180),
  evidence: z.array(crossborderV2EvidenceSchema).min(1).max(4),
  confidence_label: z.enum(["high", "medium"]),
  unverified: z.boolean(),
});

const crossborderV2BriefSchema = z.object({
  format_version: z.literal("v2"),
  date: calendarDateSchema,
  title: singleLine(8, 120),
  summary: singleLine(20, 420),
  coverage: z.object({
    searched_window_hours: z.union([z.literal(24), z.literal(72)]),
    notes: singleLine(8, 240),
  }),
  editorial: crossborderV2EditorialSchema,
  signals: z.array(crossborderV2SignalSchema).min(1).max(3),
  hooks: z.object({
    a: singleLine(4, 60),
    b: singleLine(4, 60),
  }),
  voiceover_body: z.string().min(220).max(760),
  risk_notes: z.array(singleLine(8, 260)).min(2).max(8),
  unverified_claims: z.array(z.object({
    claim: singleLine(8, 220),
    source: singleLine(2, 120),
    source_url: secureSourceUrlSchema,
    why_unverified: singleLine(8, 220),
  })).max(3),
  generated_at: z.string().datetime(),
  publication: z.object({
    target: z.union([z.literal("dingtalk_private_chat"), z.literal("dingtalk_group")]),
    send_allowed: z.literal(true),
    review_after_delivery: z.literal(true),
    proposed_send_at: z.string().datetime({ offset: true }),
  }),
});

export type CrossborderV2Brief = z.infer<typeof crossborderV2BriefSchema>;

export interface CrossborderV2ValidationReport {
  date: string;
  content_valid: boolean;
  send_allowed: boolean;
  target: "dingtalk_private_chat" | "dingtalk_group";
  signal_count: number;
  us_first: boolean;
  region_priority_valid: boolean;
  estimated_seconds: {
    a: number;
    b: number;
  };
  automated_blockers: string[];
  checked_at: string;
}

export interface SellerProblemValidationReport {
  date: string;
  content_valid: boolean;
  send_allowed: false;
  target: "yqn_livestream_group";
  counts: Record<z.infer<typeof focusSchema>, number>;
  automated_blockers: string[];
  manual_checks: Array<{
    id: string;
    status: "pending";
    question: string;
    pass_condition: string;
  }>;
  checked_at: string;
}

export interface SellerProblemRenderOptions {
  publication?: "review" | "production";
}

const focusLabels: Record<z.infer<typeof focusSchema>, string> = {
  us_warehouse: "🇺🇸 美国",
  mexico_warehouse: "🇲🇽 墨西哥",
  us_mexico_bridge: "🌎 美墨联动",
};

function manualChecks(): SellerProblemValidationReport["manual_checks"] {
  return [
    {
      id: "fact_readthrough",
      status: "pending",
      question: "3 组证据是否真正支持文中结论，而不只是标题相似？",
      pass_condition: "逐条打开链接，核对日期、数字、适用卖家和生效条件。",
    },
    {
      id: "business_value",
      status: "pending",
      question: "市场或销售同事看完后，能否马上想到客户、选题或追问？",
      pass_condition: "3 条都能直接转成销售问题、客户检查或内容选题。",
    },
    {
      id: "yqn_boundary",
      status: "pending",
      question: "YQN 的可承接内容是否真实，是否出现了认证、税务、平台索赔等越界承诺？",
      pass_condition: "只表达头程、仓储、配送、资料衔接和方案建议。",
    },
    {
      id: "group_readability",
      status: "pending",
      question: "消息在直播天团群里是否能在 3 分钟内读完，是否过长或像培训课件？",
      pass_condition: "首屏看到市场判断，每条都能快速看到卖家问题和团队用法。",
    },
    {
      id: "schedule_and_target",
      status: "pending",
      question: "发布时间、目标群、机器人名称和失败处理是否已确认？",
      pass_condition: "目标为 YQN 直播天团，机器人为 YQN 信息小助手，08:45 为主发送，未审批或验证失败时停止发送。",
    },
  ];
}

function countFocus(brief: SellerProblemBrief, focus: z.infer<typeof focusSchema>): number {
  return brief.signals.filter((signal) => signal.market_focus === focus).length;
}

function dateInShanghai(value: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const valueOf = (type: Intl.DateTimeFormatPartTypes): string => parts.find((part) => part.type === type)?.value || "";
  return `${valueOf("year")}-${valueOf("month")}-${valueOf("day")}`;
}

function daysBefore(referenceDate: string, candidateDate: string): number {
  return Math.round((Date.parse(`${referenceDate}T00:00:00Z`) - Date.parse(`${candidateDate}T00:00:00Z`)) / 86_400_000);
}

function normalizeEvidenceUrl(value: string): string {
  const url = new URL(value);
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_|ref$|source$)/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  url.pathname = url.pathname.replace(/\/$/, "") || "/";
  return url.toString();
}

function expectedTitleDate(date: string): string {
  const [, month, day] = date.split("-").map(Number);
  return `${month}月${day}日`;
}

export function validateSellerProblemBrief(input: unknown, checkedAt = new Date().toISOString()): {
  brief?: SellerProblemBrief;
  report: SellerProblemValidationReport;
} {
  const parsed = sellerProblemBriefSchema.safeParse(input);
  if (!parsed.success) {
    return {
      report: {
        date: z.object({ date: z.string() }).safeParse(input).data?.date || "unknown",
        content_valid: false,
        send_allowed: false,
        target: "yqn_livestream_group",
        counts: { us_warehouse: 0, mexico_warehouse: 0, us_mexico_bridge: 0 },
        automated_blockers: parsed.error.issues.map((issue) => `schema:${issue.path.join(".")}:${issue.message}`),
        manual_checks: manualChecks(),
        checked_at: checkedAt,
      },
    };
  }

  const brief = parsed.data;
  const counts = {
    us_warehouse: countFocus(brief, "us_warehouse"),
    mexico_warehouse: countFocus(brief, "mexico_warehouse"),
    us_mexico_bridge: countFocus(brief, "us_mexico_bridge"),
  };
  const blockers: string[] = [];
  if (counts.us_warehouse !== 2) blockers.push(`ratio:us_warehouse:${counts.us_warehouse}`);
  if (counts.mexico_warehouse !== 1) blockers.push(`ratio:mexico_warehouse:${counts.mexico_warehouse}`);
  if (counts.us_mexico_bridge !== 0) blockers.push(`ratio:us_mexico_bridge:${counts.us_mexico_bridge}`);

  if (!brief.title.includes(expectedTitleDate(brief.date))) blockers.push("brief:title_date_mismatch");
  if (dateInShanghai(brief.generated_at) !== brief.date) blockers.push("brief:generated_at_date_mismatch");
  const expectedSendAt = new Date(`${brief.date}T08:45:00+08:00`).getTime();
  if (new Date(brief.publication.proposed_send_at).getTime() !== expectedSendAt) {
    blockers.push("brief:proposed_send_at_mismatch");
  }
  const seenUrls = new Map<string, number>();
  const seenTitles = new Set<string>();

  brief.signals.forEach((signal, index) => {
    const normalizedTitle = signal.title.trim().toLowerCase();
    if (seenTitles.has(normalizedTitle)) blockers.push(`signal:${index}:duplicate_title`);
    seenTitles.add(normalizedTitle);
    if (signal.value_score < 70) blockers.push(`signal:${index}:value_score_below_70`);
    if (signal.confidence_label !== "high") blockers.push(`signal:${index}:confidence_not_high`);
    const roles = new Set(signal.evidence.flatMap((evidence) => evidence.roles));
    if (!roles.has("seller_signal") && !roles.has("market_signal")) blockers.push(`signal:${index}:missing_current_signal`);
    if (!roles.has("fact_basis")) blockers.push(`signal:${index}:missing_fact_basis`);

    signal.evidence.forEach((evidence, evidenceIndex) => {
      if (dateInShanghai(evidence.checked_at) !== brief.date) {
        blockers.push(`signal:${index}:evidence:${evidenceIndex}:checked_at_date_mismatch`);
      }
      if (evidence.roles.includes("seller_signal")) {
        if (!evidence.published_at) {
          blockers.push(`signal:${index}:evidence:${evidenceIndex}:seller_signal_missing_date`);
        } else {
          const age = daysBefore(brief.date, evidence.published_at);
          if (age < 0) blockers.push(`signal:${index}:evidence:${evidenceIndex}:seller_signal_from_future`);
          if (age > 30) blockers.push(`signal:${index}:evidence:${evidenceIndex}:seller_signal_older_than_30_days`);
        }
        if (!(["seller_forum", "media"] as const).includes(evidence.source_type as "seller_forum" | "media")) {
          blockers.push(`signal:${index}:evidence:${evidenceIndex}:seller_signal_source_type_invalid`);
        }
      }
      if (evidence.roles.includes("market_signal")) {
        if (!evidence.published_at) {
          blockers.push(`signal:${index}:evidence:${evidenceIndex}:market_signal_missing_date`);
        } else {
          const age = daysBefore(brief.date, evidence.published_at);
          if (age < 0) blockers.push(`signal:${index}:evidence:${evidenceIndex}:market_signal_from_future`);
          if (age > 30) blockers.push(`signal:${index}:evidence:${evidenceIndex}:market_signal_older_than_30_days`);
        }
        if (!(["official", "platform_announcement", "seller_forum", "media"] as const)
          .includes(evidence.source_type as "official" | "platform_announcement" | "seller_forum" | "media")) {
          blockers.push(`signal:${index}:evidence:${evidenceIndex}:market_signal_source_type_invalid`);
        }
      }
      if (evidence.roles.includes("fact_basis") && !(["official", "platform_announcement", "internal_approved"] as const)
        .includes(evidence.source_type as "official" | "platform_announcement" | "internal_approved")) {
        blockers.push(`signal:${index}:evidence:${evidenceIndex}:fact_basis_source_type_invalid`);
      }

      const normalizedUrl = normalizeEvidenceUrl(evidence.url);
      const previousSignal = seenUrls.get(normalizedUrl);
      if (previousSignal !== undefined) blockers.push(`signal:${index}:evidence:${evidenceIndex}:duplicate_source_url`);
      else seenUrls.set(normalizedUrl, index);
    });

    if (signal.market_focus === "us_mexico_bridge") {
      const namesBothMarkets = (evidence: SellerProblemBrief["signals"][number]["evidence"][number]): boolean => {
        const text = `${evidence.title} ${evidence.supports}`;
        const namesMexico = /(墨西哥|m[eé]xico|mexican|\bmx\b)/i.test(text);
        const namesUnitedStates = /(美国|united states|u\.s\.|\busa\b|\bus\b)/i.test(text);
        return namesMexico && namesUnitedStates;
      };
      const sellerSignalHasBridge = signal.evidence.some((evidence) => evidence.roles.includes("seller_signal") && namesBothMarkets(evidence));
      const factBasisHasBridge = signal.evidence.some((evidence) => evidence.roles.includes("fact_basis") && namesBothMarkets(evidence));
      if (!sellerSignalHasBridge) blockers.push(`signal:${index}:bridge_seller_signal_missing_us_mexico_link`);
      if (!factBasisHasBridge) blockers.push(`signal:${index}:bridge_fact_basis_missing_us_mexico_link`);
    }
  });

  return {
    brief,
    report: {
      date: brief.date,
      content_valid: blockers.length === 0,
      send_allowed: false,
      target: "yqn_livestream_group",
      counts,
      automated_blockers: blockers,
      manual_checks: manualChecks(),
      checked_at: checkedAt,
    },
  };
}

function evidenceLine(brief: SellerProblemBrief, signal: SellerProblemBrief["signals"][number]): string {
  return signal.evidence.map((evidence) => `[${evidence.title}](${evidence.url})`).join("、");
}

export function renderSellerProblemMarkdown(
  brief: SellerProblemBrief,
  options: SellerProblemRenderOptions = {},
): string {
  const publication = options.publication || "review";
  const displayTitle = publication === "production"
    ? brief.title.replace(/^【待验收】\s*/, "")
    : brief.title;
  const lines = [
    `# 📡 ${displayTitle}`,
    "🇺🇸 美国 2 条｜🇲🇽 墨西哥 1 条｜跨境电商与物流",
    "",
    `## 🔎 今日市场判断｜${brief.market_stage}`,
    "",
  ];

  brief.signals.forEach((signal, index) => {
    lines.push(`## ${index + 1}. ${focusLabels[signal.market_focus]}｜${signal.title}`);
    lines.push(`- 😣 **卖家正在遇到：**${signal.seller_problem}`);
    lines.push(`- 👥 **哪类卖家：**${signal.affected_sellers}`);
    lines.push(`- ⏰ **为什么现在看：**${signal.why_now}`);
    lines.push(`- 💸 **业务影响：**${signal.business_impact}`);
    lines.push(`- 📣 **市场可用：**${signal.market_angle}`);
    lines.push(`- 💬 **销售一问：**${signal.sales_question}`);
    lines.push(`- 🚚 **YQN 切入：**${signal.yqn_entry}`);
    lines.push(`- 🔗 **事实依据：**${evidenceLine(brief, signal)}`);
    lines.push("");
  });

  if (brief.watchlist.length) {
    lines.push("## 👀 观察项｜暂不占据核心位置");
    brief.watchlist.forEach((item) => lines.push(`- [${item.title}](${item.url})：${item.reason}`));
    lines.push("");
  }
  lines.push(publication === "production"
    ? "—— 🤖 来自 YQN 信息小助手｜工作日 08:45 更新"
    : "—— 🤖 来自 YQN 信息小助手｜当前为待验收稿，未发送");
  return lines.join("\n");
}

const crossborderV2RegionLabels: Record<z.infer<typeof crossborderV2RegionSchema>, string> = {
  us: "美国",
  mexico: "墨西哥",
  europe: "欧洲",
  other: "其他市场",
};

function speechSeconds(text: string): number {
  const han = (text.match(/[\u3400-\u9fff]/g) || []).length;
  const latinWords = (text.match(/[A-Za-z]+(?:[’'][A-Za-z]+)?/g) || []).length;
  const numbers = (text.match(/\d+(?:[.,]\d+)?/g) || []).length;
  const pauses = (text.match(/[，。！？；：,.!?;:]/g) || []).length;
  return Math.round((han / 4.2 + latinWords * 0.38 + numbers * 0.55 + pauses * 0.08) * 10) / 10;
}

function hasMarkupOrLink(text: string): boolean {
  return /https?:\/\/|www\.|\*\*|```|!\[|\]\(|(?:^|\n)\s*#{1,6}\s|(?:^|\n)\s*[-*]\s/.test(text);
}

function containsMoney(text: string): boolean {
  return /[$€£¥]|\b(?:USD|EUR|MXN|CNY|RMB)\b|美元|欧元|比索|元/.test(text);
}

function withoutTrailingPunctuation(text: string): string {
  return text.replace(/[。；;]+$/u, "");
}

export function renderCrossborderV2Scripts(brief: CrossborderV2Brief): { a: string; b: string; body: string } {
  return {
    a: `${brief.hooks.a}\n两分钟，听懂跨境事！\n${brief.voiceover_body}`,
    b: `${brief.hooks.b}\n两分钟，听懂跨境事！\n${brief.voiceover_body}`,
    body: brief.voiceover_body,
  };
}

function sourceDateVariants(date: string): string[] {
  const [year, month, day] = date.split("-");
  const monthName = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "long",
  }).format(new Date(`${date}T12:00:00Z`));
  const shortMonth = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
  }).format(new Date(`${date}T12:00:00Z`));
  return [
    `${year}-${month}-${day}`,
    `${year}/${month}/${day}`,
    `${month}/${day}/${year}`,
    `${day}/${month}/${year}`,
    `${day}.${month}.${year}`,
    `${monthName} ${Number(day)}, ${year}`,
    `${Number(day)} ${monthName} ${year}`,
    `${shortMonth} ${Number(day)}, ${year}`,
    `${shortMonth}. ${Number(day)}, ${year}`,
    `${Number(day)} ${shortMonth} ${year}`,
    `${day} ${shortMonth} ${year}`,
    `${year}年${Number(month)}月${Number(day)}日`,
  ];
}

function normalizedDigits(text: string): string {
  return text.replace(/(?<=\d)[,，](?=\d)/g, "");
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_matched, code: string) => String.fromCodePoint(Number.parseInt(code, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_matched, code: string) => String.fromCodePoint(Number.parseInt(code, 16)));
}

function normalizeProofText(input: string): string {
  return decodeHtmlEntities(input)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface CrossborderSourceCheck {
  url: string;
  ok: boolean;
  matched_number: string | null;
  matched_date: string | null;
  matched_markers: string[];
  date_source_url?: string;
  error?: string;
  error_code?: string;
}

function isPrivateAddress(address: string): boolean {
  const normalized = address.toLowerCase();
  if (normalized === "::1" || normalized === "0:0:0:0:0:0:0:1") return true;
  if (normalized.startsWith("fc") || normalized.startsWith("fd") || normalized.startsWith("fe80:")) return true;
  if (normalized.startsWith("::ffff:")) return isPrivateAddress(normalized.slice("::ffff:".length));
  const octets = normalized.split(".").map(Number);
  if (octets.length !== 4 || octets.some((value) => !Number.isInteger(value) || value < 0 || value > 255)) return false;
  const a = octets[0]!;
  const b = octets[1]!;
  return a === 0 || a === 10 || a === 127 || a >= 224
    || (a === 169 && b === 254)
    || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168)
    || (a === 100 && b >= 64 && b <= 127)
    || (a === 198 && (b === 18 || b === 19));
}

function redactSourceUrl(input: string): string {
  try {
    const url = new URL(input);
    return `${url.origin}${url.pathname}`;
  } catch {
    return "[invalid-url]";
  }
}

type SourceRoute = { url: URL; pinnedAddress?: string };
const sourceUserAgent = "Mozilla/5.0 YQN-Crossborder-V2/2.0";

function isSyntheticDnsAddress(address: string): boolean {
  return isIP(address) === 4 && /^198\.(?:18|19)\./.test(address);
}

function isPublicRecoveryAddress(address: string): boolean {
  return isIP(address) === 4 && !isPrivateAddress(address)
    && !/^(?:192\.0\.(?:0|2)\.|192\.88\.99\.|198\.51\.100\.|203\.0\.113\.)/.test(address);
}

async function recoverPublicAddress(host: string): Promise<string> {
  const resolver = new URL("https://1.1.1.1/dns-query");
  resolver.searchParams.set("name", host);
  resolver.searchParams.set("type", "A");
  const response = await fetch(resolver, {
    headers: { Accept: "application/dns-json" },
    redirect: "error",
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error("public DNS recovery failed");
  const result = await response.json() as { Status?: number; Answer?: Array<{ type: number; data: string }> };
  const addresses = Array.isArray(result.Answer) ? result.Answer.filter((entry) => entry?.type === 1).map((entry) => entry.data) : [];
  if (result.Status !== 0 || !addresses.length || addresses.some((address) => typeof address !== "string" || !isPublicRecoveryAddress(address))) {
    throw new Error("public DNS recovery did not return a safe public IPv4 answer");
  }
  return addresses[0]!;
}

async function assertSafePublicSourceUrl(input: string | URL, allowDnsRecovery: boolean): Promise<SourceRoute> {
  const url = input instanceof URL ? input : new URL(input);
  if (url.protocol !== "https:" || url.username || url.password) {
    throw new Error("source URL must be public HTTPS without embedded credentials");
  }
  for (const key of url.searchParams.keys()) {
    if (/(?:token|secret|signature|password|api[_-]?key|credential|auth)/i.test(key)) {
      throw new Error("source URL contains a sensitive query parameter");
    }
  }
  if (url.port && !["443", ""].includes(url.port)) throw new Error("source URL uses a non-standard port");
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local")) throw new Error("source URL targets a local host");
  if (isIP(host)) {
    if (isPrivateAddress(host)) throw new Error("source URL targets a private address");
    return { url };
  }
  const addresses = await lookup(host, { all: true });
  // Never send to a synthetic address. Resolve independently and pin the public result.
  if (allowDnsRecovery && addresses.length > 0 && addresses.every(({ address }) => isSyntheticDnsAddress(address))) {
    return { url, pinnedAddress: await recoverPublicAddress(host) };
  }
  if (addresses.length === 0 || addresses.some(({ address }) => isPrivateAddress(address))) {
    throw new Error("source hostname resolves to a private address");
  }
  return { url };
}

const sourceNetworkCodes = new Set(["ECONNRESET", "ECONNREFUSED", "ETIMEDOUT", "EAI_AGAIN", "ENOTFOUND", "UND_ERR_CONNECT_TIMEOUT", "UND_ERR_HEADERS_TIMEOUT", "UND_ERR_BODY_TIMEOUT", "UND_ERR_SOCKET"]);
class SourceFailure extends Error {
  constructor(readonly code: string, message: string) { super(message); }
}
function sourceTransportCodes(error: unknown): { network: boolean; tls: boolean; incomplete: boolean } {
  const seen = new Set<unknown>();
  let current = error;
  let network = false;
  let tls = false;
  for (let depth = 0; current && typeof current === "object" && depth < 5 && !seen.has(current); depth++) {
    seen.add(current);
    const value = current as { code?: string; cause?: unknown };
    tls ||= /CERT|TLS|SSL|DEPTH_ZERO|SELF_SIGNED|UNABLE_TO_VERIFY/.test(value.code || "");
    network ||= sourceNetworkCodes.has(value.code || "");
    current = value.cause;
  }
  const incomplete = !!current && typeof current === "object";
  return { network: network && !tls && !incomplete, tls, incomplete };
}
function typedSourceNetwork(error: unknown): boolean { return sourceTransportCodes(error).network; }
function transportFailure(error: unknown, ownedTimeout: AbortSignal): SourceFailure {
  if (sourceTransportCodes(error).incomplete) return new SourceFailure("SOURCE_CHECK_FAILED", "source transport cause chain is incomplete");
  if (sourceTransportCodes(error).tls) return new SourceFailure("SOURCE_CHECK_FAILED", "source TLS validation failed");
  if (ownedTimeout.aborted && ownedTimeout.reason?.name === "TimeoutError") return new SourceFailure("SOURCE_TIMEOUT", "source request exceeded its local deadline");
  if (typedSourceNetwork(error)) return new SourceFailure("SOURCE_NETWORK_TRANSIENT", "source transport failed with a recognized network code");
  return new SourceFailure("SOURCE_CHECK_FAILED", "source transport failed without a verified transient cause");
}

function fetchPinnedSource({ url, pinnedAddress }: SourceRoute & { pinnedAddress: string }, signal: AbortSignal): Promise<Response> {
  return new Promise((resolve, reject) => {
    httpsGet({
      hostname: pinnedAddress,
      servername: url.hostname,
      port: 443,
      path: url.pathname + url.search,
      headers: { Host: url.host, "User-Agent": sourceUserAgent },
      rejectUnauthorized: true,
      checkServerIdentity: (_name, cert) => checkServerIdentity(url.hostname, cert),
      agent: false,
      maxHeaderSize: 65_536,
      signal,
    }, (incoming) => {
      try {
        const status = incoming.statusCode ?? 502;
        const headers = new Headers();
        for (const [name, value] of Object.entries(incoming.headers)) {
          if (typeof value === "string") headers.append(name, value);
          else for (const item of value ?? []) headers.append(name, item);
        }
        const withoutBody = [204, 205, 304].includes(status);
        if (withoutBody) incoming.resume();
        const body = withoutBody ? null : Readable.toWeb(incoming) as ReadableStream<Uint8Array>;
        resolve(new Response(body, { status, headers }));
      } catch (error) {
        incoming.destroy();
        reject(error);
      }
    }).once("error", reject);
  });
}

async function fetchPublicSource(url: string | URL, fetchImpl: typeof fetch, requiredOrigin?: string, timeoutMs = 20_000): Promise<{ data: Buffer; finalUrl: URL }> {
  const checkUrl = async (input: string | URL): Promise<SourceRoute> => {
    const candidate = new URL(input);
    if (requiredOrigin && candidate.origin !== requiredOrigin) throw new Error("PDF and publication index must have the same origin, including redirects");
    return assertSafePublicSourceUrl(candidate, fetchImpl === fetch);
  };
  let route = await checkUrl(url);
  for (let redirect = 0; redirect <= 3; redirect += 1) {
    const { url: current, pinnedAddress } = route;
    const deadline = performance.now() + timeoutMs;
    const signal = AbortSignal.timeout(timeoutMs);
    let response: Response;
    try {
      response = pinnedAddress ? await fetchPinnedSource({ url: current, pinnedAddress }, signal) : await fetchImpl(current, {
        headers: { "User-Agent": sourceUserAgent },
        redirect: "manual",
        signal,
      });
    } catch (error) {
      if (fetchImpl !== fetch || pinnedAddress || signal.aborted || !typedSourceNetwork(error)) throw transportFailure(error, signal);
      const pythonFetch = String.raw`
import ipaddress, socket, sys, urllib.parse, urllib.request
u = urllib.parse.urlparse(sys.argv[1])
if u.scheme != 'https' or u.username or u.password:
    raise SystemExit('unsafe URL')
host = u.hostname
if not host:
    raise SystemExit('missing host')
for item in socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM):
    ip = ipaddress.ip_address(item[4][0])
    if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_multicast or ip.is_reserved:
        raise SystemExit('private address')
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None
req = urllib.request.Request(sys.argv[1], headers={'User-Agent': 'Mozilla/5.0 YQN-Crossborder-V2/2.0'})
with urllib.request.build_opener(NoRedirect).open(req, timeout=25) as resp:
    data = resp.read(3000001)
if len(data) > 3000000:
    raise SystemExit('response too large')
sys.stdout.buffer.write(data)
`;
      let stdout: Buffer;
      const remaining = Math.floor(deadline - performance.now());
      if (remaining <= 0) throw new SourceFailure("SOURCE_TIMEOUT", "source request exceeded its local deadline");
      try {
      ({ stdout } = await execFileAsync("python3", ["-c", pythonFetch, current.href], {
        encoding: "buffer",
        maxBuffer: 3_200_000,
        timeout: remaining,
        signal,
      }));
      } catch (fallbackError) {
        // Only this child's owned cancellation/timer proves a local timeout.
        const failure = fallbackError as { code?: string; cause?: unknown; killed?: boolean; signal?: string };
        if (failure.code === "ABORT_ERR" && failure.cause === signal.reason && signal.aborted) throw transportFailure(fallbackError, signal);
        if (failure.killed === true && failure.signal === "SIGTERM" && performance.now() >= deadline) throw new SourceFailure("SOURCE_TIMEOUT", "source request exceeded its local deadline");
        throw new SourceFailure("SOURCE_CHECK_FAILED", "source fallback failed without a verified transient cause");
      }
      if (signal.aborted || performance.now() >= deadline) throw new SourceFailure("SOURCE_TIMEOUT", "source request exceeded its local deadline");
      return { data: stdout, finalUrl: current };
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error(`HTTP ${response.status} redirect without location`);
      await response.body?.cancel();
      route = await checkUrl(new URL(location, current));
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new SourceFailure([429, 502, 503, 504].includes(response.status) ? "SOURCE_HTTP_TRANSIENT" : "SOURCE_HTTP_REJECTED", `HTTP ${response.status}`);
    }
    const declaredLength = Number(response.headers.get("content-length") || "0");
    if (declaredLength > 3_000_000) throw new Error("source response is too large");
    const reader = response.body?.getReader();
    if (!reader) throw new Error("source response has no body");
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) break;
        size += chunk.value.byteLength;
        if (size > 3_000_000) {
          await reader.cancel();
          throw new Error("source response is too large");
        }
        chunks.push(chunk.value);
      }
    } catch (error) {
      if (error instanceof Error && error.message === "source response is too large") throw error;
      throw transportFailure(error, signal);
    } finally {
      reader.releaseLock();
    }
    return { data: Buffer.concat(chunks), finalUrl: current };
  }
  throw new Error("source redirected too many times");
}

function findVisibleDate(visible: string, date: string): string | null {
  return sourceDateVariants(date).find((variant) => {
    const escaped = variant.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?<!\\d)${escaped}(?!\\d)`, "u").test(visible);
  }) || null;
}

type IndexNode = {
  nodeName: string;
  value?: string;
  attrs?: Array<{ name: string; value: string }>;
  childNodes?: IndexNode[];
};

function indexNodeIsHidden(node: IndexNode): boolean {
  const attrs = Object.fromEntries((node.attrs || []).map((attr) => [attr.name, attr.value]));
  return ["script", "style", "template", "noscript", "head"].includes(node.nodeName)
    || "hidden" in attrs || attrs["aria-hidden"] === "true"
    || /(?:display\s*:\s*none|visibility\s*:\s*hidden)/i.test(attrs.style || "");
}

function visibleIndexText(node: IndexNode): string {
  if (indexNodeIsHidden(node)) return "";
  return node.nodeName === "#text" ? node.value || "" : (node.childNodes || []).map(visibleIndexText).join(" ");
}

function findPdfIndexDate(html: string, indexUrl: URL, pdfUrl: URL, date: string): string | null {
  const document = parseHtml(html);
  // Relative links must have their ordinary page URL meaning. A base element
  // changes that meaning; fail closed instead of accepting a misleading anchor.
  function containsBase(node: IndexNode): boolean {
    return node.nodeName === "base" || (node.childNodes || []).some(containsBase);
  }
  if (containsBase(document)) return null;
  const target = new URL(pdfUrl);
  target.hash = "";
  function walk(node: IndexNode): string | null {
    if (indexNodeIsHidden(node)) return null;
    if (node.nodeName === "a") {
      const href = node.attrs?.find((attr) => attr.name === "href")?.value;
      if (href) {
        try {
          const linked = new URL(href, indexUrl);
          linked.hash = "";
          if (linked.href === target.href) {
            const matched = findVisibleDate(visibleIndexText(node).replace(/\s+/g, " "), date);
            if (matched) return matched;
          }
        } catch { /* An invalid link cannot establish publication evidence. */ }
      }
    }
    for (const child of node.childNodes || []) {
      const matched = walk(child);
      if (matched) return matched;
    }
    return null;
  }
  return walk(document);
}

async function extractSourcePdf(data: Buffer): Promise<string> {
  // Isolate untrusted PDF parsing so the CPU, heap, output and wall time are bounded.
  const extraction = execFileAsync(process.execPath, [
    "--max-old-space-size=192",
    fileURLToPath(new URL("../../scripts/extractSourcePdf.mjs", import.meta.url)),
  ], { encoding: "utf8", timeout: 15_000, maxBuffer: 3_000_000 });
  extraction.child.stdin?.on("error", () => { /* The subprocess result below reports failure. */ });
  extraction.child.stdin?.end(data);
  try {
    const { stdout } = await extraction;
    if (!stdout.trim()) throw new Error("PDF contains no extractable text");
    return stdout;
  } catch {
    throw new Error("PDF extraction failed (missing parser, invalid PDF, or extraction limit)");
  }
}

function safeSourceFailure(error: unknown): { error: string; error_code: string } {
  if (error instanceof SourceFailure) return { error: error.message, error_code: error.code };
  if (typedSourceNetwork(error)) return { error: "source transport failed with a recognized network code", error_code: "SOURCE_NETWORK_TRANSIENT" };
  const message = error instanceof Error ? error.message : "";
  const safe = new Set([
    "visible source date does not match published_at", "publication index must link the exact PDF with the claimed date in visible anchor text",
    "PDF and publication index must have the same origin, including redirects", "a publication index is only allowed for official PDF sources",
    "PDF source does not contain a PDF document", "PDF extraction failed (missing parser, invalid PDF, or extraction limit)", "source response is too large", "source response has no body",
    "source redirected too many times", "public DNS recovery failed", "public DNS recovery did not return a safe public IPv4 answer",
    "source URL must be public HTTPS without embedded credentials", "source URL contains a sensitive query parameter",
    "source URL uses a non-standard port", "source URL targets a local host", "source URL targets a private address", "source hostname resolves to a private address",
  ]);
  return { error: safe.has(message) ? message : "source verification failed",
    error_code: message === "visible source date does not match published_at" ? "VISIBLE_DATE_MISMATCH" : "SOURCE_CHECK_FAILED" };
}

export async function verifyCrossborderV2Sources(
  brief: CrossborderV2Brief,
  fetchImpl: typeof fetch = fetch,
  options: { timeoutMs?: number } = {},
): Promise<CrossborderSourceCheck[]> {
  const checks: CrossborderSourceCheck[] = [];
  for (const signal of brief.signals) {
    for (const evidence of signal.evidence) {
      let matchedMarkers: string[] = [];
      let dateSourceUrl: string | undefined;
      try {
        const dateIndex = evidence.published_at_source_url;
        if (dateIndex && evidence.source_type !== "official") throw new Error("a publication index is only allowed for official PDF sources");
        const { data, finalUrl } = await fetchPublicSource(evidence.url, fetchImpl, dateIndex ? new URL(evidence.url).origin : undefined, options.timeoutMs);
        const isPdf = data.subarray(0, 5).toString("ascii") === "%PDF-";
        if (!isPdf && (dateIndex || /\.pdf$/i.test(finalUrl.pathname))) throw new Error("PDF source does not contain a PDF document");
        const visible = isPdf ? await extractSourcePdf(data) : decodeHtmlEntities(data.toString("utf8"))
          .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ");
        let matchedDate = findVisibleDate(visible, evidence.published_at);
        if (dateIndex) {
          const index = await fetchPublicSource(dateIndex, fetchImpl, finalUrl.origin, options.timeoutMs);
          matchedDate = findPdfIndexDate(index.data.toString("utf8"), index.finalUrl, finalUrl, evidence.published_at);
          if (!matchedDate) throw new Error("publication index must link the exact PDF with the claimed date in visible anchor text");
          dateSourceUrl = redactSourceUrl(index.finalUrl.href);
        }
        const numericText = [
          ...signal.numbers.filter((item) => !/(?:\d{4}[-/.年]\d{1,2}|月|日|时间)/.test(item)),
          signal.money_impact,
        ].join(" ")
          .replace(/\d{4}[-/.年]\d{1,2}(?:[-/.月]\d{1,2})?(?:日|号)?(?:\s*\d{1,2}:\d{2})?/g, " ")
          .replace(/\d{1,2}月\d{1,2}日/g, " ")
          .replace(/\d{1,2}月/g, " ")
          .replace(/\d{1,2}日/g, " ");
        const allNumbers = [...numericText.matchAll(/\d+(?:[.,]\d+)?/g)]
          .map((match) => match[0].replace(/[.,]/g, ""))
          .filter((value) => !/^0+$/.test(value));
        const nonYearNumbers = allNumbers.filter((value) => {
          if (!/^\d{4}$/.test(value)) return true;
          const year = Number(value);
          return year < 1900 || year > 2099;
        });
        const numbers = nonYearNumbers.sort((a, b) => b.length - a.length);
        const numericVisible = normalizedDigits(visible);
        const matchedNumber = numbers.find((value) => numericVisible.includes(value)) || null;
        const normalizedVisible = normalizeProofText(visible);
        matchedMarkers = evidence.markers.filter((marker) => normalizedVisible.includes(normalizeProofText(marker)));
        if (!matchedDate) throw new Error("visible source date does not match published_at");
        if (matchedMarkers.length !== evidence.markers.length) {
          checks.push({
            url: redactSourceUrl(evidence.url),
            ok: false,
            matched_number: matchedNumber,
            matched_date: matchedDate,
            matched_markers: matchedMarkers,
            ...(dateSourceUrl ? { date_source_url: dateSourceUrl } : {}),
            error_code: "EVIDENCE_MARKER_MISSING",
            error: `source page is missing ${evidence.markers.length - matchedMarkers.length} required evidence marker(s)`,
          });
          continue;
        }
        checks.push({
          url: redactSourceUrl(evidence.url),
          ok: true,
          matched_number: matchedNumber,
          matched_date: matchedDate,
          matched_markers: matchedMarkers,
          ...(dateSourceUrl ? { date_source_url: dateSourceUrl } : {}),
        });
      } catch (error) {
        checks.push({
          url: redactSourceUrl(evidence.url),
          ok: false,
          matched_number: null,
          matched_date: null,
          matched_markers: matchedMarkers,
          ...(dateSourceUrl ? { date_source_url: dateSourceUrl } : {}),
          ...safeSourceFailure(error),
        });
      }
    }
  }
  return checks;
}

export function validateCrossborderV2Brief(input: unknown, checkedAt = new Date().toISOString()): {
  brief?: CrossborderV2Brief;
  report: CrossborderV2ValidationReport;
} {
  const parsed = crossborderV2BriefSchema.safeParse(input);
  if (!parsed.success) {
    return {
      report: {
        date: z.object({ date: z.string() }).safeParse(input).data?.date || "unknown",
        content_valid: false,
        send_allowed: false,
        target: "dingtalk_group",
        signal_count: Array.isArray((input as { signals?: unknown })?.signals) ? (input as { signals: unknown[] }).signals.length : 0,
        us_first: false,
        region_priority_valid: false,
        estimated_seconds: { a: 0, b: 0 },
        automated_blockers: parsed.error.issues.map((issue) => `schema:${issue.path.join(".")}:${issue.message}`),
        checked_at: checkedAt,
      },
    };
  }

  const brief = parsed.data;
  const scripts = renderCrossborderV2Scripts(brief);
  const estimatedA = speechSeconds(scripts.a);
  const estimatedB = speechSeconds(scripts.b);
  const blockers: string[] = [];
  const usFirst = brief.signals[0]?.region === "us";
  const hasUsSignal = brief.signals.some((signal) => signal.region === "us");
  const regionRank: Record<z.infer<typeof crossborderV2RegionSchema>, number> = {
    us: 0,
    mexico: 1,
    europe: 2,
    other: 3,
  };
  const regionPriorityValid = brief.signals.every((signal, index, signals) => {
    if (index === 0) return true;
    return regionRank[signal.region] >= regionRank[signals[index - 1]!.region];
  }) && (!hasUsSignal || usFirst);
  const marketSignalMaxHours = brief.coverage.searched_window_hours;

  if (!brief.title.includes(expectedTitleDate(brief.date))) blockers.push("brief:title_date_mismatch");
  if (dateInShanghai(brief.generated_at) !== brief.date) blockers.push("brief:generated_at_date_mismatch");
  const expectedSendAt = new Date(`${brief.date}T16:00:00+08:00`).getTime();
  if (new Date(brief.publication.proposed_send_at).getTime() !== expectedSendAt) {
    blockers.push("brief:proposed_send_at_mismatch");
  }
  if (brief.date >= "2026-11-03" && brief.publication.target !== "dingtalk_group") {
    blockers.push("brief:delivery_target_must_be_group");
  }
  if (hasUsSignal && !usFirst) blockers.push("signals:first_must_be_us");
  if (!regionPriorityValid) blockers.push("signals:region_priority_invalid");
  if (brief.signals.some((signal) => signal.region === "other")) blockers.push("signals:unsupported_other_region");
  if (!hasUsSignal && !brief.risk_notes.some((note) => /美国.*(?:无|没有|不足).*(?:合格|75分|信号)/u.test(note))) {
    blockers.push("signals:no_us_reason_missing");
  }
  if (new Date(checkedAt).getTime() < new Date(brief.generated_at).getTime()) blockers.push("review:checked_at_before_generated_at");

  const editorial = brief.editorial;
  const selectedCandidates = editorial.candidates.filter((candidate) => candidate.decision === "selected");
  if (selectedCandidates.length !== brief.signals.length) {
    blockers.push("editorial:selected_candidate_count_mismatch");
  }
  const minimumSelectedScore = Math.min(...selectedCandidates.map((candidate) => candidate.score.total), 101);
  if (minimumSelectedScore < 75) blockers.push("editorial:selected_candidate_below_75");
  const signalTitles = new Set(brief.signals.map((signal) => signal.title.trim().toLowerCase()));
  for (const candidate of selectedCandidates) {
    if (!signalTitles.has(candidate.title.trim().toLowerCase())) blockers.push("editorial:selected_candidate_missing_signal");
  }
  if (editorial.candidates.some((candidate) => candidate.decision === "rejected" && !candidate.reason.trim())) {
    blockers.push("editorial:rejected_candidate_reason_missing");
  }
  if (editorial.candidates.filter((candidate) => candidate.decision === "selected").some((candidate) => candidate.reason.trim().length === 0)) {
    blockers.push("editorial:selected_candidate_reason_missing");
  }

  for (const [index, signal] of brief.signals.entries()) {
    if (signal.unverified) blockers.push(`signal:${index}:unverified_claim_in_core_three`);
    if (signal.confidence_label !== "high") blockers.push(`signal:${index}:confidence_not_high`);
    if (!signal.numbers.every((number) => /\d/.test(number))) blockers.push(`signal:${index}:number_without_digit`);
    if (!containsMoney(signal.money_impact) || !containsMoney(signal.calculation.result)) {
      blockers.push(`signal:${index}:money_impact_not_quantified`);
    }
    if (/(待定|暂不确定|TBD)/i.test(signal.effective_at)) blockers.push(`signal:${index}:effective_date_not_specific`);
    if (!/\d{4}\s*(?:[-/.年]\s*\d{1,2}\s*[-/.月]\s*\d{1,2}|\s*(?:年|[-/.])\s*\d{1,2}\s*(?:月|[-/.])?\s*\d{1,2})/.test(signal.effective_at)) {
      blockers.push(`signal:${index}:effective_date_unparseable`);
    }

    const roles = new Set(signal.evidence.flatMap((evidence) => evidence.roles));
    if (!roles.has("market_signal") && !roles.has("seller_signal")) blockers.push(`signal:${index}:missing_current_signal`);
    if (!roles.has("fact_basis")) blockers.push(`signal:${index}:missing_fact_basis`);

    for (const [evidenceIndex, evidence] of signal.evidence.entries()) {
      if (dateInShanghai(evidence.checked_at) !== brief.date) {
        blockers.push(`signal:${index}:evidence:${evidenceIndex}:checked_at_date_mismatch`);
      }
      if (evidence.roles.includes("fact_basis") && evidence.source_type === "seller_forum") {
        blockers.push(`signal:${index}:evidence:${evidenceIndex}:fact_basis_source_too_weak`);
      }
      if (evidence.roles.includes("market_signal")) {
        const publishedAt = new Date(`${evidence.published_at}T12:00:00Z`).getTime();
        const ageHours = (new Date(brief.generated_at).getTime() - publishedAt) / 3_600_000;
        if (!Number.isFinite(ageHours) || ageHours < -12) {
          blockers.push(`signal:${index}:evidence:${evidenceIndex}:market_signal_from_future`);
        } else if (ageHours > marketSignalMaxHours) {
          const [, month, day] = brief.date.split("-").map(Number);
          const effectiveToday = signal.effective_at.includes(brief.date)
            || signal.effective_at.includes(`${month}月${day}日`);
          if (!effectiveToday) {
            blockers.push(`signal:${index}:evidence:${evidenceIndex}:market_signal_older_than_${marketSignalMaxHours}_hours`);
          }
        }
      }
    }
  }

  if (new Set(brief.signals.map((signal) => signal.title.trim().toLowerCase())).size !== brief.signals.length) {
    blockers.push("signals:duplicate_title");
  }
  const seenUrls = new Set<string>();
  brief.signals.forEach((signal, signalIndex) => {
    signal.evidence.forEach((evidence, evidenceIndex) => {
      const normalizedUrl = normalizeEvidenceUrl(evidence.url);
      if (seenUrls.has(normalizedUrl)) blockers.push(`signal:${signalIndex}:evidence:${evidenceIndex}:duplicate_source_url`);
      seenUrls.add(normalizedUrl);
    });
  });

  if (speechSeconds(brief.hooks.a) < 1 || speechSeconds(brief.hooks.a) > 3.2) blockers.push("hooks:a_not_1_to_3_seconds");
  if (speechSeconds(brief.hooks.b) < 1 || speechSeconds(brief.hooks.b) > 3.2) blockers.push("hooks:b_not_1_to_3_seconds");
  if (brief.hooks.a.trim() === brief.hooks.b.trim()) blockers.push("hooks:must_differ");
  if (/^(今天有新闻|今天看三件事|跨境卖家注意)[。！!]?$/u.test(brief.hooks.a.trim())) blockers.push("hooks:a_too_generic");
  if (/^(今天有新闻|今天看三件事|跨境卖家注意)[。！!]?$/u.test(brief.hooks.b.trim())) blockers.push("hooks:b_too_generic");
  const bodyCount = brief.signals.length;
  const expectedBodyOpen = bodyCount === 1
    ? "跨境卖家注意……今天老王只讲一件事。"
    : `跨境卖家注意……今天老王带你看${bodyCount === 2 ? "两" : "三"}件事。`;
  const firstSentence = brief.voiceover_body.split(/[。！？\n]/, 1)[0]?.trim() || "";
  const decisionFirstFormat = brief.date >= "2026-11-17";
  const directInsightOpen = bodyCount === 1
    && firstSentence.length >= 8
    && firstSentence.length <= 80
    && (
      (
        /(?:美国|USPS|Amazon|TikTok|eBay|墨西哥|欧盟|欧洲)/iu.test(firstSentence)
        && /\d/u.test(firstSentence)
        && /(?:调价|调整|更新|截止|生效|变化|费用|费率|关税)/u.test(firstSentence)
        && /(?:账|利润|成本|收入|资格|风险|损失|售价|履约|发货|流量)/u.test(firstSentence)
      ) || (
        decisionFirstFormat
        && /(?:工厂|原材料|采购|船期|航线|港口|海运|海外仓|买家|客户|节假日|平台活动)/u.test(firstSentence)
        && /(?:报价|交期|断货|交付|缺货|滞销|补货|压货|利润|成本|运费|上架|账期|现金流)/u.test(firstSentence)
      )
    );
  if (!brief.voiceover_body.startsWith(expectedBodyOpen) && !directInsightOpen) {
    blockers.push("voiceover:missing_informative_body_open");
  }
  const expectedEnding = decisionFirstFormat
    ? "点头像私信领取，完整海外仓操作流程和报价表明细"
    : "我是老王，跨境生意，先算利润，再谈爆单。";
  if (!brief.voiceover_body.endsWith(expectedEnding)) {
    blockers.push("voiceover:missing_fixed_ending");
  }
  for (const marker of ["第一", "第二", "第三"].slice(0, decisionFirstFormat && bodyCount === 1 ? 0 : bodyCount)) {
    if (!brief.voiceover_body.includes(marker)) blockers.push(`voiceover:missing_${marker}`);
  }
  if (hasMarkupOrLink(scripts.a) || hasMarkupOrLink(scripts.b)) blockers.push("voiceover:contains_markup_or_link");
  if (/(镜头|画面|字幕|转场|B-roll)/i.test(scripts.a) || /(镜头|画面|字幕|转场|B-roll)/i.test(scripts.b)) {
    blockers.push("voiceover:contains_camera_direction");
  }
  for (const phrase of ["流量不等于利润", "某一段降价不代表全链路便宜", "大家要注意成本"]) {
    if (brief.voiceover_body.includes(phrase)) blockers.push(`voiceover:forbidden_filler:${phrase}`);
  }
  brief.signals.forEach((signal, index) => {
    const distinctiveNumbers = `${signal.numbers.join(" ")} ${signal.money_impact}`.match(/\d{2,}/g) || [];
    if (distinctiveNumbers.length > 0 && !distinctiveNumbers.some((value) => brief.voiceover_body.includes(value))) {
      blockers.push(`voiceover:missing_signal_${index}_core_number`);
    }
  });
  if (estimatedA < 90 || estimatedA > 120) blockers.push(`voiceover:a_estimated_${estimatedA}_seconds`);
  if (estimatedB < 90 || estimatedB > 120) blockers.push(`voiceover:b_estimated_${estimatedB}_seconds`);
  if (brief.unverified_claims.length > 0 && !brief.risk_notes.some((note) => /未经证实|爆料|未证实/.test(note))) {
    blockers.push("risk:unverified_claims_not_separated");
  }

  return {
    brief,
    report: {
      date: brief.date,
      content_valid: blockers.length === 0,
      send_allowed: blockers.length === 0,
      target: brief.publication.target,
      signal_count: brief.signals.length,
      us_first: usFirst,
      region_priority_valid: regionPriorityValid,
      estimated_seconds: { a: estimatedA, b: estimatedB },
      automated_blockers: blockers,
      checked_at: checkedAt,
    },
  };
}

export function renderCrossborderV2Markdown(brief: CrossborderV2Brief): string {
  const scripts = renderCrossborderV2Scripts(brief);
  const lines = [
    `# 跨境早知道 V4｜${expectedTitleDate(brief.date)}`,
    "",
    brief.summary,
    `搜索窗口：${brief.coverage.searched_window_hours} 小时。${brief.coverage.notes}`,
    "",
    "## 候选筛选",
    "",
    `主题：${brief.editorial.theme}`,
    "",
  ];
  // DingTalk group messages omit Markdown tables. Keep each candidate in plain paragraphs.
  brief.editorial.candidates.forEach((candidate, index) => {
    lines.push(`${index + 1}. ${candidate.title}`);
    lines.push(`${crossborderV2RegionLabels[candidate.region]}｜${candidate.published_at}｜${candidate.score.total}分｜${candidate.decision === "selected" ? "入选" : "淘汰"}`);
    lines.push(`理由：${candidate.reason}`);
    lines.push(`来源：${candidate.source_url}`);
    lines.push("");
  });
  lines.push("");
  lines.push("## 今日主稿", "");
  brief.signals.forEach((signal, index) => {
    lines.push(`### ${index + 1}. ${crossborderV2RegionLabels[signal.region]}｜${signal.title}`);
    lines.push(`发生什么：${signal.what_happened}`);
    lines.push(`具体数字：${signal.numbers.join("；")}`);
    lines.push(`生效时间：${signal.effective_at}`);
    lines.push(`影响卖家：${signal.affected_sellers}`);
    lines.push(`钱怎么变：${signal.money_impact}`);
    lines.push(`算账：${[
      signal.calculation.basis,
      signal.calculation.formula,
      signal.calculation.result,
    ].map(withoutTrailingPunctuation).join("；")}。`);
    lines.push(`可执行动作：${signal.action}`);
    lines.push(`核实来源：${signal.evidence.map((evidence) => `[${evidence.title}](${evidence.url})`).join("、")}`);
    lines.push("");
  });

  lines.push("## A/B 黄金3秒", "");
  lines.push(`A版：${brief.hooks.a}`);
  lines.push(`B版：${brief.hooks.b}`);
  lines.push("");
  lines.push("## HeyGen 纯文本口播稿", "");
  lines.push("以下为采用B钩子的完整录制稿，A/B正文本身完全一致。");
  lines.push("");
  lines.push(scripts.b);
  lines.push("");

  if (brief.unverified_claims.length > 0) {
    lines.push("## 未证实信息｜不进入主稿", "");
    for (const claim of brief.unverified_claims) {
      lines.push(`- [${claim.source}](${claim.source_url})：${claim.claim}；未证实原因：${claim.why_unverified}`);
    }
    lines.push("");
  }

  lines.push("## 核实来源与风险说明", "");
  brief.risk_notes.forEach((note) => lines.push(`- ${note}`));
  lines.push("");
  lines.push(brief.date >= "2026-11-17" ? "老王跨境早知道｜当期口播稿，供审阅。" : "老王跨境早知道｜每日 16:00 生成，供审阅。");
  return lines.join("\n");
}

function readArg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function main(): Promise<void> {
  const file = readArg("--file");
  if (!file) throw new Error("Usage: npm run codex:seller-brief:build -- --file <brief.json>");
  const absoluteFile = path.resolve(file);
  const input = JSON.parse(await readFile(absoluteFile, "utf8")) as unknown;
  if (typeof input === "object" && input !== null && (input as { format_version?: unknown }).format_version === "v2") {
    const { brief, report } = validateCrossborderV2Brief(input);
    const outputDir = path.dirname(absoluteFile);
    const reviewStem = path.join(outputDir, path.basename(absoluteFile).replace(/\.json$/i, ""));
    await mkdir(path.dirname(absoluteFile), { recursive: true });
    await writeFile(`${reviewStem}.review.json`, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    if (!brief || !report.content_valid) {
      throw new Error(`Crossborder V2 validation failed: ${report.automated_blockers.join(", ")}`);
    }
    const outputStem = path.join(outputDir, brief.date);
    const scripts = renderCrossborderV2Scripts(brief);
    await writeFile(`${outputStem}.crossborder-v2.md`, `${renderCrossborderV2Markdown(brief)}\n`, "utf8");
    await writeFile(`${outputStem}.heygen.txt`, `${scripts.b}\n`, "utf8");
    await writeFile(`${outputStem}.heygen-a.txt`, `${scripts.a}\n`, "utf8");
    await writeFile(`${outputStem}.heygen-b.txt`, `${scripts.b}\n`, "utf8");
    console.log(`[crossborder-v2] content_valid=true; date=${brief.date}; estimated_seconds=${report.estimated_seconds.a}/${report.estimated_seconds.b}`);
    return;
  }
  const { brief, report } = validateSellerProblemBrief(input);
  const stem = absoluteFile.replace(/\.json$/i, "");
  await mkdir(path.dirname(absoluteFile), { recursive: true });
  await writeFile(`${stem}.review.json`, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  if (!brief || !report.content_valid) {
    throw new Error(`Seller-problem brief validation failed: ${report.automated_blockers.join(", ")}`);
  }
  await writeFile(`${stem}.livestream-ready.md`, `${renderSellerProblemMarkdown(brief)}\n`, "utf8");
  console.log(`[codex:seller-brief] content_valid=true; send_allowed=false; date=${brief.date}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : "Seller-problem brief build failed");
    process.exit(1);
  });
}
