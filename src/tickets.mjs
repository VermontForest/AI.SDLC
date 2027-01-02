// The worker and verifier share a wire format. Neither loads code from a pull request.
import { spawnSync } from 'node:child_process';
import { sign, verify } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const id = /^(?=.*[0-9]$)[A-Z][A-Z0-9]*(?:[.-][A-Z0-9]+)*$/;
const repoPattern = /^[a-zA-Z0-9][a-zA-Z0-9-]*\/[a-zA-Z0-9][a-zA-Z0-9._-]*$/;
const prefix = 'ai-sdlc-ticket-v1';
function requireValue(ok, message) {
  if (!ok) throw new Error(message);
}
function field(body, key) {
  const lines = body.split(/\r?\n/).filter(line => line.trimStart().toLowerCase().startsWith(key.toLowerCase()+':'));
  requireValue(lines.length <= 1, 'Resolve duplicate '+key+' lines.');
  if (!lines.length) return null;
  const value = lines[0].trim().slice(key.length+1).trim();
  requireValue(value, 'Supply or remove the empty '+key+' line.');
  return value;
}
export function request(repo, pr) {
  requireValue(repoPattern.test(repo) && Number.isSafeInteger(pr.number) && pr.number > 0 &&
    pr.state === 'open' && pr.base?.repo?.full_name === repo && pr.head?.repo?.full_name === repo &&
    /^[a-f0-9]{40}$/.test(pr.head.sha), 'Require an open, same-repository change.');
  requireValue(typeof pr.base.ref==='string' && pr.base.ref.length>0,'Require a base branch.');
  const body = pr.body ?? '';
  const trace = field(body, 'SDLC-Trace')?.split('|').map(s=>s.trim()) ?? null;
  const ticket = field(body, 'SDLC-Ticket');
  requireValue(!ticket || id.test(ticket), 'Correct the ticket reference.');
  requireValue(!trace || (trace.length === 3 && trace.every(s=>id.test(s))), 'Use SDLC-Trace: UR-12 | FR-9 | TEST-02');
  return {repo, number:pr.number, head:pr.head.sha, base:pr.base.ref, ticket, trace};
}
function validate(q, record) {
  requireValue(record && record.active === true && record.synthetic === false && record.owner === true &&
    record.notes === true && record.bound === true, 'Verify the active case, owner, notes and source event in the register.');
  const {ticket, trace} = record;
  requireValue(typeof ticket === 'string' && id.test(ticket) && (!q.ticket || q.ticket === ticket),
    'Resolve a conflicting ticket in the register.');
  requireValue(Array.isArray(trace) && trace.length === 3 && trace.every(s=>typeof s === 'string' && id.test(s)) &&
    (!q.trace || q.trace.every((s,i)=>trace[i]===s)), 'Supply matching user requirement, function and test.');
  return {ticket,trace};
}
export async function recover(q, adapter) {
  // Re-read by stable event even after a failed response. Never retry blind.
  let found = await adapter.lookup(q);
  if (!found) {
    if (q.ticket) throw new Error('The named ticket is unavailable. Check it before retrying.');
    try { await adapter.create(q); }
    catch (error) {
      found = await adapter.lookup(q);
      if (!found) throw error;
    }
    found ??= await adapter.lookup(q);
  }
  requireValue(typeof found?.ticket==='string' && id.test(found.ticket), 'Intake pending. Reconcile this event on the next run.');
  if (q.ticket) requireValue(q.ticket === found.ticket, 'Resolve a conflicting ticket in the register.');
  await adapter.bind(q,found.ticket);
  const record = validate(q,await adapter.lookup(q));
  requireValue(found.ticket === record.ticket, 'Register identity changed during readback.');
  return record;
}

