import assert from 'node:assert/strict'
import {createService} from './service.js'
const rows=new Map()
let count=0
const add=(path,obj)=>{const id='r'+(++count);rows.set(path+'/'+id,{...obj,id});return id}
const store={add,watch:async(path,key,value)=>Array.from(rows).filter(([p,d])=>p.slice(0,p.lastIndexOf('/'))===path&&(!key||d[key]===value)).map(([p,d])=>d),
transact:fn=>fn({read:p=>rows.get(p),create:add,update:(p,obj)=>rows.set(p,{...rows.get(p),...obj})})}
function user(u){
 const api=createService(u,store)
 return async(path,obj)=>(await api('/api/'+path,{body:JSON.stringify(obj)})).json()
}
const a=user('a'),b=user('b'),c=user('c')
const {id}=await a('help',{action:'post',item:2,spot:0})
const help=(fn,action,rev,data)=>fn('help',{action,id,rev,...data})
await help(a,'edit',0,{item:1,spot:1})
await help(b,'offer',1,{contact:'Chat'})
await help(a,'accept',2)
await help(a,'message',3,{body:'Hi'})
assert.equal((await b('help?id='+id)).notes[0].body,'Hi')
assert.equal((await c('help?id='+id)).notes.length,0)
await help(b,'arrive',3)
await help(b,'undo',4)
await help(b,'arrive',5)
await assert.rejects(help(b,'receive',6))
await help(a,'receive',6)
await assert.rejects(help(a,'receive',6))
await help(b,'return',7)
assert.equal((await b('help')).rows.filter(r=>r.helping&&r.due).length,1)
const offer=await a('market',{title:'Pen',duration:'1 hour',place:'Library',details:'Blue',photo:''})
const loan=await b('request',offer),next=await c('request',offer)
await a('decision',{...loan,status:'Accepted'})
await assert.rejects(a('decision',{...next,status:'Accepted'}))
await b('chat',{...loan,body:'Hello'})
assert.equal((await a('chat?id='+loan.id)).messages[0].body,'Hello')
await a('decision',{...loan,status:'Returned'})
await a('close',offer)
console.log('PASS: Firestore service logic using an in-memory fixture, without remote access or rules execution')
const charger=await a('help',{action:'post',item:0,spot:2,chargerType:'USB-C',durationMinutes:30})
const flow=(u,action,rev,extra={})=>u('help',{id:charger.id,action,rev,...extra})
await flow(a,'edit',0,{item:0,spot:1,chargerType:'Lightning',durationMinutes:120})
const updated=(await b('help')).rows.find(x=>x.id===charger.id)
assert.equal(updated.chargerType,'Lightning')
assert.equal(updated.durationMinutes,120)
await flow(b,'offer',1,{contact:'Masked demo'})
await flow(a,'accept',2)
await flow(b,'arrive',3)
await assert.rejects(flow(a,'handoff',4))
await flow(b,'handoff',4)
await assert.rejects(flow(b,'receive',5))
await flow(a,'receive',5)
await assert.rejects(flow(a,'receive',5))
await flow(b,'return',6)
assert.equal((await b('help')).rows.find(x=>x.id===charger.id).phase,'Returned')
console.log('PASS: charger selection, duration edit, handoff, receipt and return')
const blockedNotesStore={...store,watch:async(path,key,value)=>{
 if(path.endsWith('/messages')){throw Object.assign(Error('Denied'),{code:'permission-denied'});}
 return store.watch(path,key,value);
}};
const ownerApi=createService('a',blockedNotesStore),helperApi=createService('b',blockedNotesStore);
const posted=await (await ownerApi('/api/help',{body:JSON.stringify({action:'post',item:0,spot:1,chargerType:'Lightning',durationMinutes:120})})).json();
await helperApi('/api/help',{body:JSON.stringify({action:'offer',id:posted.id,rev:0,contact:'Masked demo'})});
const accepted=await (await ownerApi('/api/help',{body:JSON.stringify({action:'accept',id:posted.id,rev:1})})).json();
assert.equal(accepted.phase,'Accepted');
assert.equal(accepted.rev,2);
const status=await (await ownerApi('/api/help?id='+posted.id+'&notes=0')).json();
assert.equal(status.rows.find(x=>x.id===posted.id).phase,'Accepted');
assert.equal(status.notesError,false);
const chat=await (await ownerApi('/api/help?id='+posted.id)).json();
assert.equal(chat.rows.find(x=>x.id===posted.id).phase,'Accepted');
assert.equal(chat.notesError,true);
console.log('PASS: accepting an offer remains visible when chat access is denied');
// Decline resets the offer but leaves the request open; duplicate decisions
// are harmless, while a stale decision cannot reject a newer offer.
const declineCase=await a('help',{action:'post',item:0,spot:1,chargerType:'Lightning',durationMinutes:120});
const decision=(u,action,rev,extra={})=>u('help',{id:declineCase.id,action,rev,...extra});
await decision(b,'offer',0,{contact:'Chat'});
await assert.rejects(decision(b,'decline',1));
const declined=await decision(a,'decline',1);
assert.equal(declined.phase,'Open');
assert.equal(declined.rev,2);
const open=(await a('help')).rows.find(x=>x.id===declineCase.id);
assert.equal(open.helper,null);assert.equal(open.contact,null);
assert.equal((await decision(a,'decline',1)).rev,2);
await decision(c,'offer',2,{contact:'Masked demo'});
await assert.rejects(decision(a,'decline',1));
const newAccepted=await decision(a,'accept',3);
assert.equal(newAccepted.phase,'Accepted');
assert.equal((await decision(a,'accept',3)).rev,4);
console.log('PASS: decline, repeat decisions, and protection against stale offers');
