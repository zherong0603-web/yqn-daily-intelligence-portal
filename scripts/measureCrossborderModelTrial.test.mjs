import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { spawn } from 'node:child_process';
import { recordModelTrial, initializeModelTrial } from './measureCrossborderModelTrial.mjs';
const dirs=[];
const temp=()=>{const d=mkdtempSync(path.join(tmpdir(),'yqn-model-trial-'));dirs.push(d);return d;};
const read=p=>JSON.parse(readFileSync(p,'utf8'));
function issue(cwd,date,files={}) {
 const d=path.join(cwd,'data','codex-shadow',`${date}.crossborder-v4`);mkdirSync(d,{recursive:true});
 for(const [file,value] of Object.entries(files))writeFileSync(path.join(d,file),JSON.stringify(value));
 return d;
}
afterEach(()=>{for(const d of dirs.splice(0))rmSync(d,{recursive:true,force:true});});
it('initializes zero measured periods without inventing a production run',()=>{
 const cwd=temp(); const trial=initializeModelTrial(cwd);
 expect(trial.entries).toEqual([]);expect(trial.target_periods).toBe(5);
 expect(existsSync(path.join(cwd,'data','codex-shadow','2026-12-01.crossborder-v4'))).toBe(false);
});
it('does not count missing production evidence, or backfill November',()=>{
 const cwd=temp();initializeModelTrial(cwd);
 expect(()=>recordModelTrial({cwd,date:'2026-12-01',now:new Date('2026-12-01T10:00:00Z')})).toThrow(/production evidence/);
 issue(cwd,'2026-11-30',{'17-model-evidence.json':{production_started_at:'2026-11-30T14:30:00+08:00'}});
 expect(()=>recordModelTrial({cwd,date:'2026-11-30',now:new Date('2026-12-01T10:00:00Z')})).toThrow(/start date/);
});
it('retains unknown actual model and quota instead of substituting requested settings or zero',()=>{
 const cwd=temp();initializeModelTrial(cwd);const d=issue(cwd,'2026-12-01',{'17-model-evidence.json':{
 production_started_at:'2026-12-01T14:30:00+08:00',actors:[{role:'fact_review',requested_model:'gpt-6.2-sol',requested_effort:'medium',observed_model:'gpt-6.2-sol',observed_effort:'medium',evidence_source:'tool_request'}],
 usage:{evidence_source:'unavailable',subscription_quota_before:0,input_tokens:123},raw_private:'DO_NOT_COPY'}});
 const m=recordModelTrial({cwd,date:'2026-12-01',now:new Date('2026-12-01T10:00:00Z')});
 expect(m.models[1]).toMatchObject({requested_model:'gpt-6.2-sol',observed_model:null,observed_effort:null});
 expect(m.usage.subscription_quota_before).toBe(null);expect(m.usage.input_tokens).toBe(null);
 expect(JSON.stringify(read(path.join(d,'18-model-measurement.json')))).not.toContain('DO_NOT_COPY');
});
it('records actual zero quota and real timestamps without treating a delivered receipt as full readback',()=>{
 const cwd=temp();initializeModelTrial(cwd);issue(cwd,'2026-12-01',{
 '17-model-evidence.json':{production_started_at:'2026-12-01T14:30:00+08:00',rework_count:0,usage:{evidence_source:'platform_metadata',subscription_quota_before:0,subscription_quota_after:0,quota_unit:'requests'},actors:[{role:'content_final',requested_model:'gpt-6.2-sol',requested_effort:'high',observed_model:'gpt-6.2-sol',observed_effort:'high',evidence_source:'platform_metadata'}]},
 '07-delivery.json':{date:'2026-12-01',status:'DELIVERED',frozen_at:'2026-12-01T15:20:00+08:00',delivered_at:'2026-12-01T16:02:05+08:00'},
 '10-delivery-check.json':{date:'2026-12-01',all_ok:false,complete:true,has_more:false,unique_title_matches:2,readback_window_start:'2026-12-01T16:02:00+08:00',readback_window_end:'2026-12-01T16:04:00+08:00'}});
 const m=recordModelTrial({cwd,date:'2026-12-01',now:new Date('2026-12-01T10:00:00Z')});
 expect(m.usage.subscription_quota_before).toBe(0);expect(m.rework_count).toBe(0);
 expect(m.stability).toMatchObject({delivery_delay_seconds:125,freeze_before_16_30:true,full_readback:false,duplicate_message_count:1});
 expect(m.models[3].observed_effort).toBe('high');
});
it('counts failures and duplicate calls once and only evaluates after five periods',()=>{
 const cwd=temp();initializeModelTrial(cwd);
 for(let day=1;day<=5;day++) {
  const date=`2026-12-0${day}`;issue(cwd,date,{'17-model-evidence.json':{production_started_at:`${date}T14:30:00+08:00`},'07-delivery.json':{date,status:'BLOCKED_PRE_SEND'}});
  recordModelTrial({cwd,date,now:new Date('2026-12-06T10:00:00Z')});recordModelTrial({cwd,date,now:new Date('2026-12-06T10:00:00Z')});
 }
 const t=read(path.join(cwd,'data','codex-shadow','crossborder-model-trial.json'));
 expect(t.entries).toHaveLength(5);expect(t.evaluation_ready).toBe(true);expect(t.entries.every(e=>e.delivery_status==='BLOCKED_PRE_SEND')).toBe(true);
 issue(cwd,'2026-12-06',{'17-model-evidence.json':{production_started_at:'2026-12-06T14:30:00+08:00'}});
 expect(()=>recordModelTrial({cwd,date:'2026-12-06',now:new Date('2026-12-06T10:00:00Z')})).toThrow(/five periods/);
});
it('does not infer zero duplicates from an incomplete readback or accept another date receipt',()=>{
 const cwd=temp();initializeModelTrial(cwd);issue(cwd,'2026-12-01',{'17-model-evidence.json':{production_started_at:'2026-12-01T14:30:00+08:00'},'07-delivery.json':{date:'2026-11-30',status:'DELIVERED',delivered_at:'2026-11-30T16:00:01+08:00'},'10-delivery-check.json':{date:'2026-12-01',complete:false,has_more:true,unique_title_matches:1}});
 const m=recordModelTrial({cwd,date:'2026-12-01',now:new Date('2026-12-01T10:00:00Z')});
 expect(m.stability.delivery_status).toBe(null);expect(m.stability.duplicate_message_count).toBe(null);expect(m.stability.full_readback).toBe(null);
});