function message(q,record,issued) {
  return Buffer.from(JSON.stringify([prefix,issued,q.repo,q.number,q.base,q.head,q.ticket,q.trace,record.ticket,record.trace]));
}
export function receipt(q,record,privateKey,issued=Date.now()) {
  const sig=sign(null,message(q,record,issued),privateKey).toString('base64url');
  return ['Verified change record','', 'Ticket | User requirement | Function | Test | Commit',
    '---|---|---|---|---', [record.ticket,...record.trace,q.head].join(' | '),
    '', '<!-- '+prefix+' '+issued+' '+sig+' -->'].join('\n');
}
export function verifyReceipt(q,body,key,now=Date.now()) {
  const lines=body.replaceAll('\r','').trim().split('\n');
  const marker=lines.at(-1).match(/^<!-- ai-sdlc-ticket-v1 ([0-9]{13}) ([A-Za-z0-9_-]+) -->$/);
  const row=lines[4]?.split(' | ');
  if (!marker || lines.length!==7 || lines[0]!=='Verified change record' || row?.length!==5 || row[4]!==q.head) return null;
  const record={ticket:row[0],trace:row.slice(1,4)};
  if (![record.ticket,...record.trace].every(s=>id.test(s)) ||
      (q.ticket && q.ticket!==record.ticket) || (q.trace && q.trace.some((s,i)=>s!==record.trace[i]))) return null;
  const issued=Number(marker[1]);
  if (issued>now+60000 || now-issued>3600000) return null;
  return verify(null,message(q,record,issued),key,Buffer.from(marker[2],'base64url')) ? record : null;
}
export function matrixUpdate(text,q,record) {
  const marker='<!-- ai-sdlc:'+q.repo+'#'+q.number+' -->';
  const line='- '+record.ticket+' · '+record.trace.join(' → ')+' · [Change #'+q.number+'](https://github.com/'+q.repo+'/pull/'+q.number+') '+marker;
  const matches=text.split(/\r?\n/).filter(l=>l.includes(marker));
  if (!matches.length) return text.trimEnd()+'\n\n'+line+'\n';
  requireValue(matches.length===1 && matches[0]===line, 'Review the conflicting trace row before continuing.');
  return text;
}
export function pageRows(path,get) {
  const rows=[];
  const url=new URL(path,'https://api.github.com/');
  url.searchParams.set('per_page','100');
  for(let page=1;;page++) {
    url.searchParams.set('page',String(page));
    const batch=get(url.pathname.slice(1)+url.search);
    requireValue(Array.isArray(batch),'Expected a list of GitHub results.');
    rows.push(...batch);
    if (batch.length<100) return rows;
  }
}
export function github(path, {body, pages=false, method}={}) {
  if (pages) return pageRows(path,github);
  const args=['api',path];
  if (method) args.push('--method',method);
  if (body) args.push('--input','-');
  const r=spawnSync('gh',args,{input:body && JSON.stringify(body),encoding:'utf8',maxBuffer:32*1024*1024,timeout:30000});
  requireValue(r.status===0,'GitHub request failed. Check repository access and retry.');
  return JSON.parse(r.stdout);
}

export function checkCurrent(repo,number,key,head,get=github) {
  requireValue(repoPattern.test(repo) && Number.isSafeInteger(number) && number>0,'Specify a repository and pull request.');
  const pull=()=>request(repo,get('repos/'+repo+'/pulls/'+number));
  const q=pull();
  requireValue(q.number===number && (!head || head===q.head),'The pull request head moved. Recheck the current revision.');
  const comments=get('repos/'+repo+'/issues/'+number+'/comments?per_page=100',{pages:true});
  for (const c of comments.reverse()) {
    const record=verifyReceipt(q,c.body??'',key);
    if (!record) continue;
    requireValue(JSON.stringify(pull())===JSON.stringify(q),'Change moved during verification.');
    return {q,record};
  }
  return null;
}

export async function ticketCommand(mode,args) {
  const {values:v}=parseArgs({args,options:Object.fromEntries(['repo','pr','key','head','wait-ms','matrix'].map(k=>[k,{type:'string'}]))});
  requireValue(v.key && v.pr && v.repo,'Supply --repo, --pr and --key from a trusted installation.');
  const wait=Number(v['wait-ms'] ?? (mode==='ticket:repair' ? 120000 : 0));
  requireValue(Number.isSafeInteger(wait) && wait>=0,'Invalid wait interval.');
  requireValue(!v.matrix || mode==='ticket:repair','Use ticket:repair to update the matrix.');
  const key=await readFile(v.key);
  const end=Date.now()+wait;
  for (;;) {
    const result=checkCurrent(v.repo,Number(v.pr),key,v.head);
    if (result) {
      const {q,record}=result;
      if (v.matrix) {
        const current=await readFile(v.matrix,'utf8');
        const updated=matrixUpdate(current,q,record);
        if (updated!==current) await writeFile(v.matrix,updated);
      }
      return {message:'Verified '+record.ticket+' for '+q.repo+'#'+q.number+' at '+q.head+' · '+record.trace.join(' → ')};
    }
    if (Date.now()>=end) throw new Error('No verified receipt for this head. Check the worker and SDLC-Trace, then rerun ticket:repair.');
    await sleep(Math.min(5000,end-Date.now()));
  }
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const [mode,...args]=process.argv.slice(2);
    requireValue(['ticket:repair','ticket:check'].includes(mode),'Expected ticket:repair or ticket:check.');
    console.log((await ticketCommand(mode,args)).message);
  } catch(error) { console.error(error.message);process.exitCode=1; }
}
