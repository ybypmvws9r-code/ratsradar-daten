// The district's own debt must never be added to the 44 municipalities in the comparison.
function setupDebt(root,by){
 const {county,cities,urls}=/*DEBT*/{}
 const panel=by('hhDebtPanel'),tab=by('hhDebt'),hero=root.querySelector('.heroH>div'),initial=hero.innerHTML
 const names=Object.keys(cities).sort((a,b)=>a.localeCompare(b,'de'))
 const sum=county.debt.map((_,i)=>names.reduce((s,n)=>s+cities[n].debt[i],0))
 const rates=[null,'27,8','31,5','33,4','34,3','35,6']
 const euro=n=>n==null?'k. A.':Math.round(n).toLocaleString('de-DE')+' €'
 const link=(url,title)=>'<a target="_blank" rel="noopener noreferrer" href="'+url.replaceAll('"','%22')+'">'+title+' ↗</a>'
 const plans=[null,[7,349],[7,349],[6,353],[1,350],[0,349]]
 const levySource=i=>link(urls[plans[i][0]]+'#page='+plans[i][1],'Kreisplan '+(i===1?2024:2022+i)+(i===5?' · Entwurf':'')+' · Anlage 10')
 const stat=i=>link('https://www.destatis.de/DE/Themen/Staat/Oeffentliche-Finanzen/Schulden-Finanzvermoegen/Publikationen/Downloads-Schulden/integrierte-schulden-tabellenband-5713201'+(22+i)+'9005.xlsx?__blob=publicationFile&v=2','Ist '+(2022+i)+' (Excel)')
 panel.innerHTML=`<div class="gridH"><label>Gebiet<select id="debtPlace"><option value="">Landkreis Esslingen</option>${names.map(n=>'<option>'+n+'</option>').join('')}</select></label>
 <label>Vergleichsjahr<select id="debtYear">${rates.map((_,i)=>'<option value="'+i+'" '+(i===5?'selected':'')+'>'+(2022+i)+(i>3?' · Plan':' · Ist-Schulden')+'</option>').join('')}</select></label></div>
 <div id="debtValues" aria-live="polite"></div>
 <details class="rrInfoPanel"><summary>Quellen und Berechnung</summary>
 <p>Schulden der Kernhaushalte beim nichtöffentlichen Bereich zum 31.12. Ohne Eigenbetriebe und weitere Beteiligungen. Pro Kopf mit Bevölkerung zum 30.06. des jeweiligen Jahres. Statistische Ämter des Bundes und der Länder, integrierte kommunale Schulden, Tabelle BW.</p>
 ${sum.map((_,i)=>stat(i)).join(' · ')}
 <p>Die Kreisumlage ist eine jährliche Zahlung der Kommunen an den Kreis. Steuerkraftsumme × Hebesatz. Für 2023 gilt die Vorjahresspalte des Plans 2024. Ab 2024 gilt die jeweilige Plansumme. Für 2022 fehlt eine geprüfte Aufteilung.</p>
 ${[2,3,4,5].map(levySource).join(' · ')}
 <p>Die Fortschreibung vom 04.12.2026 zur Kreistagsvorlage 134/2026 enthält eine geänderte Gesamtsumme. Eine aktualisierte Verteilung auf die 44 Orte liegt hier nicht vor.</p>
 ${link(urls[2],'Vorlage')} · ${link(urls[3],'Änderungsverzeichnis')} · ${link(urls[4],'Satzungsvorlage')} · ${link(urls[5],'Schuldenplanung')}</details>`
 const picker=by('debtPlace'),year=by('debtYear')
 function curve(label,vals){
  const max=Math.max(1,...vals)
  return '<div class="panelH"><h3>'+label+'</h3><div class="debtCurve">'+vals.map((v,i)=>'<div><small>'+euro(v)+'</small><span style="height:'+Math.round(78*v/max)+'px"></span><b>'+(2022+i)+'</b></div>').join('')+'</div></div>'
 }
 function creditPanel(d){
  if(d.older){
   const [a,b,url,label]=d.older
   return '<b>Nur ältere Finanzplanung verfügbar</b><p>'+link(url,label)+' · 2026 '+euro(a)+' · 2027 '+euro(b)+'</p><small>Damals erwartete Beträge. In der aktuellen Übersicht nicht mitgezählt.</small>'
  }
  if(!d.credit)return '<p>Für diesen Ort fehlen geprüfte Angaben zum Kreditansatz.</p>'
  return '<b>Kreditansätze im Kernhaushalt</b>'+d.credit.map((value,k)=>{
   const source=d.creditSources[k]
   const label=source?.[1]||''
   const status=/entwurf|einbringung/i.test(label)?'Entwurf':/vorläufig|vorlage/i.test(label)?'Vorläufig':/beschlossen|verabschiedet/i.test(label)?'Beschlossener Plan':'Plan · Beschlussstand prüfen'
   return '<div class="debtRow"><b>'+(2026+k)+' · '+euro(value)+'</b>'+(source?'<small>'+status+'</small>'+link(...source):'Keine belegte Angabe')+'</div>'
  }).join('')+(d.creditNote?'<p class="debtNote">'+d.creditNote+'</p>':'')
 }
 function render(){
  const n=picker.value,d=n?cities[n]:county,i=+year.value,y=2022+i
  const head=n||'Landkreis Esslingen'
  const diff=d.levy[5]-d.levy[4]
  const coverage=[0,1].map(k=>names.filter(t=>cities[t].credit?.[k]!=null).length)
  const debt=i<4?euro(d.debt[i]):n?'Keine geprüfte Prognose':euro([197990223,190613644][i-4])
  const note=i<4?euro(d.debt[i]/d.pop[i])+' pro Kopf · '+stat(i):n?'Kreditaufnahmen sind keine Schuldenstände.':'Kernhaushalt inkl. PPP Pulverwiesen · eigene Abgrenzung'
  const levy=i===0?'Keine geprüfte Aufteilung':rates[i]+' % · '+(i===5&&!n?link(urls[3],'Fortschreibung'):levySource(i))
  panel.querySelector('#debtValues').innerHTML=`
   <h3>${head} · ${y}</h3>
   <div class="debtGrid"><div class="panelH">${i<4?'Schulden · amtlicher Ist-Wert':'Schulden · Prognose'} zum 31.12.<strong>${debt}</strong><small>${note}</small></div>
   <div class="panelH">Kreisumlage · ${n?'Zahlung':'Einnahme'} · ${i===5?(n?'Entwurf':'Vorlage'):'Plan'}<strong>${euro(d.levy[i])}</strong><small>${levy}</small></div></div>
   ${i===5?'<p class="debtNote">Die Ortswerte im Entwurf ergeben 373.835.996 €. Die spätere Vorlage nennt 370.700.200 € für den Kreis. Die Ortswerte wurden nicht anteilig umgerechnet.</p>':''}
   <div class="debtGrid">${curve(head+' · Ist',d.debt)}${curve('44 Kommunen zusammen · Ist',sum)}</div>
   <small>Jede Grafik hat eine eigene Skala ab 0 €. Der Landkreis ist in der Summe der Kommunen nicht enthalten.</small>
   <div class="panelH"><h3>Kreisumlage · Planvergleich</h3>
   <div class="debtRow"><b>2026 · 34,3 %</b><span>${euro(d.levy[4])}</span></div>
   <div class="debtRow"><b>2027 · 35,6 % · ${n?'Entwurf':'Vorlage'}</b><span>${euro(d.levy[5])}</span></div>
   <div class="debtRow"><b>Änderung</b><b>${diff>0?'+':''}${euro(diff)}</b></div>
   <small>Der Hebesatz steigt um 1,3 Prozentpunkte. Auch die Steuerkraftsumme verändert sich.</small></div>
   <div class="panelH"><h3>Finanzplanung 2026 und 2027</h3>
   ${n?creditPanel(d): '<p>Der Kreis rechnet einschließlich Investitionskostenzuschüssen für die medius Kliniken mit einer Gesamtverschuldung von <b>243.308.022 €</b> Ende 2026 und <b>231.014.601 €</b> Ende 2027. Die Abgrenzung weicht von der amtlichen Statistik ab.</p>'+link(urls[5],'Fortschreibung · Anlage 3')}
   <p>Die Angaben zeigen neue Kreditermächtigungen oder geplante Einzahlungen laut Finanzplan, teils einschließlich vergleichbarer Vorgänge. Ein Ansatz von 0 € schließt Abrufe aus Vorjahren nicht aus. Tilgungen verändern den Schuldenstand ebenfalls. „k. A.“ bedeutet fehlender Nachweis.</p></div>
   <details class="rrInfoPanel"><summary>Alle 44 Kommunen · ${y}</summary><p>${i<4?'Ist-Schulden zum 31.12.':'Kreditansatz laut Planung'} und Kreisumlage ${i===5?'(Entwurf)':'(Plan)'}</p>
   ${i>3?'<p>Kreditangaben für '+coverage[i-4]+' von 44 Kommunen. Fehlende Werte werden nicht als null gezählt.</p>':''}
   <div class="debtTable">
    <div class="debtColumns" aria-hidden="true"><span>Kommune</span><span>${i<4?'Schulden':'Kreditansatz'}</span><span>Kreisumlage</span></div>
    ${names.map((name,j)=>{
      const a=cities[name]
      return `<div class="debtRow debtColumns">
       <button type="button" data-town="${j}">${name} →</button>
       <span><small>${i<4?'Schulden':'Kreditansatz'}</small>${euro(i<4?a.debt[i]:a.credit?.[i-4])}</span>
       <span><small>Kreisumlage</small>${euro(a.levy[i])}</span>
       ${i>3&&a.older?'<small>Ältere Planung verfügbar</small>':''}
      </div>`
    }).join('')}
   </div></details>`
 }
 panel.onchange=e=>{e.stopPropagation();render()}
 panel.onclick=e=>{const b=e.target.closest('[data-town]');if(b){picker.value=names[+b.dataset.town];render();picker.focus()}}
 const finance=document.createElement('section')
 finance.id='hhFinancePanel'
 finance.hidden=true
 panel.after(finance)
 const button=by('hhProfile').cloneNode(false)
 button.id='hhFinance'
 button.textContent='Finanzprofil'
 by('hhProfile').after(button)
 finance.innerHTML='<div class="gridH"><label>Kommune<select id="financeTown"></select></label><label>Bezugsjahr<select id="financeYear"></select></label></div><div class="hhCards" aria-live="polite"></div>'
 const city=by('financeTown'),period=by('financeYear')
 for(const name of names)city.add(new Option(name,name))
 for(const y of [2025,2024,2023,2022])period.add(new Option(y,y))
 const fmt=(v,unit=' €')=>v==null?'k. A.':v.toLocaleString('de-DE',{maximumFractionDigits:unit===' %'?1:2})+unit
 function indicators(name,i){
  const d=cities[name],r=show.annual?.[name]?.find(x=>x.year===2022+i),inv=r?.investment
  const pop=d.pop[i],levy=d.levy[i]
  return [
   ['Schulden je Einwohner',d.debt[i]/pop],
   ['Investitionen je Einwohner',inv?inv.actual/100/pop:null],
   ['Personalaufwandsquote',r?.staff?100*r.staff[0]/r.actual[1]:null,' %'],
   ['Ordentliches Ergebnis je Einwohner',r?r.actual[2]/100/pop:null],
   ['Planumsetzung Investitionen',inv?.plan?100*inv.actual/inv.plan:null,' %',inv?.updated],
   ['Kreisumlage je Einwohner · Plan',levy==null?null:levy/pop],
   ['Steuerkraftsumme je Einwohner · Plan',i?d.taxBase[i]/pop:null]
  ]
 }
 function profile(){
  const name=city.value,y=+period.value,i=y-2022,d=cities[name],pop=d.pop[i]
  const record=show.annual?.[name]?.find(x=>x.year===y)
  const peers=names.filter(n=>n!==name&&Math.abs(cities[n].pop[i]-pop)<=pop*.25)
  const sample=peers.map(n=>indicators(n,i))
  const prior=i?indicators(name,i-1):[]
  const source=(page,label)=>link(record.url+'#page='+page,label+' · S. '+page)
  const rows=indicators(name,i).map(([label,value,unit,basis],k)=>{
   const values=sample.map(a=>a[k]).filter(a=>a[3]===basis&&Number.isFinite(a[1])).map(a=>a[1]).sort((a,b)=>a-b)
   const n=values.length,m=Math.floor(n/2)
   const median=n>=3?(values[m]+values[n-1-m])/2:null
   const prev=prior[k]
   const delta=prev&&basis===prev[3]&&prev[1]!=null&&value!=null?value-prev[1]:null
   return '<div class="financePeriod"><div class="lineH"><b>'+label+'</b><strong>'+fmt(value,unit)+'</strong></div><small>'+
    (delta==null?'':(delta>0?'+':'')+fmt(delta,unit?' Prozentpunkte':' €')+' zum Vorjahr · ')+
    (value==null?'Kein vergleichbarer Wert':median==null?'Zu wenige Vergleichswerte ('+n+')':'Median '+fmt(median,unit)+' · '+n+' Orte')+'</small></div>'
  }).join('')
  const result=finance.lastElementChild
  result.innerHTML='<article class="rowH"><h3>'+name+' · '+y+'</h3><p>'+fmt(pop,'')+' Einwohner am 30.06. · Kernhaushalt</p>'+rows+
   (!record?'<p>Für dieses Jahr fehlt ein geprüfter Jahresabschluss.</p>':'')+
   '<details class="hhSources"><summary>Vergleichsgruppe und Berechnung</summary><p>Andere Orte mit bis zu 25 % mehr oder weniger Einwohnern im selben Jahr. Median ab drei belegten Werten je Kennzahl. Bei der Planumsetzung zählt nur dieselbe Ansatzart.</p><p>'+(peers.join(' · ')||'Keine passenden Orte')+'</p>'+
   '<p>Schulden zum 31.12. beim nichtöffentlichen Bereich. Personalaufwand geteilt durch ordentliche Aufwendungen. Planumsetzung misst Investitionsauszahlungen im Verhältnis zum Ansatz, keinen Baufortschritt.</p>'+
   (i?'<p>Kreisumlage laut Planung '+euro(d.levy[i])+'. Steuerkraftsumme laut Anlage 10 '+euro(d.taxBase[i])+'. Hebesatz '+rates[i]+' %. Die Einwohnerzahl stammt aus der Schuldenstatistik des Bezugsjahres. Der Kreisplan kann einen anderen Stichtag verwenden.</p>':'<p>Für 2022 fehlt die Aufteilung der Kreisumlage.</p>')+
   [stat(i),i?levySource(i):'',record?source(record.pages[2],'Ergebnis'):'',record?.staff?source(record.staff[1],'Personal'):'',record?.investment?source(record.investment.pages[0],'Investitionen'):''].filter(Boolean).join(' · ')+'</details></article>'+
   '<article class="rowH"><h3>Entwicklung · 2022–2025</h3><p>Schulden und Investitionen je Einwohner</p>'+
   d.pop.map((_,j)=>{const a=indicators(name,j);return '<div class="financePeriod"><b>'+(2022+j)+'</b><div class="lineH"><span>Schulden '+fmt(a[0][1])+'</span><span>Investitionen '+fmt(a[1][1])+'</span></div></div>'}).join('')+'</article>'
 }
 finance.onchange=e=>{e.stopPropagation();profile()}
 button.onclick=()=>{
  const selected=by('hhProfile').getAttribute('aria-pressed')==='true'?by('hhCity').selectedOptions[0]?.text:picker.value
  if(names.includes(selected))city.value=selected
  show(false)
  by('hhRegular').hidden=true
  for(const id of ['hhCompare','hhProfile','hhTrend','hhAlerts'])by(id).setAttribute('aria-pressed','false')
  finance.hidden=false
  button.setAttribute('aria-pressed','true')
  hero.innerHTML='<b>2022–2025 · 44 KOMMUNEN</b><h2>Finanzprofil</h2>Entwicklung und Vergleich mit ähnlich großen Orten'
  profile()
 }
 function show(on){
  finance.hidden=true
  by('hhFeePanel').hidden=true
  by('hhFees').setAttribute('aria-pressed','false')
  button.setAttribute('aria-pressed','false')
  panel.hidden=!on;by('hhRegular').hidden=on
  tab.setAttribute('aria-pressed',String(on))
  hero.innerHTML=on?'<b>2022–2027 · LANDKREIS ESSLINGEN</b><h2>Verschuldung &amp; Kreisumlage</h2>44 Kommunen und der Landkreis':initial
  if(on){
   for(const id of ['hhCompare','hhProfile','hhTrend','hhAlerts'])by(id).setAttribute('aria-pressed','false')
   render()
  }
 }
 tab.onclick=()=>show(true)
 return show
}
