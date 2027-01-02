import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {pageRows,request,recover,receipt,verifyReceipt,matrixUpdate,checkCurrent} from '../src/tickets.mjs';

const repo='sample/project';
const pr={number:4,state:'open',base:{repo:{full_name:repo},ref:'main'},
  head:{repo:{full_name:repo},sha:'a'.repeat(40)},body:'SDLC-Trace: UR-12 | FR-9 | TEST-02'};
const q=request(repo,pr);
const record={ticket:'CASE-7',trace:q.trace};
const present={...record,active:true,synthetic:false,owner:true,notes:true,bound:true};
const {privateKey,publicKey}=generateKeyPairSync('ed25519');
const body=receipt(q,record,privateKey);
test('normalizes single-digit identifiers and accepts an omitted reference',()=>{
  assert.deepEqual(q.trace,['UR-12','FR-9','TEST-02']);
  assert.equal(request(repo,{...pr,body:pr.body+'\r\nSDLC-Ticket: CASE-7'}).ticket,'CASE-7');
  assert.equal(request(repo,{...pr,body:null}).trace,null);
});
test('rejects ambiguous, malformed, fork or closed changes',()=>{
  for(const changes of [{body:pr.body+'\n'+pr.body},{body:'SDLC-Ticket: '},{body:'SDLC-Ticket: $()'},
    {body:'SDLC-Trace: UR-12 | FR-9'},{state:'closed'},{head:{...pr.head,repo:{full_name:'fork/project'}}}])
    assert.throws(()=>request(repo,{...pr,...changes}));
});
test('recover exactly once after lost create response then bind and reread',async()=>{
  let count=0, row;
  const adapter={lookup:()=>row,create:()=>{count++;row={...present,bound:false};throw Error('timeout');},
    bind:(_,number)=>{assert.equal(number,record.ticket);row.bound=true;}};
  for (let i=0;i<2;i++) assert.deepEqual(await recover(q,adapter),record);
  assert.equal(count,1);
});
test('never allocate on lookup failure or a missing named case',async()=>{
  let n=0;
  const a={lookup:()=>null,create:()=>n++};
  await assert.rejects(recover({...q,ticket:record.ticket},a),/named ticket/);
  await assert.rejects(recover(q,{...a,lookup:()=>{throw Error('offline');}}),/offline/);
  assert.equal(n,0);
});
test('requires verified fields after bind and preserves identity',async()=>{
  for(const bad of [{owner:false},{active:false},{synthetic:true},{notes:false},{bound:false},
    {trace:['UR-12','FR-4','TEST-02']},{trace:[]},{ticket:'CASE-8'}]){
    let bound=false;
    await assert.rejects(recover(q,{lookup:()=>bound?{...present,...bad}:present,bind:()=>{bound=true;}}));
  }
});
test('reject altered, expired, unrelated or unsigned receipts',()=>{
  assert.deepEqual(verifyReceipt(q,body,publicKey),record);
  for(const changed of [{repo:'other/repo'},{number:1},{base:'release'},{head:'b'.repeat(40)},
    {ticket:'CASE-7'},{trace:null}]) assert.equal(verifyReceipt({...q,...changed},body,publicKey),null);
  for(const bad of [body.replace('CASE-7','CASE-2'),'',body.replace('TEST-02','TEST-03'),receipt(q,record,privateKey,Date.now()-3601000)])
    assert.equal(verifyReceipt(q,bad,publicKey),null);
  assert.equal(verifyReceipt(q,body,generateKeyPairSync('ed25519').publicKey),null);
});
test('matrix repairs are idempotent and preserve conflicting evidence',()=>{
  const next=matrixUpdate('original',q,record);
  assert.ok(next.startsWith('original'));
  assert.equal(matrixUpdate(next,q,record),next);
  assert.throws(()=>matrixUpdate(next,q,{...record,ticket:'CASE-8'}));
});
test('check current head before and after reading verification',()=>{
  const get=path=>path.includes('/pulls/')?pr:[{body},{body:'unrelated'}];
  assert.deepEqual(checkCurrent(repo,4,publicKey,q.head,get),{q,record});
  assert.throws(()=>checkCurrent(repo,4,publicKey,'b'.repeat(40),get));
  let n=0;
  assert.throws(()=>checkCurrent(repo,4,publicKey,q.head,path=>++n===3?{...pr,body:null}:get(path)),/moved/);
  assert.equal(checkCurrent(repo,4,publicKey,q.head,path=>path.includes('/pulls/')?pr:[]),null);
});

test('page reader handles older clients without truncating or dropping query filters',()=>{
  const rows=pageRows('repos/sample/project/pulls?state=open&base=main',path=>{
    assert.match(path,/state=open&base=main&per_page=100&page=[12]$/);
    return path.endsWith('page=1')?Array(100).fill(1):[2];
  });
  assert.equal(rows.length,101);
  assert.equal(rows.at(-1),2);
  assert.throws(()=>pageRows('repos/sample/project/pulls',()=>({error:true})));
});
