import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, openSync, closeSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const roles = ['collection_draft', 'fact_review', 'business_review', 'content_final', 'complex_exception'];
const efforts = new Set(['low', 'medium', 'high', 'xhigh', 'max', 'ultra']);
const reasons = new Set(['tariff_regulation', 'source_conflict', 'complex_fault', 'content_final', 'other']);
const statePath = cwd => path.join(cwd, 'data', 'codex-shadow', 'crossborder-model-trial.json');
const read = file => existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
const number = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
const count = value => Number.isInteger(value) && value >= 0 ? value : null;
const boolean = value => typeof value === 'boolean' ? value : null;
const model = value => typeof value === 'string' && /^gpt-[a-z0-9.-]{1,60}$/.test(value) ? value : null;
const effort = value => efforts.has(value) ? value : null;
function iso(value) { return typeof value === 'string' && /^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(value) && Number.isFinite(Date.parse(value)) ? value : null; }
function write(file, value) {
  mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  writeFileSync(temporary, JSON.stringify(value, null, 2) + '\n');
  renameSync(temporary, file);
}
function locked(cwd, action) {
  const file = path.join(cwd, 'logs', 'automation', '.crossborder-model-trial.lock');
  mkdirSync(path.dirname(file), { recursive: true });
  const end = performance.now() + 5000;
  let descriptor;
  while (descriptor === undefined) {
    try { descriptor = openSync(file, 'wx', 0o600); }
    catch (error) {
      if (error.code !== 'EEXIST' || performance.now() >= end) throw new Error('Model trial state is locked; retry this read-only measurement later');
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
    }
  }
  try { return action(); } finally { closeSync(descriptor); unlinkSync(file); }
}
function initialize(cwd) {
  const file = statePath(cwd);
  const existing = read(file);
  if (existing) {
    if (existing.schema_version !== 1 || existing.start_date !== '2026-12-01' || !Array.isArray(existing.entries)) throw new Error('Invalid existing model trial state');
    return existing;
  }
  const trial = { schema_version: 1, start_date: '2026-12-01', target_periods: 5,
    policy: { model: 'gpt-6.2-sol', default_effort: 'medium', content_final_effort: 'high', complex_exception_effort: 'high' },
    configuration_evidence: null, expected_dates: ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'],
    missing_dates: ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'], overdue_missing_dates: [], entries: [], evaluation_ready: false, evaluation: null };
  write(file, trial);
  return trial;
}
function refresh(trial, now) {
  trial.missing_dates = trial.expected_dates.filter(date => !trial.entries.some(entry => entry.date === date));
  trial.overdue_missing_dates = trial.missing_dates.filter(date => now.getTime() > Date.parse(`${date}T16:30:00+08:00`));
  trial.evaluation_ready = trial.entries.length === 5 && trial.missing_dates.length === 0 && trial.entries.every(entry => entry.terminal === true);
  trial.last_checked_at = now.toISOString();
  return trial;
}
export function initializeModelTrial(cwd = process.cwd(), now = new Date()) {
  return locked(cwd, () => { const trial = refresh(initialize(cwd), now); write(statePath(cwd), trial); return trial; });
}
export function recordModelTrial({ cwd = process.cwd(), date, now = new Date() }) {
  return locked(cwd, () => recordUnlocked({ cwd, date, now }));
}
function recordUnlocked({ cwd, date, now }) {
  const trial = initialize(cwd);
  if (!/^\d{4}-\d\d-\d\d$/.test(date || '') || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) throw new Error('Invalid trial date');
  if (date < trial.start_date) throw new Error('Trial date precedes start date');
  if (!trial.expected_dates.includes(date)) throw new Error('Date is outside the five periods planned for this trial');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  if (date > today) throw new Error('Future production periods cannot be measured');
  if (!trial.entries.some(entry => entry.date === date) && trial.entries.length >= 5) throw new Error('Trial already contains five periods');
  const directory = path.join(cwd, 'data', 'codex-shadow', `${date}.crossborder-v4`);
  const evidence = read(path.join(directory, '17-model-evidence.json'));
  const started = iso(evidence?.production_started_at);
  if (!started || new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(started)) !== date || Date.parse(started) > now.getTime()) throw new Error('Actual dated production evidence is required');
  const dated = filename => { const value = read(path.join(directory, filename)); return value?.date === date ? value : null; };
  const delivery = dated('07-delivery.json');
  const verification = dated('08-verification.json');
  const readback = dated('10-delivery-check.json');
  const actualStamp = value => {
    const stamp = iso(value);
    return stamp && Date.parse(stamp) >= Date.parse(started) && Date.parse(stamp) <= now.getTime() ? stamp : null;
  };
  const frozen = actualStamp(delivery?.frozen_at ?? verification?.freeze?.frozen_at);
  const delivered = actualStamp(delivery?.delivered_at);
  const attempted = actualStamp(delivery?.attempted_at);
  const target = Date.parse(`${date}T16:00:00+08:00`);
  const deliveryDelta = delivered ? (Date.parse(delivered) - target) / 1000 : null;
  const complete = readback?.complete === true && readback?.has_more === false;
  const matches = count(readback?.unique_title_matches);
  const status = new Set(['READY', 'WAITING_UNTIL_16_00', 'ATTEMPTED', 'DELIVERED', 'READ', 'UNREAD', 'BLOCKED', 'BLOCKED_PRE_SEND', 'BLOCKED_POST_SEND', 'ATTEMPTED_UNCONFIRMED', 'READBACK_FAILED', 'FAILED']).has(delivery?.status) ? delivery.status : null;
  const startWindow = iso(readback?.readback_window_start ?? readback?.readback_start);
  const endWindow = iso(readback?.readback_window_end ?? readback?.readback_end);
  const knownWindow = startWindow && endWindow && Date.parse(endWindow) >= Date.parse(startWindow);
  const directReadback = readback?.all_ok === false ? false : complete ? boolean(readback?.all_ok) : null;
  const fullReadback = directReadback === null && (delivery?.readback_all_ok === false || verification?.readback_all_ok === false) ? false : directReadback;
  const terminal = ['BLOCKED', 'BLOCKED_PRE_SEND', 'BLOCKED_POST_SEND', 'ATTEMPTED_UNCONFIRMED', 'READBACK_FAILED', 'FAILED'].includes(status)
    || (['DELIVERED', 'READ', 'UNREAD'].includes(status) && fullReadback !== null);
  const sourceFailure = delivery?.failure_stage ? delivery : verification?.delivery_failure;
  const sourceFailedAt = iso(sourceFailure?.checked_at);
  const sourcePassedAt = iso(verification?.source?.checked_at);
  const terminalSourceFailure = !['DELIVERED', 'READ', 'UNREAD'].includes(status)
    && sourceFailure?.failure_stage === 'source_check'
    && (!sourcePassedAt || !sourceFailedAt || Date.parse(sourceFailedAt) >= Date.parse(sourcePassedAt));
  const sourceOkay = terminalSourceFailure ? false : boolean(verification?.source?.all_ok);
  const actors = Array.isArray(evidence.actors) ? evidence.actors : [];
  const usage = evidence.usage?.evidence_source === 'platform_metadata' ? evidence.usage : {};
  const measurement = {
    schema_version: 1, date, recorded_at: now.toISOString(), production_started_at: started, period_terminal: terminal,
    models: roles.flatMap(role => {
      const matches = actors.filter(value => value?.role === role);
      return (matches.length ? matches : [{}]).map(actor => {
      const observed = actor.evidence_source === 'platform_metadata';
      return { role, requested_model: model(actor.requested_model), requested_effort: effort(actor.requested_effort),
        observed_model: observed ? model(actor.observed_model) : null, observed_effort: observed ? effort(actor.observed_effort) : null,
        observation_source: observed ? 'platform_metadata' : 'unavailable' };
      });
    }),
    usage: { evidence_source: evidence.usage?.evidence_source === 'platform_metadata' ? 'platform_metadata' : 'unavailable',
      input_tokens: number(usage.input_tokens), output_tokens: number(usage.output_tokens), total_tokens: number(usage.total_tokens),
      subscription_quota_before: number(usage.subscription_quota_before), subscription_quota_after: number(usage.subscription_quota_after),
      quota_unit: ['requests', 'tokens', 'percent'].includes(usage.quota_unit) ? usage.quota_unit : null,
      actual_cost: number(usage.actual_cost), cost_currency: ['USD', 'CNY', 'EUR'].includes(usage.cost_currency) ? usage.cost_currency : null },
    stability: { frozen_at: frozen, freeze_before_16_30: frozen ? Date.parse(frozen) <= Date.parse(`${date}T16:30:00+08:00`) : null,
      delivery_status: status, attempted_at: attempted, delivered_at: delivered, delivery_delta_seconds: deliveryDelta,
      delivery_delay_seconds: deliveryDelta === null ? null : Math.max(0, deliveryDelta),
      sent_before_16_00: attempted ? Date.parse(attempted) < target : null,
      full_readback: fullReadback, readback_window_start: startWindow, readback_window_end: endWindow, duplicate_scope: 'readback_window',
      duplicate_message_count: complete && knownWindow && matches !== null ? Math.max(0, matches - 1) : null,
      source_all_ok: sourceOkay, source_check_scope: 'latest_attempt_when_evidenced', dry_run_passed: verification?.dry_run === 'PASS' ? true : verification?.dry_run === 'FAILED' ? false : null },
    rework_count: count(evidence.rework_count),
    upgrades: Array.isArray(evidence.upgrades) ? evidence.upgrades.slice(0, 20).map(value => ({
      role: roles.includes(value?.role) ? value.role : null, reason: reasons.has(value?.reason) ? value.reason : null,
      requested_effort: effort(value?.requested_effort), observed_effort: value?.evidence_source === 'platform_metadata' ? effort(value?.observed_effort) : null })) : null,
    evidence_files: ['07-delivery.json', '08-verification.json', '10-delivery-check.json', '17-model-evidence.json'].flatMap(file => {
      const full = path.join(directory, file); return existsSync(full) ? [{ file, sha256: createHash('sha256').update(readFileSync(full)).digest('hex') }] : [];
    }),
    limitations: 'Unknown means null. Requested settings do not prove runtime settings. Platform tokens do not measure subscription quota; API prices are not used. Five recorded periods permit an assessment, not automatic policy changes.'
  };
  write(path.join(directory, '18-model-measurement.json'), measurement);
  trial.entries = [...trial.entries.filter(entry => entry.date !== date), { date,
    evidence: `data/codex-shadow/${date}.crossborder-v4/18-model-measurement.json`,
    delivery_status: status, terminal }].sort((a, b) => a.date.localeCompare(b.date));
  refresh(trial, now);
  write(statePath(cwd), trial);
  return measurement;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  try {
    if (process.argv.length === 3 && process.argv[2] === '--init') initializeModelTrial();
    else if (process.argv.length === 4 && process.argv[2] === '--date') recordModelTrial({ date: process.argv[3] });
    else throw new Error('Usage: node scripts/measureCrossborderModelTrial.mjs --init OR --date YYYY-MM-DD');
    console.log('Crossborder model trial evidence saved; no send or schedule operation performed');
  } catch { console.error('Crossborder model trial measurement failed; check dated evidence and trial bounds'); process.exitCode = 1; }
}
