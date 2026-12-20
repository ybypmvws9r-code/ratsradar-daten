function startBudget(data,standalone=false){
 const by=id=>document.getElementById(id)
 const root=document.createElement('section')
 root.id='hh100'
 if(standalone)document.body.append(root)
 else{
  const tab=document.createElement('button')
  tab.textContent='Haushaltsradar';tab.id='hhTab';tab.setAttribute('aria-pressed','false')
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
 const topics={"3650": "Kinderbetreuung", "3620": "Jugendarbeit", "3680": "Kooperation und Vernetzung", "3140": "Soziale Einrichtungen", "3160": "Förderung sozialer Träger", "3180": "Sonstige soziale Hilfen", "2110": "Allgemeinbildende Schulen", "2120": "Sonderpädagogische Schulen", "2140": "Schülerbezogene Leistungen", "2150": "Sonstige schulische Aufgaben", "2710": "Volkshochschule", "2520": "Museen", "2521": "Archiv", "2610": "Theater", "2620": "Musikpflege", "2630": "Musikschulen", "2720": "Bibliotheken", "2730": "Kulturpädagogik", "2810": "Sonstige Kulturpflege", "2910": "Kirchen und Religionsgemeinschaften", "4210": "Sportförderung", "4241": "Sportstätten", "4240": "Bäder", "4110": "Krankenhäuser", "4120": "Gesundheitseinrichtungen", "4140": "Gesundheitsförderung", "5410": "Gemeindestraßen", "5430": "Landesstraßen", "5450": "Straßenreinigung und Winterdienst", "5460": "Parken", "5470": "Verkehrsbetriebe und ÖPNV", "5490": "Sonstige Verkehrseinrichtungen und öffentliche Toiletten", "5510": "Öffentliches Grün und Landschaftsbau", "5520": "Gewässer", "5530": "Friedhofs- und Bestattungswesen", "5540": "Naturschutz und Landschaftspflege", "5550": "Forstwirtschaft", "5551": "Landwirtschaft", "5610": "Umweltschutzmaßnahmen", "5110": "Stadtentwicklung und Planung", "5111": "Flächen- und Grundstücksordnung", "5210": "Bauordnung", "5220": "Wohnungsbauförderung", "5230": "Denkmalschutz", "5310": "Stromversorgung", "5320": "Gasversorgung", "5330": "Wasserversorgung", "5340": "Fernwärme", "5350": "Kombinierte Versorgung", "5360": "Telekommunikation", "5370": "Abfallwirtschaft", "5380": "Abwasserbeseitigung", "1210": "Statistik und Wahlen", "1220": "Ordnungswesen", "1221": "Verkehrswesen", "1222": "Einwohnerwesen", "1223": "Personenstandswesen", "1224": "Grundbuchwesen", "1225": "Sozialversicherung", "1226": "Verbraucherschutz", "1260": "Brandschutz", "1261": "Kleiderkammer", "1270": "Rettungsdienst", "1280": "Katastrophenschutz", "5710": "Wirtschaftsförderung", "5730": "Allgemeine Einrichtungen", "5750": "Tourismus", "1110": "Steuerung", "1111": "Gremienarbeit", "1112": "Steuerungsunterstützung", "1113": "Rechnungsprüfung", "1114": "Zentrale Funktionen", "1120": "Organisation und EDV", "1121": "Personalwesen", "1122": "Finanzverwaltung", "1123": "Justiziariat", "1124": "Gebäudemanagement", "1125": "Bauhof und Werkstätten", "1126": "Zentrale Dienstleistungen", "1130": "Presse- und Öffentlichkeitsarbeit", "1132": "Abgabewesen", "1133": "Grundstücksmanagement", "6110": "Steuern, Zuweisungen und Umlagen", "6120": "Sonstige allgemeine Finanzwirtschaft", "6130": "Abwicklung der Vorjahre"}
 const groups={"Kinder und Soziales": ["3650", "3620", "3680", "3140", "3160", "3180"], "Schule und Bildung": ["2110", "2120", "2140", "2150", "2710"], "Kultur und Religion": ["2520", "2521", "2610", "2620", "2630", "2720", "2730", "2810", "2910"], "Sport und Gesundheit": ["4210", "4241", "4240", "4110", "4120", "4140"], "Mobilität": ["5410", "5430", "5450", "5460", "5470", "5490"], "Umwelt und Natur": ["5510", "5520", "5530", "5540", "5550", "5551", "5610"], "Stadtentwicklung und Bauen": ["5110", "5111", "5210", "5220", "5230"], "Ver- und Entsorgung": ["5310", "5320", "5330", "5340", "5350", "5360", "5370", "5380"], "Sicherheit und Ordnung": ["1210", "1220", "1221", "1222", "1223", "1224", "1225", "1226", "1260", "1261", "1270", "1280"], "Wirtschaft und Tourismus": ["5710", "5730", "5750"], "Verwaltung": ["1110", "1111", "1112", "1113", "1114", "1120", "1121", "1122", "1123", "1124", "1125", "1126", "1130", "1132", "1133"], "Allgemeine Finanzwirtschaft": ["6110", "6120", "6130"]}
 const measures=['Anteil am Gesamtaufwand','Ordentlicher Aufwand','Ordentliche Erträge','Deckungslücke','Nettoressourcenbedarf','Aufwand je Einwohner']
 const notes=['Ordentlicher Aufwand der Produktgruppe in Prozent des ordentlichen Gesamtaufwands im Kernhaushalt.','Einschließlich Abschreibungen, vor internen Verrechnungen. Investitionsauszahlungen sind separat zu betrachten.','Zugeordnete Erträge wie Gebühren und Zuschüsse vor internen Verrechnungen.','Ordentlicher Aufwand abzüglich ordentlicher Erträge. Negative Beträge zeigen Überschüsse.','Einschließlich interner Leistungen und kalkulatorischer Kosten. Negative Beträge zeigen Überschüsse.','Ordentlicher Aufwand je Einwohner am 31.12.2025.']
 const euro=n=>n.toLocaleString('de-DE')+' €',pct=n=>n.toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})+' %'
 const directory=[["Aichwald","https://www.aichwald.de/site/Aichwald-Responsive/get/params_E1745121818/21002563/Haushaltsplan%202026%20-%20Haushaltseinbringung.pdf","Planlink"],["Altbach","https://altbach.ris-portal.de/sitzungen?p_p_id=RisSitzung&p_p_lifecycle=2&p_p_state=normal&p_p_mode=view&p_p_cacheability=cacheLevelPage&_RisSitzung_sitzungId=220377&_RisSitzung_resource=singleDocument&_RisSitzung_schriftgutId=2833737","Planlink"],["Altdorf","https://gemeinde-altdorf.ris-portal.de/web/guest/sitzungen?sitzungId=183704","Vorgang / Bericht"],["Altenriet","https://www.altenriet.de/fileadmin/Website/Dateien/Gemeinderat/2026/TOP_2_Haushaltsgenehmigung_2026.pdf","Vorgang / Bericht"],["Bempflingen","https://bempflingen.ris-portal.de/web/guest/sitzungen?sitzungId=194729","Vorgang / Bericht"],["Beuren","https://www.beuren.de/fileadmin/Dateien/Website_2021_B%C3%BCrger/Dateien/Rathaus_Service/Haushalt_Finanzen/Haushaltsplan_mit_Seitenzahlen.pdf","Planlink"],["Bissingen an der Teck","https://bissingen-teck.ris-portal.de/sitzungen?p_p_id=RisSitzung&p_p_lifecycle=2&p_p_state=normal&p_p_mode=view&p_p_cacheability=cacheLevelPage&_RisSitzung_sitzungId=193376&_RisSitzung_resource=singleDocument&_RisSitzung_schriftgutId=2499025","Planlink"],["Denkendorf","https://denkendorf.ris-portal.de/sitzungen?p_p_id=RisSitzung&p_p_lifecycle=2&p_p_state=normal&p_p_mode=view&p_p_cacheability=cacheLevelPage&_RisSitzung_sitzungId=186659&_RisSitzung_resource=singleDocument&_RisSitzung_schriftgutId=2488054","Planlink"],["Erkenbrechtsweiler","https://erkenbrechtsweiler.ris-portal.de/sitzungen?p_p_id=RisSitzung&p_p_lifecycle=2&p_p_state=normal&p_p_mode=view&p_p_cacheability=cacheLevelPage&_RisSitzung_sitzungId=188403&_RisSitzung_resource=singleDocument&_RisSitzung_schriftgutId=2541767","Planlink"],["Esslingen am Neckar","https://www.esslingen.de/site/Esslingen_Layout_2022/get/params_E-138285999_Dattachment/25060097/Haushaltsplan%20und%20Satzung%20-%20DHH%202026-2027.pdf","Planlink"],["Filderstadt","https://filderstadt.gremien.info/meeting/2326","Vorgang / Bericht"],["Frickenhausen","https://frickenhausen.ris-portal.de/sitzungen?p_p_id=RisSitzung&p_p_lifecycle=2&p_p_state=normal&p_p_mode=view&p_p_cacheability=cacheLevelPage&_RisSitzung_sitzungId=192499&_RisSitzung_resource=singleDocument&_RisSitzung_schriftgutId=2675835","Planlink"],["Großbettlingen","https://www.grossbettlingen.de/fileadmin/Dateien/Website/Dateien/Ortsrecht/Gesamtwerk_mit_EigB_2026.pdf","Planlink"],["Holzmaden","https://holzmaden.ris-portal.de/sitzungen?p_p_id=RisSitzung&p_p_lifecycle=2&p_p_state=normal&p_p_mode=view&p_p_cacheability=cacheLevelPage&_RisSitzung_sitzungId=201675&_RisSitzung_resource=singleDocument&_RisSitzung_schriftgutId=2880917","Planlink"],["Köngen","https://www.koengen.de/","Gemeindewebsite"],["Kohlberg","https://www.kohlberg.de/","Gemeindewebsite"],["Leinfelden-Echterdingen","https://www.leinfelden-echterdingen.sitzung-online.de/vo020?VOLFDNR=2780&refresh=false","Vorgang / Bericht"],["Lenningen","https://meeting-mobile.de/mm/lenningen/ris_web.nsf/meeting_doc.xsp?documentId=7D6EB1342A3A4B5BC1258DAB0024119F&action=openDocument","Vorgang / Bericht"],["Lichtenwald","https://daten2.verwaltungsportal.de/dateien/seitengenerator/7b64653e3e94908dde22fe49f5405f62221630/2026_-_Haushalts-_und_Wirtschaftsplan_komplett.pdf"," · Plan 2026"],["Neckartailfingen","https://www.neckartailfingen.de/fileadmin/Dateien/Website/Dateien/Satzungen/HHPlan_2026_compressed-1.pdf","Planlink"],["Neckartenzlingen","https://www.neckartenzlingen.de/fileadmin/Dateien/Neckartenzlingen/Dateien/Haushalt/2026_Haushalt_Neckartenzlingen.pdf","Planlink"],["Neidlingen","https://neidlingen.ris-portal.de/sitzungen?p_p_id=RisSitzung&p_p_lifecycle=2&p_p_state=normal&p_p_mode=view&p_p_cacheability=cacheLevelPage&_RisSitzung_sitzungId=194902&_RisSitzung_resource=singleDocument&_RisSitzung_schriftgutId=2503683","Planlink"],["Neuffen","https://neuffen.ris-portal.de/sitzungen?p_p_id=RisSitzung&p_p_lifecycle=2&p_p_state=normal&p_p_mode=view&p_p_cacheability=cacheLevelPage&_RisSitzung_sitzungId=185876&_RisSitzung_resource=singleDocument&_RisSitzung_schriftgutId=2592175","Planlink"],["Neuhausen a.d.F.","https://neuhausen-fildern.ris-portal.de/sitzungen?p_p_id=RisSitzung&p_p_lifecycle=2&p_p_state=normal&p_p_mode=view&p_p_cacheability=cacheLevelPage&_RisSitzung_sitzungId=184223&_RisSitzung_resource=singleDocument&_RisSitzung_schriftgutId=2488287","Planlink"],["Nürtingen","https://www.nuertingen.de/fileadmin/Dateien/PDF-Dateien/2_Rathaus_und_Buergerservice/Stadtkaemmerei/Haushaltsplan/HHPL_2026_2027_Endfassung.pdf","Planlink"],["Oberboihingen","https://www.oberboihingen.de/fileadmin/Dateien/Website/Dateien/Haushalt/2026/Haushaltsplan_2026_unterschrieben.pdf","Planlink"],["Ohmden","https://www.gemeinde-ohmden.de/fileadmin/Website/Bilder/Haushalt/Haushaltsplan_2026_Gesamtwerk_Endfassung.pdf","Planlink"],["Owen","https://owen.ris-portal.de/sitzungen?p_p_id=RisSitzung&p_p_lifecycle=2&p_p_state=normal&p_p_mode=view&p_p_cacheability=cacheLevelPage&_RisSitzung_sitzungId=197575&_RisSitzung_resource=singleDocument&_RisSitzung_schriftgutId=2481253","Planlink"],["Plochingen","https://www.plochingen.de/site/Plochingen-Layout-2019/get/documents_E-1107736522/plochingen/dictionaries/Haushaltssatzungen_Einbringungen/Stadt%20Plochingen%20Haushaltsplan%202026%20und%202027.pdf","Planlink"],["Schlaitdorf","https://www.schlaitdorf.de/site/Schlaitdorf-Internet-2020/get/params_E-1650305670_Dattachment/25375795/TOP%202%2007.%20DS%C3%96%2030%20%20-%20%2006.07.2026%20%20%20Finanzzwischenbericht%20zum%20Haushaltsjahr%202026.pdf","Vorgang / Bericht"],["Unterensingen","https://www.unterensingen.de/","Gemeindewebsite"],["Weilheim a. d. Teck","https://www.weilheim-teck.de/fileadmin/Dateien/Dateien/Haushaltsplan/Haushaltsplanentwurf_2026.pdf","Planlink"],["Wernau (Neckar)","https://www.wernau.de/medien/dokumente/amt-fuer-finanzen-und-personal/haushaltsplaene/0-haushaltsplan-inkl.-wirtschaftsplaene-2026-stand-beschlussfassung-26.01.2026.pdf?cid=2b7"," · Plan 2026"]]
 const archive=/*BUDGET_HISTORY*/{}
 const years=[2022,2023,2024,2025,2026]
 const allCities=directory.map(([name],i)=>data.find(d=>d.name===name)||{name,id:100+i,values:{}})
 function point(d,k,y){
  const v=y===2026?d.values[k]?.[0]:y===2025?d.both?.[k]?.[0]:d['year'+(y-2000)]?.values[k]?.[0]
  return v??archive[d.name]?.find(doc=>doc.year===y&&doc.values[k])?.values[k][0]
 }
 const ids=Object.values(groups).flat().filter(n=>allCities.some(d=>years.some(y=>point(d,n,y)!=null)))
 let profile=false
 const opts=(arr,fn)=>arr.map((x,i)=>'<option value="'+x+'">'+fn(x,i)+'</option>').join('')
 root.innerHTML=`<style>
 #hh100{color:#193c38;line-height:1.5;overflow-wrap:anywhere}#hh100 *{box-sizing:border-box;min-width:0}#hh100 [hidden]{display:none!important}
 #hh100 .heroH{display:flex;align-items:center;justify-content:space-between;color:white;background:linear-gradient(112deg,#104946,#176c60);padding:24px 28px;border-radius:18px;margin:18px 0}
 #hh100 h2{color:white;font:bold clamp(26px,4vw,40px)/1.2 Georgia;margin:7px 0}#hh100 small{font-size:13px;color:#516c67}
 #hh100 .gridH{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:14px 0}#hh100 label{font-size:14px;font-weight:650}
 #hh100 select{width:100%;font:inherit;background:white;color:#18453f;padding:9px 5px;border:1px solid #aac3bc;border-radius:7px;margin-top:4px}
 #hh100 button{background:#e5efeb;color:#104b45;border:0;padding:10px 13px;border-radius:8px;font:inherit;font-weight:bold;cursor:pointer;margin:0 6px 6px 0}
 #hh100 button[aria-pressed=true]{color:white;background:#104c49}
 #hh100 .panelH{background:white;border:1px solid #d5e5df;border-radius:14px;padding:8px 18px;margin:14px 0}
 #hh100 summary{cursor:pointer}#hh100 .hhSources>summary,#hh100 .rowH>summary,#hhRegular details:not(.rrInfoPanel)>summary{list-style:none}#hhRegular details:not(.rrInfoPanel)>summary::-webkit-details-marker{display:none}#hh100 .rowH{padding:14px 0;border-bottom:1px solid #dfece7}
 #hh100 .lineH{display:flex;justify-content:space-between;gap:8px;align-items:baseline}#hh100 .lineH strong{white-space:nowrap;flex-shrink:0}
 #hh100 .trackH{height:10px;border-radius:6px;background:#edf3ef;margin:7px 0;overflow:hidden}#hh100 .trackH i{display:block;height:100%;background:#167569;border-radius:6px}
 #hh100 a{color:#076452;text-decoration:underline;margin-right:12px}#hh100 .warnH{border-left:3px solid #e5a331;background:#fff8e6;color:#654208;padding:10px 14px;font-size:14px;margin:10px 0}
 #hh100 .innerH{font-size:14px;padding:8px;background:#f4f8f6}#hh100 .innerH div{padding:4px}
 #hh100 .heroH svg{position:static;display:block;flex:0 0 27%;width:27%;height:auto;max-width:250px}#hh100 .heroH>div{color:white}#hh100 .heroH b,#hh100 .lineH b{background:none;color:inherit;padding:0} @media(max-width:670px){#hh100 .heroH{display:block}#hh100 .heroH svg{width:144px;margin:12px auto 0}#hh100 .gridH{grid-template-columns:1fr}#hh100 .heroH{padding:16px}#hh100 .lineH{flex-wrap:wrap;font-size:14px}#hh100 .panelH{padding:6px 12px}}

 #hh100 #hhResult .rowH,#hh100 #hhResult .rowH summary{margin:0;line-height:1.4}
 #hh100 #hhResult .rowH summary{padding:0}
 #hh100 :is(#hhResult,#hhAnnualPanel,#hhFinancePanel) .lineH{flex-wrap:wrap;gap:4px 12px}
 #hh100 :is(#hhResult,#hhAnnualPanel,#hhFinancePanel) .lineH b{font-size:18px!important;line-height:1.35;color:#103f3b;font-weight:700;letter-spacing:normal;overflow-wrap:anywhere}
 #hh100 :is(#hhResult,#hhAnnualPanel,#hhFinancePanel) strong{font-size:14px!important;font-weight:600;letter-spacing:normal;line-height:1.4;margin:0;padding:0;font-variant-numeric:tabular-nums;color:#345651}
 #hh100 :is(#hhResult,#hhAnnualPanel,#hhFinancePanel) .lineH strong{margin-left:auto}
 #hh100 :is(#hhResult,#hhAnnualPanel,#hhFinancePanel) .lineH small{font-size:13px;font-weight:500;letter-spacing:normal}
 #hh100 :is(#hhResult,#hhAnnualPanel,#hhFinancePanel) .lineH small:last-child{margin-left:auto;color:#076452}
 @media(max-width:540px){#hh100 :is(#hhResult,#hhAnnualPanel,#hhFinancePanel) .lineH b{font-size:17px!important}#hh100 :is(#hhResult,#hhAnnualPanel,#hhFinancePanel) .panelH{padding:6px 12px}}
 #hh100 [hidden]{display:none!important}
 #hh100 .hhCards{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;margin:14px 0}
 #hh100 :is(#hhResult,#hhAnnualPanel,#hhFinancePanel) .hhCards>.rowH{background:white;border:1px solid #d5e5df;border-radius:14px;padding:clamp(14px,2vw,22px);overflow-wrap:anywhere}
 #hh100 .hhSources{background:#edf4f6;border-radius:10px;padding:0 14px;margin:12px 0 0}
 #hh100 :is(#hhResult,#hhAnnualPanel,#hhFinancePanel) .hhSources>summary{display:flex;align-items:center;gap:8px;min-height:44px;font:600 14px/1.4 var(--rr-font);color:#104c49}
 #hh100 .hhSources>summary::before,#hh100 details.rowH>summary small:last-child::before{content:"";display:inline-block;border:5px solid transparent;border-left:7px solid currentColor;border-right:0;margin-right:3px}
 #hh100 .hhSources[open]>summary::before,#hh100 details.rowH[open]>summary small:last-child::before{transform:rotate(90deg)}
 #hh100 .hhSources[open]{padding-bottom:10px}
 #hh100 .hhSources p:last-child{margin-bottom:0}
 #hh100 .hhSources button{max-width:100%;white-space:normal}
 #hh100 .hhCurve{position:relative;height:100px;margin:12px auto 0;max-width:620px}
 #hh100 .hhCurve svg{width:100%;height:100%;display:block}
 #hh100 .hhCurve i{position:absolute;background:#126e63;border:2px solid white;width:12px;height:12px;border-radius:50%;transform:translate(-50%,-50%);box-shadow:0 0 0 1px #126e63}
 #hh100 .hhNumbers{max-width:620px;margin:0 auto 14px;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));text-align:center;line-height:1.55}
 #hh100 .hhNumbers b{font-size:clamp(12px,3vw,15px);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
 @media(max-width:720px){
 #hh100 .hhNumbers{display:block}
 #hh100 .hhNumbers div{display:flex;justify-content:space-between;align-items:center;margin:3px 0}
 #hh100 .hhNumbers br{display:none}
 #hh100 .hhCurve{margin-bottom:20px}
 #hh100 .hhCurve span{position:absolute;top:100%;transform:translateX(-50%);font-size:12px}
 }
 @media(min-width:721px){#hh100 .hhCurve span{display:none}}
 </style><div class="heroH"><div><b style="font-size:12px;letter-spacing:1px">PLAN 2022–2026 · LANDKREIS ESSLINGEN</b><h2>Wofür planen die Kommunen Geld ein?</h2>${allCities.filter(d=>years.some(y=>ids.some(k=>point(d,k,y)!=null))).length} Kommunen mit Planwerten · ${ids.length} Produktgruppen</div>
 <svg viewBox="0 0 260 128" aria-hidden="true">
 <circle cx="185" cy="50" r="42" fill="#ffd38a"/>
 <path d="M0 112Q68 28 146 80L260 48V122H0" fill="#418879"/>
 <path d="M0 119L61 83L98 98L162 62L260 106V123H0" fill="#236357"/>
 <path fill="#093f40" d="M9 123V94L32 75L55 94V123ZM47 122V67L100 44L153 67V122ZM87 53V31L100 5L113 31V53Z"/>
 <path d="M99 8V0H118L112 5H100" fill="#ffd38a"/>
 <circle cx="100" cy="37" r="7" fill="#ffe2a2"/><path d="M100 32V37L104 39" stroke="#154e48" fill="none" stroke-width="2"/>
 <path stroke="#97cdb8" d="M49 73H151M50 113H150M61 79V108M76 79V108M124 79V108M139 79V108" stroke-width="6"/>
 <path d="M91 117V95a9 9 0 0 1 18 0v22M25 98v10h6V98M36 98v10h6V98" fill="#ffe09a"/>
 <path d="M39 120H155" stroke="#093f40" stroke-width="8"/>
 <g fill="#ffc76d" stroke="#ad712b" stroke-width="1.5">
 ${[0,1,2,3,4,5].map(i=>'<rect x="144" y="'+(114-i*7)+'" width="47" height="8" rx="4"/>').join('')}
 <circle cx="209" cy="91" r="32"/><circle cx="209" cy="91" r="26" fill="#ffdb8d"/></g>
 <text x="209" y="104" text-anchor="middle" fill="#945819" style="font:700 39px Georgia">€</text></svg></div>
 <button id="hhCompare" aria-pressed="true">Ortsvergleich</button><button id="hhProfile" aria-pressed="false">Kommunalprofil</button>
 <button id="hhTrend">Entwicklung</button><button id="hhAlerts">Auffälligkeiten</button> <button id="hhAnnual" aria-pressed="false">Plan-Ist-Vergleich</button> <button id="hhDebt" aria-pressed="false">Verschuldung &amp; Kreisumlage</button><button id="hhFees" aria-pressed="false">Gebühren</button><section id="hhFeePanel" hidden></section><section id="hhAnnualPanel" hidden></section><section id="hhDebtPanel" hidden></section><div id="hhRegular">
 <div class="gridH" id="hhExtra" hidden><label>Ansicht<select id="hhScope"><option value="towns">Ortsvergleich</option><option value="city">Kommunalprofil</option></select></label><label>Planjahr<select id="hhYear"><option value="curve">Entwicklung 2022–2026</option><option value="both">2025 und 2026</option><option>2022</option><option>2023</option><option>2024</option><option>2025</option><option>2026</option></select></label><label>Vergleichsjahr<select id="hhPeriod"></select></label><label>Sortierung nach<select id="hhRank"><option value="euros">Veränderung in Euro</option><option value="rate">Veränderung in Prozent</option><option value="median">Abstand zum Median</option></select></label></div>
 <div class="gridH"><label id="hhTopicLabel">Aufgabenbereich<select id="hhTopic">${Object.entries(groups).map(([g,list])=>'<optgroup label="'+g+'">'+opts(list.filter(n=>ids.includes(n)),n=>topics[n]+' · '+n)+'</optgroup>').join('')}</select></label><label id="hhCityLabel" hidden>Kommune<select id="hhCity">${opts(data.map((_,i)=>i),i=>data[i].name)}</select></label><label>Kennzahl<select id="hhMetric">${opts(measures.map((_,i)=>i),i=>measures[i])}</select></label></div>
 <div id="hhGroup" class="gridH"><label>Vergleichsgruppe<select id="hhMode"><option value="all">Alle verfügbaren Kommunen</option><option value="peer">Ähnliche Größe (±40 %)</option><option value="own">Eigene Auswahl</option></select></label><label id="hhBaseBox" hidden>Referenzkommune<select id="hhBase">${opts(data.map((_,i)=>i),i=>data[i].name+' · '+data[i].pop.toLocaleString('de-DE')+' EW')}</select></label></div>
 <details id="hhFilter"><summary id="hhCount"></summary><div class="gridH">${allCities.map(d=>'<label><input type="checkbox" checked> '+d.name+'</label>').join('')}</div><button id="hhAll">Alle auswählen</button></details>
 <div class="warnH">Grundpläne 2026 ohne Nachträge · ${data.length} von 33 Kommunen auswertbar. Enthält vorläufige Fassungen. Die Beträge sind geplant. Tatsächliche Kosten liegen erst mit dem Jahresabschluss vor.</div>
 <div id="hhResult" aria-live="polite"></div><details class="rrInfoPanel"><summary>Vergleich und Grenzen</summary><p>Die Auswahl umfasst 33 Kommunen ohne Komm.ONE. Bei Scans sind nur einzeln geprüfte Produktgruppen enthalten. Änderungen der PDF erfordern eine erneute manuelle Prüfung. Die übrigen Werte werden aus den Teilergebnishaushalten gelesen und auf rechnerische Stimmigkeit geprüft. Bei den mit 0000 endenden Produkten wurden nur eindeutige Einzelpositionen berücksichtigt. Ein Wert fehlt beispielsweise bei Scans, uneindeutigen Teilsummen oder abweichender Gliederung. Eigenbetriebe und interne Umlagen können den Vergleich verzerren. Die auswertbaren Produktgruppen bilden einen Ausschnitt des Kernhaushalts. Unterschiedliche Trägerschaften, Eigenbetriebe und interne Umlagen beeinflussen die Werte. Ein kleiner Ansatz allein sagt wenig über die Leistung vor Ort aus. Bei Sportstätten zum Beispiel können Gebäudekosten intern verrechnet werden.</p><p>Die PDF-Seiten zählen ab dem Deckblatt. Die Deckungslücke ist aus den dargestellten Beträgen berechnet. Rundungsabweichungen sind möglich. Die Balken zeigen den Betrag relativ zum größten absoluten Wert der Auswahl. Gold steht für Überschüsse.</p></details>`

 const debtView=typeof setupDebt==="function"?setupDebt(root,by):null
 by("hhDebt").hidden=!debtView
 const closeAnnual=typeof setupAnnual==='function'?setupAnnual(root,by,debtView):null
 by('hhAnnual').hidden=!closeAnnual
 setupFees(root,by,closeAnnual,debtView)
 const has=(d,y)=>ids.filter(k=>point(d,k,y)!=null).length
 const availability=allCities.map(d=>years.map(y=>has(d,y)))
 const jump=(a,b)=>a!=null&&b!=null&&Math.abs(b-a)>=100000&&Math.abs(b-a)>=Math.abs(a)*.5
 const proof=/*CHECKS22*/{}
 const evidence=(d,k,y)=>proof[d.name]?.[k]?.[y]
 const jumps22=[]
 for(const d of allCities)for(const k of ids)for(const y of years.slice(1)){
  const a=point(d,k,y-1),b=point(d,k,y)
  if(jump(a,b))jumps22.push({sources:[evidence(d,k,y-1),evidence(d,k,y)],year:y-1,label:d.name+' · '+topics[k]+' · '+(y-1)+'–'+y+' · '+euro(a)+' → '+euro(b)})
 }
 const decisions=/*DECISIONS*/[]
 const decisionFor=(d,k,y)=>decisions.find(c=>c.city===d.name&&c.product===k&&c.year===y)
 function decisionCard(c){
  const block=document.createElement('div')
  block.className='rrPlanDecision'
  const title=document.createElement('strong')
  title.textContent=c.city+' · '+topics[c.product]+' · '+c.year
  block.append(title)
  const detail=document.createElement('p')
  detail.textContent=c.label+' · '+euro(c.amount)+' statt '+euro(c.prior)+'. '+c.note
  block.append(detail)
  for(const [text,href] of [...c.links,['Frühere Fassung',c.priorUrl+'#page='+c.priorPage]]){
   const a=document.createElement('a')
   if(!href.startsWith('https://'))continue
   a.href=href
   a.target='_blank'
   a.rel='noopener noreferrer'
   a.textContent=text+' ↗'
   block.append(a)
  }
  return block
 }
 startBudget.qa22={checks:jumps22,decisions,decisionCard}
 const current=allCities.filter((d,i)=>availability[i][4])
 const coverage=years.map((y,i)=>y+': '+availability.filter(row=>row[i]).length).join(' · ')
 by('hhRegular').insertAdjacentHTML('beforeend','<details class="rrInfoPanel" id="hhCoverage"><summary>Planwerte nach Kommune und Jahr · 2022–2026</summary><p>Anzahl der Produktgruppen mit belegtem ordentlichem Aufwand unter „Entwicklung“. Ein Strich bedeutet, dass bisher kein vergleichbarer Ansatz vorliegt.</p><div style="overflow:auto"><table style="width:100%;font-size:14px"><thead><tr><th scope="col">Kommune</th>'+years.map(y=>'<th scope="col">'+y+'</th>').join('')+'</tr></thead><tbody>'+allCities.map((d,i)=>'<tr><th scope="row" style="text-align:left">'+d.name+'</th>'+availability[i].map(v=>'<td style="text-align:center;padding:5px">'+(v||'–')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></details>')
 const covered=new Map(data.map(d=>[d.name,Object.keys(d.values).length]))
 by('hhRegular').insertAdjacentHTML('beforeend','<details class="rrInfoPanel"><summary>Haushaltsquellen der 33 berücksichtigten Kommunen · Recherche vom 16.12.2026</summary>'+directory.map(([t,u,l])=>'<p><a rel="noopener noreferrer" target="_blank" href="'+u+'">'+t+' ↗</a>'+l+(covered.has(t)?' · '+covered.get(t)+' Produktgruppen'+(data.find(d=>d.name===t).scan?' · Scan, Teilauswertung':''):['Neckartailfingen','Oberboihingen','Owen','Plochingen'].includes(t)?' · Scan, Tabellen noch nicht verlässlich lesbar':' · vollständige Plantabelle offen')+'</p>').join('')+'</details><p><small>Einwohner am 31.12.2025 laut <a target="_blank" rel="noopener noreferrer" href="https://de.wikipedia.org/wiki/Landkreis_Esslingen#Gemeinden">Gemeindetabellen zum Landkreis Esslingen</a> nach der Bevölkerungsfortschreibung des Landes.</small></p>')
 const amount=(n,m)=>m===5?n.toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})+' €/EW':m?euro(n):pct(n)
 const checks=[...root.querySelectorAll('input')]
 let trend=''
 const term=k=>({'3650':'Kita','2110':'Schule','1260':'Feuerwehr','5410':'Straße','6120':'Kredit','6110':'Steuer','5550':'Wald','5530':'Friedhof','5610':'Klima','2720':'Bücherei','5110':'Bebauungsplan'})[k]||topics[k].split(/,| und | bzw\. /)[0]
 function related(d,k){
  return standalone?'':'<button type="button" data-place="'+d.id+'" data-topic="'+k+'">Vorgänge zu „'+term(k)+'“ suchen →</button>'
 }
 root.addEventListener('click',e=>{
  const b=e.target.closest('[data-place]')
  if(!b)return
  by('caseTab').click();by('caseReset').click()
  by('caseCity').value=allCities.find(d=>d.id===+b.dataset.place).name
  by('caseQ').value=term(b.dataset.topic)
  by('caseQ').dispatchEvent(new Event('input',{bubbles:true}))
  by('caseQ').scrollIntoView({block:'center'})
 })
 const median18=a=>{a.sort((x,y)=>x-y);return (a[Math.floor(a.length/2)]+a[Math.floor((a.length-1)/2)])/2}
 function curve5(values){
  const max=Math.max(1,...values.filter(Number.isFinite))
  const points=values.map((v,i)=>v==null?null:[30+i*60,84-72*v/max])
  const path=points.map((p,i)=>p?(points[i-1]?'L':'M')+p.join(','):'').join(' ')
  return '<div class="hhCurve"><svg aria-hidden="true" viewBox="0 0 300 92" preserveAspectRatio="none">'+
   '<path d="M10 12H290M10 48H290M10 84H290" stroke="#d8e7e2" stroke-dasharray="3 3" fill="none"/>'+
   '<path d="'+path+'" stroke="#126e63" stroke-width="3" vector-effect="non-scaling-stroke" fill="none" stroke-linejoin="round"/></svg>'+
   values.map((_,i)=>'<span style="left:'+(10+i*20)+'%">'+(2022+i)+'</span>').join('')+points.filter(Boolean).map(([x,y])=>'<i style="left:'+x/3+'%;top:'+y*100/92+'%"></i>').join('')+'</div>'+
   '<div class="hhNumbers">'+values.map((v,i)=>'<div><small>'+(2022+i)+'</small><br><b>'+(v==null?'k. A.':euro(v))+'</b></div>').join('')+'</div>'
 }
 function sourceNote(doc,k){
  const [v,page]=doc.values[k]
  const label='Ansatz '+doc.year+' · '+doc.label
  const link=(url,p,title)=>'<a target="_blank" rel="noopener noreferrer" href="'+url+'#page='+p+'">'+title+' · S. '+p+' ↗</a>'
  const main=doc.url?link(doc.url,page,label):label+' · Beleg '+doc.digest.slice(0,12)+' · S. '+page
  const other=doc.alternate?.values[k]
  const kita=doc.url&&doc.url.includes('koengen.de/')&&k==='3650'&&page===162
  return '<p>'+main+' · '+euro(v)+'</p>'+
    (kita?'<p>Kita-Verwaltung und '+link(doc.url,166,'Tageseinrichtungen')+' zusammen.</p>':'')+
    (other?'<p>'+link(doc.alternate.url,other[1],'Früherer Entwurf '+doc.year)+' · '+euro(other[0])+'</p>':'')
 }
 function compare18(sel,n,city){
  const alert=trend==='hhAlerts',single=by('hhScope').value==='city'
  const year=alert?'both':by('hhYear').value
  const pair=alert?[+by('hhYear').value,+by('hhPeriod').value].sort((a,b)=>a-b):[]
  const includesYear=y=>alert?pair.includes(y):year==='curve'||(year==='both'?y>=2025:+year===y)
  const rows=[]
  for(const d of single?[city]:sel)for(const k of single?ids:[n]){
   const series=o=>years.map(y=>point(o,k,y))
   const values=series(d),old=d.year24?.values[k]?.[0],x=values[3],y=values[4],p=d.values[k]?.[2]
   const available=years.filter((_,i)=>values[i]!=null)
   if(!available.length||(year==='curve'&&available.length!==years.length))continue
   const [from,to]=alert?pair:year==='both'?[2025,2026]:[available[0],available.at(-1)]
   const a=values[from-2022],b=values[to-2022],selected=values[Number(year)-2022]
   if(a==null||b==null||(!['both','curve'].includes(year)&&selected==null))continue
   const diff=b-a,rate=a?100*diff/a:null
   const peers=alert?allCities.flatMap(o=>{
    const v=series(o),u=v[from-2022],end=v[to-2022]
    return u>0&&end!=null?[100*(end-u)/u]:[]
   }):[]
   const median=peers.length>=3?median18(peers):null
   rows.push({d,k,x,y,p,diff,rate,median,size:peers.length,old,from,to,values,a,b,selected})
  }
  const alphabetical=trend&&!single
  const rank=single?by('hhRank').value:'euros'
  const score=r=>rank==='euros'?r.diff:rank==='rate'?r.rate:r.rate==null||r.median==null?null:r.rate-r.median
  const shown=alert?rows.filter(r=>score(r)!=null):rows
  if(alphabetical) shown.sort((a,b)=>a.d.name.localeCompare(b.d.name,'de'))
  else shown.sort((a,b)=>alert?Math.abs(score(b))-Math.abs(score(a)):(b.selected??b.b)-(a.selected??a.b))
  const max=Math.max(1,...shown.flatMap(r=>year==='both'?[r.a,r.b]:[r.selected??r.b]))
  const sign=v=>v>0?'+':''
  const bar=(year,v)=>'<div class="lineH"><small>'+year+'</small><strong>'+euro(v)+'</strong></div><div class="trackH"><i style="width:'+100*v/max+'%;background:'+(year===2025?'#86b7aa':'#126e63')+'"></i></div>'
  const link=(url,p,label)=>'<a target="_blank" rel="noopener noreferrer" href="'+url+'#page='+p+'">'+label+' · S. '+p+' ↗</a>'
  const title=(single?city.name:topics[n]+' · '+n)+(alert?' · '+pair.join(' → '):Number(year)?' · '+year:'')
  let comparison=''
  if(year==='curve'||year==='both'){
   const omitted=(single?ids:sel).filter(item=>!shown.some(r=>(single?r.k:r.d)===item)).map(item=>single?topics[item]:item.name)
   comparison='<p><b>Feste Vergleichsgruppe · '+shown.length+' von '+(shown.length+omitted.length)+(single?' Produktgruppen':' Kommunen')+'</b></p>'
   if(!single&&shown.length){
    const sum=k=>shown.reduce((v,r)=>v+r[k],0)
    comparison+='<p>Summe der Planansätze · '+shown[0].from+' · '+euro(sum('a'))+' → '+shown[0].to+' · '+euro(sum('b'))+'</p>'
   }
   if(omitted.length)comparison+='<details><summary>Ohne vergleichbare Werte ('+omitted.length+')</summary><p>'+omitted.join(' · ')+'</p></details>'
  }
  const sorted=shown.map(r=>r.selected).filter(Number.isFinite).sort((a,b)=>a-b)
  const stats=!single&&sorted.length>1?'<div class="gridH"><div class="panelH">Durchschnitt<br><strong>'+euro(Math.round(sorted.reduce((a,b)=>a+b,0)/sorted.length))+'</strong></div><div class="panelH">Median<br><strong>'+euro(median18(sorted))+'</strong></div></div>':''
  by('hhResult').innerHTML='<h3>'+title+'</h3><p>'+shown.length+' von '+(single?ids.length:sel.length)+' '+(single?'Produktgruppen':'Kommunen')+' mit auswertbaren Werten'+(alphabetical?' · Ortsnamen A–Z':'')+'</p>'+
   comparison+stats+(alert?'<p>'+(single?'Größte Ausschläge zuerst, in beide Richtungen. ':'')+'Der Median berücksichtigt alle erfassten Kommunen mit positivem Ausgangswert je Produktgruppe, mindestens drei. Bei einem Ausgangswert von 0 entfällt der Prozentvergleich.</p>':'')+
   (shown.length?'<div class="hhCards">'+shown.map(({d,k,x,y,p,diff,rate,median,size,old,from,to,values,a,b,selected})=>{
    const alt=d.original25?.values[k],other=d.year24?.alternate?.values[k]
    const version=({13:'Entwurf 2024/25',31:'Einbringung 2025',28:'Entwurf 2025'})[d.id]||'Planunterlage '+d.year24?.source
    const checked=to===from+1&&evidence(d,k,from)&&evidence(d,k,to)
    const notes=[...new Set(years.filter(includesYear).map(y=>evidence(d,k,y)?.[3]).filter(Boolean))]
    const pp=median!=null&&rate!=null?rate-median:null
    return '<div class="rowH"><div class="lineH"><b>'+(single?topics[k]+' · '+k:d.name)+'</b><strong>'+(from===to&&year==='curve'?'Nur '+from:year==='both'||year==='curve'?from+' → '+to+' · '+sign(diff)+euro(diff)+(rate==null?' · Basis 0':' · '+sign(rate)+pct(rate)):'')+'</strong></div>'+
     (year==='curve'?curve5(values):year==='both'?bar(from,a)+bar(to,b):bar(year,selected))+
     (alert&&pp!=null?'<p>Median '+pct(median)+' ('+size+' Kommunen) · Abstand '+sign(pp)+pp.toLocaleString('de-DE',{maximumFractionDigits:2})+' Prozentpunkte</p>':'')+
     years.filter(includesYear).map(y=>decisionFor(d,k,y)).filter(Boolean).map(c=>decisionCard(c).outerHTML).join('')+
     [22,23].filter(y=>includesYear(y+2000)).map(y=>!decisionFor(d,k,2000+y)&&d['year'+y]?.alternative?.values[k]?'<p class="warnH">Abweichende Fassung 20'+y+' unter „Quellen und Vorgänge“.</p>':'').join('')+
     (jump(a,b)?'<p class="rrFlag">'+(checked?'Starke Veränderung · beide Beträge mit den Planunterlagen abgeglichen.':'Prüfhinweis · starke Veränderung. Planfassung und Zuordnung prüfen.')+'</p>':'')+
     (notes.length?'<p>'+notes.join(' · ')+'</p>':'')+
     '<small>'+(includesYear(2026)&&d.status?'2026 · '+d.status+' ':'')+(includesYear(2024)&&old!=null?'2024 aus '+version:'')+'</small>'+(includesYear(2025)&&!decisionFor(d,k,2025)&&alt&&alt[0]!==x?'<p class="warnH">Abweichende Fassung 2025 · '+euro(alt[0])+' statt '+euro(x)+' im Vorjahresansatz.</p>':'')+
     '<details class="hhSources"><summary>Quellen und Vorgänge</summary>'+(p&&(includesYear(2026)||includesYear(2025)&&d.both?.[k])?link(d.url,p,d.both?.[k]?'Plan 2026 mit Vorjahresansatz':'Plan 2026'):'')+
     (archive[d.name]||[]).filter(doc=>includesYear(doc.year)&&doc.values[k]&&doc.values[k][0]===point(d,k,doc.year)).map(doc=>sourceNote(doc,k)).join('')+
     [2022,2023].filter(includesYear).map(yr=>{
      const doc=d['year'+(yr-2000)],entry=doc?.values[k]
      const altDoc=doc?.alternative,altEntry=altDoc?.values[k]
      return entry?'<p>'+link(doc.url,entry[1],'Ansatz '+yr+' · '+doc.label)+' · '+euro(entry[0])+'</p>'+
       (altEntry&&!decisionFor(d,k,yr)?'<p>'+link(altDoc.url,altEntry[1],'Abweichender Ansatz '+yr+' · '+altDoc.label)+' · '+euro(altEntry[0])+'</p>':''):''
     }).join('')+
     (includesYear(2024)&&old!=null?'<p>'+link(d.year24.url,evidence(d,k,2024)?.[1]??d.year24.values[k][1],'Ansatz 2024 · '+version)+' · '+euro(old)+'</p>':'')+
     (includesYear(2024)&&other&&!decisionFor(d,k,2024)?'<p>'+link(d.year24.alternate.url,other[1],d.id===31?'Abweichender Entwurf 2024':'Abweichende Planunterlage 2024')+' · '+euro(other[0])+'</p>':'')+
     (includesYear(2025)&&!decisionFor(d,k,2025)&&alt&&(old==null||alt[0]!==x||d.year24.source===2024)?'<p>'+link(d.original25.url,alt[1],d.id===28?'Entwurf 2025':'Planunterlage 2025')+' · '+euro(alt[0])+'</p>':'')+
     '<p>'+related(d,k)+'</p></details></div>'
   }).join('')+'</div>':'<p>Für diese Auswahl fehlen vergleichbare Planwerte.</p>')
 }
 let planYear='2026',trendYear='curve',selectedTown=by('hhCity').selectedOptions[0].text
 function switchView(id,scope){
  closeAnnual?.()
  debtView?.(false)
  if(scope!=null)profile=scope
  by('hhScope').value=profile?'city':'towns'
  trend=id
  draw()
 }
 for(const id of ['hhTrend','hhAlerts'])by(id).onclick=()=>switchView(id)
 function syncYears(){
  const curve=trend==='hhTrend',alerts=trend==='hhAlerts'
  const year=by('hhYear'),other=by('hhPeriod')
  const choices=years.slice().reverse()
  if(year.options.length!==(curve?7:5)){
   year.replaceChildren(...(curve?[new Option('Entwicklung 2022–2026','curve'),new Option('2025 und 2026','both')]:[]),...choices.map(y=>new Option(y,y)))
  }
  year.value=curve?trendYear:planYear
  if(alerts){
   const last=other.dataset.swap||other.value
   delete other.dataset.swap
   other.replaceChildren(...choices.filter(y=>y!==+planYear).map(y=>new Option(y,y)))
   other.value=last&&last!==planYear?last:planYear==='2026'?'2025':'2026'
  }
  other.parentElement.hidden=!alerts
  by('hhRank').parentElement.hidden=!alerts||by('hhScope').value!=='city'
  by('hhScope').parentElement.hidden=!trend
 }
 const warning=by('hhRegular').querySelector('.warnH'),normal=warning.textContent
 function draw(){
  syncYears()
  const historical=!trend&&planYear!=='2026'
  const amounts=by('hhMetric').value==='1'
  const places=trend||historical?allCities:amounts?current:data
  const picker=by('hhCity')
  if(picker.options.length!==places.length){
   const town=selectedTown
   picker.replaceChildren(...places.map((d,i)=>new Option(d.name,String(i))))
   const index=places.findIndex(d=>d.name===town)
   picker.selectedIndex=town&&index<0?-1:Math.max(0,index)
  }
  const m=+by('hhMetric').value,city=places[picker.selectedIndex],n=by('hhTopic').value,mode=by('hhMode').value,base=data[+by('hhBase').value]
  const sel=places.filter((d,i)=>mode==='all'||(mode==='own'?checks[allCities.indexOf(d)].checked:Math.abs(d.pop-base.pop)<=base.pop*.4))
  if(trend)profile=by('hhScope').value==='city'
  by('hhMetric').parentElement.hidden=!!trend||historical
  by('hhExtra').hidden=false
  for(const id of ['hhTrend','hhAlerts'])by(id).setAttribute('aria-pressed',String(trend===id))
  warning.textContent=trend?'Ordentlicher Aufwand laut Plan oder Vorjahresansatz, zum Teil aus Entwürfen. Keine Ist-Ausgaben. Kommunen mit Planwerten je Jahr · '+coverage+'. '+(by('hhYear').value==='curve'&&trend==='hhTrend'?'Jede Kurve hat eine eigene Skala ab 0 Euro. Nur vollständige Reihen von 2022 bis 2026 werden verglichen. k. A. = kein vergleichbarer Ansatz.':''):normal
  by('hhGroup').hidden=profile;by('hhBaseBox').hidden=mode!=='peer'
  checks.forEach((box,i)=>box.parentElement.hidden=!places.includes(allCities[i]))
  by('hhFilter').hidden=profile||mode!=='own' 
  by('hhCount').textContent='▸ Kommunen auswählen · '+sel.length+' von '+places.length
  by('hhCompare').setAttribute('aria-pressed',String(!trend&&!profile));by('hhProfile').setAttribute('aria-pressed',String(!trend&&profile))
  by('hhTopicLabel').hidden=profile;by('hhCityLabel').hidden=!profile
  if(profile&&!city){by('hhResult').textContent='Für diese Kennzahl fehlen Werte. Bitte eine Kommune wählen.';return}
  if(historical)warning.textContent='Plan '+planYear+' · Ordentlicher Aufwand in Euro für '+availability.filter(row=>row[+planYear-2022]).length+' Kommunen. Teilweise Vorjahresansätze und Entwürfe. Weitere Kennzahlen sind für 2026 verfügbar.'
  if(trend||historical)return compare18(sel,n,city)
  if(amounts)warning.textContent='Ordentlicher Aufwand 2026 · '+current.length+' Kommunen mit Planwerten, teilweise Entwürfe.'
  else warning.textContent=normal+' Weitere Kommunen unter „Ordentlicher Aufwand“.'
  const extra=(d,t)=>amounts&&!d.values[t]?(archive[d.name]||[]).find(doc=>doc.year===2026&&doc.values[t]):null
  const all=(profile?ids.filter(t=>city.values[t]||extra(city,t)).map(t=>[city,t]):sel.map(d=>[d,n]))
  const missing=all.filter(([d,t])=>!d.values[t]&&!extra(d,t)).map(([d,t])=>profile?topics[t]:d.name)
  const rows=all.filter(([d,t])=>d.values[t]||extra(d,t)).map(([d,t])=>{
   const doc=extra(d,t)
   if(doc)return {d,t,doc,y:doc.values[t][0]}
   const [a,e,p,r]=d.values[t],v=[100*a/d.total,a,e,a-e,r,a/d.pop];return {d,t,p,v,y:v[m]}
  }).sort((a,b)=>b.y-a.y)
  const max=Math.max(...rows.map(o=>Math.abs(o.y)))||1
  const link=(u,s)=>'<a target="_blank" rel="noopener noreferrer" href="'+u+'">'+s+' ↗</a>'
  const count=rows.length,mid=Math.floor(count/2),median=count?(rows[mid].y+rows[Math.floor((count-1)/2)].y)/2:0
  const avg=count?rows.reduce((s,r)=>s+r.y,0)/count:0
  const stats=profile?'<p>'+count+' von '+ids.length+' Produktgruppen mit auswertbarer Summe</p>':
   '<p><b>'+count+' von '+sel.length+' ausgewählten Kommunen mit Wert</b> · '+topics[n]+'</p>'+
   (count>1?'<div class="gridH"><div class="panelH">Durchschnitt<br><strong>'+amount(avg,m)+'</strong></div><div class="panelH">Median<br><strong>'+amount(median,m)+'</strong></div></div><small>Jede Kommune mit Wert zählt einmal. Kein Kreisdurchschnitt. '+(mode==='peer'?'Die Referenzkommune zählt bei vorhandenem Wert mit.':'')+'</small>':'<small>Für einen Vergleich sind mindestens zwei Werte nötig.</small>')
  by('hhResult').innerHTML=stats+'<br><small>'+notes[m]+'</small>'+(profile?'<p><b>'+city.name+'</b>'+(city.total?' · Gesamtaufwand '+euro(city.total)+' · '+city.status:'')+'</p>':'')+
  '<div class="hhCards">'+(rows.map(({d,t,p,v,y,doc})=>doc?'<details class="rowH"><summary><div class="lineH"><b>'+(profile?topics[t]:d.name)+'</b><strong>'+euro(y)+'</strong></div><div class="trackH"><i style="width:'+100*y/max+'%"></i></div><small>'+doc.label+' · Details und Quelle</small></summary>'+sourceNote(doc,t)+related(d,t)+'</details>':`<details class="rowH"><summary><div class="lineH"><b>${profile?topics[t]:d.name}</b><strong>${amount(y,m)}</strong></div><div class="trackH"><i style="width:${100*Math.abs(y)/max}%;${y<0?'background:#ce922e':''}"></i></div><div class="lineH"><small>${profile?'Produktgruppe '+t:d.status} · ${m===1?pct(v[0]):euro(v[1])+' Aufwand'}</small><small>Details & Quelle</small></div></summary><div class="innerH">${v.map((q,i)=>'<div class="lineH">'+measures[i]+'<strong>'+amount(q,i)+'</strong></div>').join('')}<div class="lineH">Einwohner 2025<strong>${d.pop.toLocaleString("de-DE")}</strong></div><div class="lineH">Gesamtaufwand der Kommune<strong>${euro(d.total)}</strong></div>${!profile&&count>1?'<div class="lineH">Differenz zum Durchschnitt<strong>'+(m?amount(y-avg,m):((y-avg).toLocaleString('de-DE',{maximumFractionDigits:2})+' Prozentpunkte'))+'</strong></div>':''}<div>Plan ausgelesen am ${d.stamp}</div>${link(d.url+'#page='+p,'Produkt '+t+' · PDF S. '+p)}${link(d.url+'#page='+d.page,'Satzung S. '+d.page)}${d.extra?link(d.extra,'Nachtrag (separat)'):''}${related(d,t)}</div></details>`).join('')||(all.length?'Keine geprüften Werte.':'Bitte mindestens eine Kommune auswählen.'))+'</div>'+(missing.length?'<p>Keine gesicherte Summe für '+missing.join(', ')+'.</p>':'')
 }
 root.onchange=e=>{
  if(e.target.id==='hhYear'){
   const v=e.target.value
   if(Number(v)){
    if(trend==='hhAlerts'&&v===by('hhPeriod').value)by('hhPeriod').dataset.swap=planYear
    planYear=v
   }
   trendYear=v
  }
  if(e.target.id==='hhCity')selectedTown=e.target.selectedOptions[0].text
  draw()
 }
 by('hhAll').onclick=()=>{checks.forEach(c=>c.checked=true);draw()}
 by('hhCompare').onclick=()=>switchView('',false)
 by('hhProfile').onclick=()=>switchView('',true)
 draw()
 startBudget.latest=name=>{
  const i=allCities.findIndex(d=>d.name===name)
  return i<0?undefined:years.filter((_,k)=>availability[i][k]).at(-1)
 }
 startBudget.projectPlans=(city,match)=>{
  const d=allCities.find(x=>rrProjectTown(x.name)===rrProjectTown(city))
  if(!d)return []
  return ids.filter(k=>match(topics[k],k,term(k))).map(k=>({
   label:topics[k]+' · '+k,city:d.name,
   values:years.map(y=>[y,point(d,k,y)]).filter(([,v])=>Number.isFinite(v))
  })).filter(group=>group.values.length)
 }
 startBudget.place=name=>{
  by('hhTab').click()
  const latest=startBudget.latest(name)
  if(!latest){
   const coverage=by('hhCoverage')
   coverage.open=true;coverage.scrollIntoView()
   return
  }
  planYear=String(latest);by('hhMetric').value='1'
  selectedTown=name;by('hhCity').selectedIndex=-1
  switchView('',true)
  const menu=by('hhCity')
  menu.selectedIndex=Array.from(menu.options).findIndex(o=>o.text===name)
  draw()
  root.scrollIntoView()
 }
}