it('uses the send attempt time for the 16:00 boundary even when receipt arrives later',()=>{
 const cwd=temp();initializeModelTrial(cwd);issue(cwd,'2026-12-01',{'17-model-evidence.json':{production_started_at:'2026-12-01T14:30:00+08:00'},'07-delivery.json':{date:'2026-12-01',status:'DELIVERED',attempted_at:'2026-12-01T15:59:50+08:00',delivered_at:'2026-12-01T16:01:00+08:00'}});
 const m=recordModelTrial({cwd,date:'2026-12-01',now:new Date('2026-12-01T10:00:00Z')});
 expect(m.stability.attempted_at).toBe('2026-12-01T15:59:50+08:00');expect(m.stability.sent_before_16_00).toBe(true);expect(m.usage.actual_cost).toBe(null);
});
it('waits for terminal results after five periods have started',()=>{
 const cwd=temp();initializeModelTrial(cwd);
 for(let day=1;day<=5;day++){const date=`2026-12-0${day}`;issue(cwd,date,{'17-model-evidence.json':{production_started_at:`${date}T14:30:00+08:00`},'07-delivery.json':{date,status:'READY'}});recordModelTrial({cwd,date,now:new Date('2026-12-06T10:00:00Z')});}
 expect(read(path.join(cwd,'data','codex-shadow','crossborder-model-trial.json')).evaluation_ready).toBe(false);
});

it('serializes overlapping real measurement processes without losing either date',async()=>{
 const cwd=temp();initializeModelTrial(cwd);
 for(const date of ['2026-12-01','2026-12-02'])issue(cwd,date,{'17-model-evidence.json':{production_started_at:`${date}T14:30:00+08:00`},'07-delivery.json':{date,status:'BLOCKED_PRE_SEND'}});
 const source=`import fs from 'node:fs';import {syncBuiltinESMExports} from 'node:module';const original=fs.readFileSync;fs.readFileSync=function(p,...args){const v=original.call(fs,p,...args);if(String(p).endsWith('/crossborder-model-trial.json'))Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,200);return v;};syncBuiltinESMExports();const {recordModelTrial}=await import(${JSON.stringify(new URL('./measureCrossborderModelTrial.mjs',import.meta.url).href)});recordModelTrial({cwd:process.argv[1],date:process.argv[2],now:new Date('2026-12-06T10:00:00Z')});`;
 const run=date=>new Promise((resolve,reject)=>{const child=spawn(process.execPath,['--input-type=module','-e',source,cwd,date],{stdio:'ignore'});child.once('error',reject);child.once('exit',code=>code===0?resolve():reject(new Error('measurement child failed')));});
 await Promise.all([run('2026-12-01'),run('2026-12-02')]);
 expect(read(path.join(cwd,'data','codex-shadow','crossborder-model-trial.json')).entries.map(e=>e.date)).toEqual(['2026-12-01','2026-12-02']);
});
it('keeps an unconfirmed attempted failure as a measured terminal period',()=>{
 const cwd=temp();initializeModelTrial(cwd);issue(cwd,'2026-12-01',{'17-model-evidence.json':{production_started_at:'2026-12-01T14:30:00+08:00'},'07-delivery.json':{date:'2026-12-01',status:'ATTEMPTED_UNCONFIRMED'}});
 const m=recordModelTrial({cwd,date:'2026-12-01',now:new Date('2026-12-01T10:00:00Z')});
 expect(m.stability.delivery_status).toBe('ATTEMPTED_UNCONFIRMED');expect(m.period_terminal).toBe(true);
});
it('does not turn a complete query without a known window into all-day zero duplicates',()=>{
 const cwd=temp();initializeModelTrial(cwd);issue(cwd,'2026-12-01',{'17-model-evidence.json':{production_started_at:'2026-12-01T14:30:00+08:00'},'10-delivery-check.json':{date:'2026-12-01',all_ok:true,complete:true,has_more:false,unique_title_matches:1}});
 const m=recordModelTrial({cwd,date:'2026-12-01',now:new Date('2026-12-01T10:00:00Z')});
 expect(m.stability.duplicate_message_count).toBe(null);expect(m.stability.duplicate_scope).toBe('readback_window');
});

