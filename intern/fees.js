// Integer cents, including both fixed charges in column 3.
function rrFeeModel(){
 const data=/*FEES*/{}
 const years=Object.keys(data).sort().reverse()
 const labels=['Trinkwasser','Schmutzwasser','Niederschlagswasser','Grundgebühren gesamt','Musterhaushalt']
 const units=['€/m³','€/m³','€/m² jährlich','€/Jahr','€/Jahr']
 const source='https://daten.statistik-bw.de/genesisonline/online/table/32271-0007'
 const fmt=n=>(n/100).toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})
 const values=([w,s,r,g])=>[w,s,r,g,120*(w+s)+100*r+g]
 const names=Object.keys(data[years[0]]).sort((a,b)=>a.localeCompare(b,'de'))
 const note='Stichtag 1. Januar · Haushaltstarife, Trinkwasser inkl. MwSt. Bei mehreren Tarifgebieten teils Mittelwerte. Für die Abrechnung gilt der örtliche Tarif.'
 const model='120 m³ Trink- und Schmutzwasser, 100 m² gebührenpflichtige Fläche und die Grundgebühren für einen üblichen Zähler (Q3 = 4 m³/h).'
 return {data,years,labels,units,source,fmt,values,names,note,model}
}

function setupFees(root,by,closeAnnual,debtView){
 const {data,years,labels,units,source,fmt,values,names,note,model}=rrFeeModel()
 const tab=by('hhFees'),panel=by('hhFeePanel')
 const fields=['feeYear','feeMetric','feeTown']
 panel.innerHTML=`<style>
 #hhFeePanel .feeCard{background:white;border:1px solid #cfe4df;border-radius:14px;padding:clamp(12px,2vw,20px);margin:14px 0}
 #hhFeePanel .feeLine{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;padding:10px 0;border-top:1px solid #dceae6;font-variant-numeric:tabular-nums}
 #hhFeePanel .feeLine button{margin:0;text-align:left;justify-self:start;white-space:normal;overflow-wrap:anywhere;max-width:100%}
 #hhFeePanel .feeLine span{text-align:right}
 #hhFeePanel .feeLine small{display:block}
 #hhFeePanel h3{margin:0 0 12px}
 </style><div class="gridH"><label>Jahr<select id="feeYear"></select></label><label>Vergleich nach<select id="feeMetric"></select></label></div>
 <label>Kommune im Detail<select id="feeTown"></select></label>
 <div id="feeOut" aria-live="polite"></div>
 <details class="rrInfoPanel"><summary>Berechnung und Quelle</summary><p>${note}</p><p>Musterhaushalt · ${model} Die Modellrechnung verwendet die Tarife des Stichtags für das ganze Jahr.</p><a href="${source}" target="_blank" rel="noopener noreferrer">Statistisches Landesamt Baden-Württemberg · 32271-0007 ↗</a></details>`
 const [year,metric,town]=fields.map(by)
 for(const y of years)year.add(new Option(y,y))
 labels.forEach((v,i)=>metric.add(new Option(v,i)))
 for(const t of names)town.add(new Option(t,t))
 metric.value='1'
 function draw(){
  const y=year.value,k=+metric.value,t=town.value,row=data[y][t],v=values(row)
  const title=labels[k]+' · '+units[k]
  const line=(left,right)=>'<div class="feeLine">'+left+'<span>'+right+'</span></div>'
  const prices=names.map(n=>values(data[y][n])[k]).sort((a,b)=>a-b)
  const half=prices.length/2
  by('feeOut').innerHTML=`<section class="feeCard"><h3>${t} · 01.01.${y}</h3>
   ${labels.map((l,i)=>line('<b>'+l+'</b>',fmt(v[i])+' '+units[i])).join('')}
   <p>In den Grundgebühren enthalten · Trinkwasser ${fmt(row[3]-row[4])} € und Abwasser ${fmt(row[4])} € pro Jahr.</p>
   <small>${model}</small></section>
   <details class="rrInfoPanel"><summary>Entwicklung · ${t} · ${title}</summary>${years.map(z=>line('<b>'+z+'</b>',fmt(values(data[z][t])[k]))).join('')}</details>
   <section class="feeCard"><h3>Ortsvergleich · ${y}</h3><b>${title}</b><p>Median der ${names.length} Orte · ${fmt((prices[half-1]+prices[half])/2)} ${units[k]}</p>
   ${names.map((n,i)=>line('<button type="button" data-fee="'+i+'" aria-pressed="'+(n===t)+'">'+n+'</button>',fmt(values(data[y][n])[k])+' '+units[k])).join('')}</section>`
 }
 panel.onchange=e=>{e.stopPropagation();draw()}
 panel.onclick=e=>{
  const btn=e.target.closest('[data-fee]')
  if(btn){town.value=names[+btn.dataset.fee];draw();town.focus();town.scrollIntoView({block:'center'})}
 }
 tab.onclick=()=>{
  closeAnnual?.()
  debtView(false)
  by('hhRegular').hidden=true
  for(const id of ['hhCompare','hhProfile','hhTrend','hhAlerts'])by(id).setAttribute('aria-pressed','false')
  panel.hidden=false
  tab.setAttribute('aria-pressed','true')
  root.querySelector('.heroH>div').innerHTML='<b>'+years.at(-1)+'–'+years[0]+' · 44 KOMMUNEN</b><h2>Wasser &amp; Abwasser</h2>Gebühren im Vergleich'
  draw()
 }
 startBudget.fees=(y,k,t)=>{
  by('hhTab').click()
  year.value=y
  metric.value=k
  if(names.includes(t))town.value=t
  tab.click()
  panel.scrollIntoView({block:'start'})
 }
}

function rrFeeAnswer(facts,raw,places,requested,node,link){
 const {data,years,labels,units,source,fmt,values,names,note,model}=rrFeeModel()
 const query=raw.toLowerCase()
 const metrics=[]
 if(/trinkwasser|(?<![a-z])wasser(preis|geb)/.test(query))metrics.push(0)
 if(/schmutzwasser|abwasser/.test(query))metrics.push(1)
 if(/niederschlagswasser|regenwasser|abwasser/.test(query))metrics.push(2)
 if(/grundgeb/.test(query))metrics.push(3)
 if(/musterhaushalt/.test(query))metrics.push(4)
 const selected=places.length?names.filter(n=>places.includes(n)):names
 const box=node(facts,'article')
 node(box,'h3','Wasser & Abwasser · Gebührenvergleich')
 for(const y of new Set(requested.length?requested:[years[0]])){
  if(!data[y]){node(box,'p',y+' · Keine Landesdaten für dieses Jahr.');continue}
  node(box,'small','01.01.'+y+' · '+selected.length+' von 44 Kommunen')
  for(const k of metrics){
   const ranked=selected.map(t=>[t,values(data[y][t])[k]]).sort((a,b)=>a[1]-b[1])
   if(!ranked.length)continue
   const list=ranked.length>4?[ranked[0],ranked.at(-1)]:ranked
   node(box,'p',labels[k]+' · '+list.map(([t,v])=>t+' '+fmt(v)+' '+units[k]).join(ranked.length>4?' bis ':' · '))
  }
  if(metrics.includes(4))node(box,'small',model)
  const b=node(box,'button','Ortsvergleich '+y+' öffnen →')
  b.type='button'
  b.onclick=()=>startBudget.fees(y,metrics[0]??1,selected[0])
 }
 node(box,'p',note)
 link(box,source,'Statistisches Landesamt BW · 32271-0007')
}
