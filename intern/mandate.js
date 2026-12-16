function startMandate(data,standalone=false){
 const by=id=>document.getElementById(id)
 const root=document.createElement('section')
 root.id='md97'
 if(standalone)document.body.append(root)
 else{
  const tab=document.createElement('button')
  tab.textContent='Mandatsradar';tab.id='mdTab';tab.setAttribute('aria-pressed','false')
  by('extraTab').before(tab);by('extraPage').before(root);root.hidden=true
  by('tabs').addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return
   root.hidden=b!==tab;tab.setAttribute('aria-pressed',String(!root.hidden))
   if(!root.hidden){
    for(const id of ['trends','searchPage','fr','extraPage'])if(by(id))by(id).hidden=true
    for(const t of by('tabs').children)t.setAttribute('aria-pressed',String(t===tab))
   }
  })
 }
 root.innerHTML=`<style>
 #md97{color:#193c38;line-height:1.5;overflow-wrap:anywhere;--edge:#d8e6e1;--ink:#104c49}
 #md97 *{box-sizing:border-box;min-width:0}
 #md97 .mast{padding:25px 28px;background:linear-gradient(112deg,#104c49,#176b60);color:white;border-radius:18px;position:relative;overflow:hidden}
 #md97 .mast h1{font:700 clamp(25px,4.7vw,39px)/1.14 Georgia,serif;color:#fff;margin:8px 0}
 #md97 .mast small{color:#c4e7da;font-size:12px;letter-spacing:1px;font-weight:700}
 #md97 .mast div{position:relative;max-width:72%;z-index:1}
 #md97 .mast svg{position:absolute;right:2%;bottom:-1%;width:26%;height:auto}
 #md97 .controls{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:16px 0}
 #md97 button{font:600 14px/1.35 system-ui;color:var(--ink);background:#e5efeb;border:0;border-radius:8px;padding:10px 13px;cursor:pointer;text-align:left;white-space:normal}
 #md97 button:hover{background:#d2e6df}
 #md97 button[aria-pressed=true]{color:white;background:var(--ink)}
 #md97 input,#md97 select{border:1px solid #afc8be;background:white;color:#163f38;border-radius:9px;font:inherit;width:100%;padding:11px;margin:6px 0 0}
 #md97 label{display:block;color:#164640;font-weight:650;font-size:14px}
 #md97 .panel{border-radius:15px;background:white;border:1px solid var(--edge);margin:14px 0;padding:20px}
 #md97 h2{color:var(--ink);font:700 23px/1.25 Georgia,serif;margin:0 0 8px}
 #md97 .sub,#md97 details{font-size:14px;color:#45645d;margin:9px 0}
 #md97 .split{display:grid;grid-template-columns: minmax(180px,36%) 1fr;align-items:center;gap:5%;margin:16px 0}
 #md97 .ring{border-radius:50%;aspect-ratio:1;display:grid;place-items:center;width:92%;max-width:236px;margin:auto}
 #md97 .hole{background:white;border-radius:50%;width:68%;height:68%;text-align:center;display:flex;flex-direction:column;justify-content:center;font-size:13px}
 #md97 .hole b{background:transparent;padding:0;font:700 36px/1.1 Georgia;color:var(--ink)}
 #md97 .pair{display:flex;align-items:center;gap:10px;border-bottom:1px solid #e8efeb;padding:9px 0}
 #md97 .pair:last-child{border:0}
 #md97 .pair strong{margin-left:auto;font-variant-numeric:tabular-nums;white-space:nowrap;flex-shrink:0}
 #md97 i{height:13px;width:13px;flex-shrink:0;border-radius:4px;box-shadow:inset 0 0 0 1px #0001}
 #md97 .note{padding:12px 14px;border-left:3px solid #d5a845;background:#fff7e6;color:#644818;font-size:14px;margin:12px 0}
 #md97 a{display:inline-block;margin:6px 15px 0 0;font-weight:600;color:#116856;font-size:14px;text-decoration:underline}
 #md97 summary{cursor:pointer;color:var(--ink);font-weight:bold}
 #md97 .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:10px;margin:12px 0}
 #md97 .tiles button{background:white;border:1px solid var(--edge);padding:16px}
 #md97 .tiles button:hover{border-color:var(--ink)}
 #md97 .tiles span{display:block;font-weight:400;margin-top:6px}
 #md97 .bar{display:flex;height:10px;border-radius:4px;overflow:hidden;margin:12px 0 8px}
 #md97 .bar i{display:block;border-radius:0;height:100%}
 #md97 [hidden]{display:none!important}
 @media(max-width:600px){#md97 .split{display:block}#md97 .ring{max-width:165px;margin-bottom:12px}#md97 .mast svg{display:none}#md97 .mast div{max-width:100%}#md97 .panel,#md97 .mast{padding:16px}}
 </style>
 <div class="mast"><div><small>LANDKREIS ESSLINGEN · 16.12.2026</small><h1>Wer ist im Rat vertreten?</h1><span id="mdIntro"></span></div>
 <svg viewBox="0 0 240 150" aria-hidden="true" id="mdSeats"></svg></div>
 <div class="controls"><button id="mdPlace">Kommune</button><button id="mdCompare">Ortsvergleich</button><button id="mdBodies">Ausschüsse &amp; Gremien</button></div>
 <label id="mdLabel">Kommune auswählen<select id="mdCity"></select></label>
 <label id="mdQueryLabel"><span id="mdPrompt"></span><input id="mdQuery" type="search" autocomplete="off"></label>
 <div id="mdContent"></div>
 <details><summary>Datenstand und Grenzen</summary><p>Stand der Erhebung ist der 16. Dezember 2026. Zuordnungen stammen aus den jeweiligen Gemeinderats- oder Gremienlisten. Der Vorsitz, beratende Mitglieder und weitere Funktionen können in der Gesamtzahl enthalten sein. Eine fehlende Zuordnung ist kein Nachweis für Fraktionslosigkeit. Gruppengrößen aus eigenen Verzeichnissen können von der Ratsbesetzung abweichen.</p><p>Lokale Listen bleiben unter ihren Originalbezeichnungen getrennt. Es werden keine personenbezogenen Angaben aus den Verzeichnissen gespeichert. Die offiziellen Quellen können Namen enthalten. Fehlende Ergebnisse bedeuten, dass keine belastbaren Angaben erfasst sind. Die Abdeckung variiert je Ort.</p></details>`
 const names=Object.keys(data).sort((a,b)=>a.localeCompare(b,'de'))
 const el=(p,t,v,cls)=>{let a=document.createElement(t);if(cls)a.className=cls;if(v!=null)a.textContent=v;p.append(a);return a}
 const entries=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'de'))
 const sum=o=>Object.values(o).reduce((a,b)=>a+b,0)
 const has=o=>!!Object.keys(o).length
 const palette=['#427675','#8673ab','#ad6441','#2c879b','#a55e83','#8a893e','#425375','#cc8961']
 function color(k){
  if(k==='Ohne Zuordnung')return '#d4e0dc'
  if(/grün/i.test(k))return '#32833b'
  if(/^CDU|Christlich/i.test(k))return '#292f32'
  if(/^SPD|Sozialdemokr/i.test(k))return '#d53538'
  if(/^FDP/.test(k))return '#ffda14'
  if(/^AfD/i.test(k))return '#147bd1'
  if(/Linke/.test(k))return '#ac3579'
  if(/Freie Wähler|^FWV?$/.test(k))return '#e58926'
  return palette[colors.indexOf(k)%palette.length]||'#477a93'
 }
 const colors=[...new Set(names.flatMap(n=>[...Object.keys(data[n].s),...Object.keys(data[n].f)]))]
 const city=by('mdCity'),query=by('mdQuery'),out=by('mdContent'),buttons=['mdPlace','mdCompare','mdBodies'].map(by)
 const total=names.filter(n=>has(data[n].s)).length
 by('mdIntro').textContent=names.length+' Kommunen mit Angaben · '+total+' mit Zuordnungen im Gemeinderat'
 for(let r=0;r<4;r++)for(let j=0;j<7+3*r;j++){
  const t=(j+.5)*Math.PI/(7+3*r),d=43+19*r
  const c=document.createElementNS('http://www.w3.org/2000/svg','circle')
  c.setAttribute('cx',120+d*Math.cos(t));c.setAttribute('cy',145-d*Math.sin(t));c.setAttribute('r',7)
  c.setAttribute('fill',j===3+r?'#ffcd79':r%2?'#72b69e':'#aed8be');by('mdSeats').append(c)
 }
 for(const n of names)city.add(new Option(n,n))
 city.value='Esslingen am Neckar'
 let view=0
 function source(p,v){
  for(const [u,label] of [[v.url,'Originalquelle'],[v.fr,'Fraktionsverzeichnis']])if(u){
   const a=el(p,'a',label+' ↗');a.href=u;a.target='_blank';a.rel='noopener noreferrer'
  }
 }
 function row(p,k,n,swatch=false){
  const line=el(p,'div',null,'pair')
  if(swatch)el(line,'i').style.background=color(k)
  el(line,'span',k);el(line,'strong',n??'k. A.')
 }
 function segments(o,n){
  const arr=entries(o)
  if(n>sum(o))arr.push(['Ohne Zuordnung',n-sum(o)])
  return arr
 }
 function split(p,o,n){
  const bar=el(p,'div',null,'bar')
  for(const [k,v] of segments(o,n)){
   const a=el(bar,'i');a.style.width=(100*v/n)+'%';a.style.background=color(k)
  }
  el(p,'span',segments(o,n).map(([k,v])=>k+' '+v).join(' · '),'sub')
 }
 function detail(n){
  const v=data[n],size=v.g.Gemeinderat,p=el(out,'div',null,'panel')
  el(p,'h2',n)
  if(size)el(p,'div','Gemeinderat · '+size+' Mitglieder laut Quelle','sub')
  if(has(v.s)){
   const parts=segments(v.s,size),wrap=el(p,'div',null,'split'),ring=el(wrap,'div',null,'ring'),hole=el(ring,'div',null,'hole')
   let pos=0
   ring.style.background='conic-gradient('+parts.map(([k,a])=>{const start=pos;pos+=100*a/size;return color(k)+' '+start+'% '+pos+'%'}).join(',')+')'
   el(hole,'b',sum(v.s));el(hole,'span','zugeordnet')
   const legend=el(wrap,'div')
   for(const [k,a] of parts)row(legend,k,a,true)
   if(size>sum(v.s))el(p,'p','Ohne Zuordnung können auch der Vorsitz oder weitere Funktionen sein.','sub')
  }else if(!has(v.f))el(p,'p','Für diesen Ort liegt keine gesicherte Aufteilung nach Gruppen vor.','sub')
  if(v.note)el(p,'div',v.note,'note')
  if(has(v.f)&&(!has(v.s)||entries(v.f).some(([k,a])=>v.s[k]!==a))){
   const box=el(p,'details');box.open=!has(v.s)
   el(box,'summary','Gruppen laut Verzeichnis · keine Sitzverteilung')
   for(const [k,a] of entries(v.f))row(box,k,a,true)
  }
  source(p,v)
  const groups=Object.entries(v.g).filter(([k])=>k!=='Gemeinderat')
  if(groups.length){
   const panel=el(out,'div',null,'panel');el(panel,'h2','Ausschüsse und weitere Gremien')
   el(panel,'p','Rechts steht die Mitgliederzahl. Eine farbige Leiste zeigt die Zuordnungen im jeweiligen Gremium.','sub')
   for(const [k,a] of groups){row(panel,k,a);if(v.a[k])split(panel,v.a[k],a)}
  }
 }
 function render(){
  out.replaceChildren()
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(view===j)))
  by('mdLabel').hidden=!!view;by('mdQueryLabel').hidden=!view
  if(!view){detail(city.value);return}
  by('mdPrompt').textContent=view===1?'Kommune oder Gruppenbezeichnung':'Ort oder Gremienname'
  query.placeholder=view===1?'z. B. Grüne, FWV oder Altbach':'z. B. Umwelt, Bildung oder Verkehr'
  const terms=query.value.trim().toLowerCase().split(/\s+/)
  const match=s=>terms.every(t=>s.toLowerCase().includes(t))
  const status=el(out,'p',null,'sub'),grid=el(out,'div',null,'tiles')
  const locations=new Set()
  function card(n,title){
   locations.add(n);const b=el(grid,'button',title+' →')
   b.onclick=()=>{city.value=n;view=0;render();by('mdLabel').scrollIntoView({block:'center'})}
   return b
  }
  for(const n of names){
   const v=data[n]
   if(view===1){
    const labels=[...new Set([...Object.keys(v.s),...Object.keys(v.f)])]
    if(!match(n)&&!labels.some(k=>match(n+' '+k)))continue
    const b=card(n,n)
    if(has(v.s))split(b,v.s,v.g.Gemeinderat)
    else el(b,'span',has(v.f)?'Gruppenverzeichnis · '+labels.join(', '):'Keine Sitzaufteilung')
   }else for(const [k,a] of Object.entries(v.g)){
    if(k==='Gemeinderat'||!match(n+' '+k))continue
    const b=card(n,n);el(b,'span',k+(a!=null?' · '+a+' Mitglieder':''))
    if(v.a[k])split(b,v.a[k],a)
   }
  }
  status.textContent=locations.size+' von '+names.length+' Kommunen'+(view===2?' · '+grid.children.length+' Gremien':' · Ratszuordnungen und lokale Listen, je nach Quelle')
 }
 buttons.forEach((b,j)=>b.onclick=()=>{view=j;query.value='';render()})
 city.onchange=render;query.oninput=render;render()
}