it('cannot replace missing planned dates with a sixth-day production',()=>{
 const cwd=temp();initializeModelTrial(cwd);issue(cwd,'2026-12-06',{'17-model-evidence.json':{production_started_at:'2026-12-06T14:30:00+08:00'}});
 expect(()=>recordModelTrial({cwd,date:'2026-12-06',now:new Date('2026-12-06T10:00:00Z')})).toThrow(/five periods/);
 const t=read(path.join(cwd,'data','codex-shadow','crossborder-model-trial.json'));
 expect(t.expected_dates).toEqual(['2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05']);expect(t.entries).toHaveLength(0);expect(t.evaluation_ready).toBe(false);
});
it('retains repeated review invocations and next-day late delivery in their original period',()=>{
 const cwd=temp();initializeModelTrial(cwd);issue(cwd,'2026-12-01',{
 '17-model-evidence.json':{production_started_at:'2026-12-01T14:30:00+08:00',actors:[{role:'fact_review',requested_model:'gpt-6.2-sol',requested_effort:'medium'},{role:'fact_review',requested_model:'gpt-6.2-sol',requested_effort:'high'}]},
 '07-delivery.json':{date:'2026-12-01',status:'DELIVERED',attempted_at:'2026-12-02T08:00:00+08:00',delivered_at:'2026-12-02T08:00:10+08:00'}});
 const m=recordModelTrial({cwd,date:'2026-12-01',now:new Date('2026-12-02T10:00:00Z')});
 expect(m.models.filter(x=>x.role==='fact_review').map(x=>x.requested_effort)).toEqual(['medium','high']);
 expect(m.stability.delivery_delay_seconds).toBe(57610);expect(m.upgrades).toBe(null);
});

it('reports the final source failure instead of an earlier successful dry-run source check',()=>{
 const cwd=temp();initializeModelTrial(cwd);issue(cwd,'2026-12-01',{
 '17-model-evidence.json':{production_started_at:'2026-12-01T14:30:00+08:00'},
 '07-delivery.json':{date:'2026-12-01',status:'BLOCKED_PRE_SEND',failure_stage:'source_check',checked_at:'2026-12-01T16:00:25+08:00'},
 '08-verification.json':{date:'2026-12-01',source:{all_ok:true,checked_at:'2026-12-01T14:55:00+08:00'}}});
 const m=recordModelTrial({cwd,date:'2026-12-01',now:new Date('2026-12-01T10:00:00Z')});
 expect(m.stability.source_all_ok).toBe(false);
});

it.each([false,true])('only uses dated verification fallback for explicit readback failure, not success (%s)',value=>{
 const cwd=temp();initializeModelTrial(cwd);issue(cwd,'2026-12-01',{
 '17-model-evidence.json':{production_started_at:'2026-12-01T14:30:00+08:00'},
 '07-delivery.json':{date:'2026-12-01',status:'DELIVERED',readback_all_ok:value},
 '08-verification.json':{date:'2026-12-01',readback_all_ok:value},
 '10-delivery-check.json':{all_ok:value,complete:false}});
 const m=recordModelTrial({cwd,date:'2026-12-01',now:new Date('2026-12-01T10:00:00Z')});
 expect(m.stability.full_readback).toBe(value?null:false);expect(m.period_terminal).toBe(!value);
});
