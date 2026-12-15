'use strict';
// Match the named actor next to the motion, never a party elsewhere in the subject.
const actorRules=[
 ['Jugendgemeinderat',/jugendgemeinderat(?:es|s)?/i],
 ['Verwaltung',/(?:stadt|gemeinde)?verwaltung/i],
 ['Die Linke/FÜR',/(?:die )?linke\s*\/\s*FÜR(?: esslingen| ES)?/i],
 ['Die Linke',/die linke/i],['FÜR',/FÜR/],
 ['WIR + Sportplätze erhalten',/wir\s*(?:\+|\/|und)\s*sportplätze erhalten/i],
 ['Wernauer Bürgerliste / Junge Bürger',/(?:wernauer bürgerliste|WBL)\s*\/\s*(?:junge bürger|JB)/i],
 ['Wernauer Bürgerliste',/wernauer bürgerliste/i],['Junge Bürger',/jungen? bürger/i],
 ['LE Bürger / DiB',/(?:l\.?\s*e\.?[ -]*bürger|liste engagierter? bürger)\s*(?:\/|und)\s*(?:dib|demokratie in bewegung)/i],
 ['NL/Grüne',/NL\s*\/\s*grüne/i],['Grüne / Unabhängige',/grüne\s*\/?\s*unabhängige/i],
 ['Grüne',/(?:bündnis\s*[‘’']?90\s*\/?\s*)?(?:die )?grünen?/i],
 ['Freie Wähler / FDP',/(?:freie[n]? wähler|fwv?)\s*\/\s*fdp/i],
 ['Freie Wählervereinigung Wernau',/freien? wählervereinigung(?: wernau)?/i],['Freie Wähler',/freien? wähler/i],['Freie Bürger Liste Neckartenzlingen',/freie bürger liste neckartenzlingen/i],
 ['NT14',/NT\s*14/i],['FDP/Volt',/fdp\s*\/\s*volt/i],
 ...['CDU','SPD','AfD','FDP','UWV','OGL','FWV','FW','IGL'].map(n=>[n,new RegExp(n,'i')])
].map(([n,re])=>[n,new RegExp('^(?:'+re.source+')(?![a-zäöüß])',re.flags)])
function actors(text){
 const labels=[]
 let rest=text
 while(rest){
  rest=rest.replace(/^(?:(?:der|des|von|Fraktionsgemeinschaft|Fraktionen|Fraktion|Gemeinderatsfraktion|Gruppe|Gruppierung|zum Haushalt)\s+|20\d\d\s+|[„"“: ]+)*/i,'')
  const rule=actorRules.find(([,re])=>re.test(rest))
  if(!rule)break
  labels.push(rule[0])
  rest=rest.replace(rule[1],'').replace(/^(?:[- ](?:Gemeinderats)?Fraktion)?[“”"]?\s*/i,'')
  const join=rest.match(/^(?:,|&|und\b|sowie\b|gemeinsam mit\b)\s*/i)
  if(!join)break
  rest=rest.slice(join[0].length)
 }
 return [...new Set(labels)]
}
function identify(row){
 const [city,t,n,title]=row
 const typed=/^(Fraktionsantrag|Haushaltsantrag|Änderungsantrag|Antrag )/.test(t)
 const info={typed,names:[],joint:false,evidence:'',related:typed}
 const named=t.match(/^(?:Fraktionsantrag|Antrag) (.+)$/)
 if(named){info.names=actors(named[1]);if(info.names.length)info.evidence='Dokumenttyp'}
 if(t==='Sitzungsbericht')return info
 const text=title.replace(/\s+/g,' ')
 const marker=/(?<![a-zäöüß])(?:HH[- ]*|Haushalts|Änderungs|Berichts|Fraktions|Ergänzungs|Dringlichkeits|Zusatz|Beschluss)?(?:Berichts)?antrag(?:s|e)?\b/gi
 const matches=[...text.matchAll(marker)]
 if(!matches.length)return info
 const m=matches[0]
 const before=text.slice(0,m.index),after=text.slice(m.index+m[0].length)
 const collective=/(?:interfraktionell\w*|gemeinsam\w*)\s*$/i.test(before)
 if(!typed && (/Anträge der Fraktionen.*1\..*2\./i.test(text)||matches.slice(1).some(x=>actors(text.slice(x.index+x[0].length)).length))){
  info.multi=true;info.related=true;return info
 }
 const list=actors(after.replace(/^ zur Videoüberwachung der Fraktion /i," "))
 const prior=before.match(/\b(CDU|SPD|FDP|AfD|Grüne|Verwaltung|Stadtverwaltung|Gemeindeverwaltung)(?:[- ]Fraktion)?[- ]$/i)
 if(!list.length && prior)list.push(...actors(prior[1]))
 if(!info.evidence && list.length){info.names=list;info.evidence='Titel'}
 info.joint=collective||info.names.length>1
 info.related=typed||!!info.evidence||collective||/haushaltsantrag|fraktionsantrag|HH-\s*Antrag|Antrag der Fraktion/i.test(text)
 return info
}
function buildAuthors(data){
 const map=new Map(data.map(r=>[r,identify(r)]))
 const references=new Map()
 const norm=s=>s.toLowerCase().replace(/[^a-zäöüß0-9]/g,'')
 for(const r of data){
  if(r[0]!=='Esslingen am Neckar'||!/^HH\/\d+\/\d{4}\b/.test(r[2]))continue
  const key=r[2].split(' ')[0]
  if(!references.has(key))references.set(key,[])
  references.get(key).push(r)
 }
 for(const [r,a] of map){
  if(r[0]!=='Esslingen am Neckar'||r[1]!=='Haushaltsantrag'||!r[2].startsWith('HA/')||a.evidence||a.joint)continue
  const key='HH'+r[2].slice(2), title=norm(r[3])
  if(title.length<15)continue
  const related=(references.get(key)||[]).filter(x=>x[4]===r[4]&&norm(x[3]).endsWith(title))
  const ref=related[0]
  if(!ref)continue
  const peer=map.get(ref)
  if(!peer.names.length||!related.every(x=>map.get(x).names.join('|')===peer.names.join('|')))continue
  Object.assign(a,{names:peer.names,joint:peer.joint,evidence:'Verknüpfung',ref})
 }
 return map
}
