// node giro_disp.mjs gioco n passi : gioca un po', poi misura e fotografa la stessa partita su tutti gli schermi
import { apri, partita, SEATS } from './lib.mjs'; import { mkdirSync, appendFileSync } from 'fs'
const [g,n,passi='14',ferma='']=process.argv.slice(2); const D='/tmp/schermi/foto'; mkdirSync(D,{recursive:true})
const V=process.env.V?JSON.parse(process.env.V):[['suo',393,723],['safari',393,660],['se',375,553],['android',360,640],['max',430,932],['ipad',820,1100],['ipadL',1180,740],['mini',667,320],['lato',852,393],['pc',1366,680],['fhd',1920,960]]
const { b, p, err } = await apri({ tel:true,w:393,h:723,dsf:+(process.env.DSF??1),set:{qualita:process.env.Q??'bassa',animSpeed:'veloce',avatar:3,...JSON.parse(process.env.SET??'{}')}})
await p.addInitScript(()=>{delete Element.prototype.animate}); await p.clock.install()
await p.addInitScript(()=>{ window.requestAnimationFrame=(f)=>setTimeout(()=>f(performance.now()),240); window.cancelAnimationFrame=(i)=>clearTimeout(i) })
await partita(p,{game:g,seats:SEATS.bot(+n),opts:JSON.parse(process.env.OPTS??'{}'),seed:7,resume:[]}); await p.waitForTimeout(3000); await p.clock.pauseAt(new Date(await p.evaluate(()=>Date.now())+6000))
for(let i=0;i<+passi;i++){ await p.clock.runFor(700)
 const stop=await p.evaluate((ferma)=>{ const B=[...document.querySelectorAll('button')].filter(x=>!x.disabled&&x.offsetParent!==null); const T=x=>(x.getAttribute('aria-label')??x.textContent).trim(); if(ferma&&B.some(x=>new RegExp(ferma).test(T(x)))) return true
  const S=B.find(x=>/^(Salta|Ho capito|Continua|Prossimo giro|Pronto|1 cartella|Punta|Rilancia)/.test(T(x))); if(S&&!(ferma&&/Rilancia/.test(T(S))&&Math.random()<.45)){S.click();return false} const U=B.find(x=>/BUGIARDO|Bugiardo/.test(T(x))); if(ferma&&U){U.click();return false}
  const C=B.filter(x=>'mossa' in x.dataset||'carta' in x.dataset||/^Colonna|^(Carta|Stai|Sto)\b/.test(T(x))); C[Math.floor(Math.random()*C.length)]?.click(); return false },ferma); if(stop) break }
for(const [nome,w,h] of V){ await p.setViewportSize({width:w,height:h}); await p.waitForTimeout(120); await p.clock.runFor(ferma?1000:2200); await p.waitForTimeout(80)
 const r=await p.evaluate(()=>{ const W=innerWidth,H=innerHeight,out=[]; const vis=e=>{const s=getComputedStyle(e),b=e.getBoundingClientRect();return s.visibility!=='hidden'&&+s.opacity>.05&&b.width>3&&b.height>3&&b.bottom>0&&b.right>0&&b.top<H&&b.left<W}
  const foglie=[...document.querySelectorAll('.hud *')].filter(e=>vis(e)&&[...e.childNodes].some(c=>c.nodeType===3&&c.textContent.trim())&&!e.closest('.sr-only,[aria-hidden=true]'))
  const nome=e=>(e.innerText||e.getAttribute('aria-label')||'').replace(/\s+/g,' ').trim().slice(0,26)
  for(const e of foglie){ const b=e.getBoundingClientRect(),f=parseFloat(getComputedStyle(e).fontSize)*(b.width/(e.offsetWidth||b.width)); if(b.left<-1||b.right>W+1||b.bottom>H+1||b.top<-1) out.push('FUORI '+nome(e)); if(e.scrollWidth>e.clientWidth+2&&e.clientWidth>0&&getComputedStyle(e).overflow!=='visible') out.push('TAGLIATA '+nome(e)); if(f<10.5) out.push('PICCOLA '+f.toFixed(1)+' '+nome(e)) }
  const bl=[...new Set([...document.querySelectorAll('.hud .will-change-transform, .hud button, .hud .consiglio')])].filter(e=>!e.matches('.punto-tasto,[data-punto]')&&vis(e)&&nome(e)&&!e.className.toString().includes('opacity-0'))
  for(let i=0;i<bl.length;i++) for(let j=i+1;j<bl.length;j++){ const x=bl[i],y=bl[j]; if(x.contains(y)||y.contains(x)||('carta' in x.dataset&&'carta' in y.dataset)) continue; const a=x.getBoundingClientRect(),c=y.getBoundingClientRect(); const ox=Math.min(a.right,c.right)-Math.max(a.left,c.left),oy=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top); if(ox>5&&oy>5) out.push(`SOPRA ${nome(x)} / ${nome(y)} ${ox|0}x${oy|0}`) }
  for(const e of document.querySelectorAll('button')){ if(!vis(e)||e.matches('[data-punto],.sr-only')||e.closest('.punto-tasto')) continue; const b=e.getBoundingClientRect(); if(b.bottom>H+1||b.top<-1||b.left<-1||b.right>W+1) out.push('TASTO FUORI '+nome(e)) }
  const pz=window.__pezzi?.()??[]; const et=[...document.querySelectorAll('.ancora-in > *, .hud button:not([data-punto]), .hud .consiglio, .hud [data-player-tag] p, .hud .chip')].filter(e=>vis(e)&&nome(e)&&!e.closest('.punto-tasto')); const cont={}
  for(const e of et){ const b=e.getBoundingClientRect(); for(const z of pz){ const [l,t,r,d]=z.r, A=(r-l)*(d-t); const ox=Math.min(b.right,r)-Math.max(b.left,l),oy=Math.min(b.bottom,d)-Math.max(b.top,t); if(ox>2&&oy>2&&ox*oy/A>.12){ const k=nome(e)+' su '+z.t; cont[k]=Math.max(cont[k]??0,Math.round(ox*oy/A*100)) } } }
  for(const k in cont) out.push('COPRE '+k+' '+cont[k]+'%')
  return [...new Set(out)] })
 appendFileSync(D+'/esito.txt',`${g}${n} ${nome}: ${r.join(' | ')||'ok'}\n`); await p.screenshot({path:`${D}/${process.env.TAG??''}${g}${n}-${nome}.jpg`,type:'jpeg',quality:75}) }
console.log(g,n,err.slice(0,2)); await b.close()
