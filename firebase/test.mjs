import assert from 'node:assert/strict'
import {createService} from './service.js'
const rows=new Map()
let count=0
const add=(path,obj)=>{const id='r'+(++count);rows.set(path+'/'+id,{...obj,id});return id}
const store={add,watch:async(path,key,value)=>Array.from(rows).filter(([p,d])=>p.slice(0,p.lastIndexOf('/'))===path&&(!key||d[key]===value)).map(([p,d])=>d),
readContact:async path=>rows.get(path),writeContact:async(path,phone)=>rows.set(path,{phone}),
transact:fn=>fn({read:p=>rows.get(p),create:add,update:(p,obj)=>rows.set(p,{...rows.get(p),...obj})})}
function user(u){
 const api=createService(u,store)
 return async(path,obj)=>(await api('/api/'+path,{body:JSON.stringify(obj)})).json()
}
const a=user('a'),b=user('b'),c=user('c')
const {id}=await a('help',{action:'post',item:2,spot:0})
const help=(fn,action,rev,data)=>fn('help',{action,id,rev,...data})
await help(a,'edit',0,{item:1,spot:1})
await help(b,'offer',1,{contact:'Meeting'})
await help(a,'accept',2)
const contact=(who,phone)=>who('contact',{group:'help',id,phone})
await assert.rejects(contact(c,'0500000003'))
await contact(a,'0500000001')
assert.deepEqual(await b('contact?group=help&id='+id),{own:false,otherPhone:''})
await contact(b,'0500000002')
assert.equal((await a('contact?group=help&id='+id)).otherPhone,'0500000002')
await contact(b,'')
assert.equal((await a('contact?group=help&id='+id)).otherPhone,'')
await assert.rejects(help(a,'message',3,{body:'Hi'}))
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
await assert.rejects(b('chat',{...loan,body:'Hello'}))
await a('handoff',{...loan,action:'arrive'})
await b('handoff',{...loan,action:'receive'})
await assert.rejects(b('handoff',{...loan,action:'receive'}))
await a('decision',{...loan,status:'Returned'})
await a('close',offer)
console.log('PASS: Firestore service logic using an in-memory fixture, without remote access or rules execution')
