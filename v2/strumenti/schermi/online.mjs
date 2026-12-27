// node online.mjs : due browser nella stessa stanza, SOLO con gli emulatori. Foto della stanza, della partita e della chat (vedi LEGGIMI.md)
import { apri } from './lib.mjs'
const U=process.env.U??'http://localhost:5184/'
const V=[['suo',393,723],['se',375,553],['mini',667,320],['lato',852,393],['ipad',820,1100],['pc650',1366,650]]
const foto=async(p,t)=>{for(const [v,w,h] of V){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(600);const l=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);if(l)console.log('LARGA',t,v);await p.screenshot({path:`/tmp/schermi/foto/O${t}-${v}.jpg`,type:'jpeg'})}await p.setViewportSize({width:393,height:723})}
const clic=(p,t)=>p.evaluate(t=>{const b=[...document.querySelectorAll('button,a')].filter(x=>x.offsetParent&&!x.disabled&&(x.innerText.replace(/\s+/g,' ').trim().startsWith(t)||x.getAttribute('aria-label')===t));b.at(-1)?.click();return b.length},t)
const pronto=async p=>{await p.waitForFunction(()=>!document.getElementById('splash')&&!document.querySelector('.apertura'),null,{timeout:30000});await p.waitForTimeout(1500);await clic(p,'Lo tengo!');await p.waitForTimeout(400)}
const [A,B]=await Promise.all([['Ada',3],['Bea',5]].map(([nickname,avatar])=>apri({tel:true,w:393,h:723,set:{nickname,avatar,qualita:'bassa'}})));const a=A.p,b=B.p
try{
await a.goto(U+'#/');await pronto(a);await clic(a,'Con la crew');await a.waitForTimeout(1200);console.log('crea',await clic(a,'Crea una stanza'));await a.waitForURL(/stanza/,{timeout:15000});const code=a.url().split('/').pop();console.log(code)
await b.goto(U+'#/stanza/'+code);await pronto(b);await b.waitForTimeout(1500)
for(const [w,h] of [[852,393],[375,553],[820,1100],[393,723]]){await a.setViewportSize({width:w,height:h});const l=[];for(const s of [400,1200,2500]){await a.waitForTimeout(s);l.push(await a.evaluate(()=>{const r=document.querySelector('[aria-label="Chat e reazioni"]')?.getBoundingClientRect();return r&&[r.left,r.top].map(Math.round).join()}))}console.log('chat',w,h,l.join(' > '))}
console.log('scelta',await clic(a,'Forza 4'));await a.waitForTimeout(1500)
await a.screenshot({path:'/tmp/schermi/foto/O-prima.jpg',type:'jpeg'})
console.log(await a.evaluate(()=>[...document.querySelectorAll('button')].map(x=>x.innerText.trim()).filter(Boolean).slice(-8).join('|')));console.log('via',await clic(a,'Si gioca'));await a.waitForTimeout(9000)
await Promise.all([foto(a,'gioco'),foto(b,'giocoB')])
console.log('chat',await clic(a,'Chat e reazioni'));await a.waitForTimeout(700);await foto(a,'chat')
}catch(e){console.log('ERR',e.message.slice(0,300));await a.screenshot({path:'/tmp/schermi/foto/O-err.jpg',type:'jpeg'})}
console.log(A.err.slice(0,3),B.err.slice(0,3));await A.b.close();await B.b.close()
