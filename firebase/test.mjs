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
