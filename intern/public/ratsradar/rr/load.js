'use strict';
const statusBox=document.querySelector('#load');
const baseURL=new URL(window.RATS_DATA,location.href);
async function request(url,cache='default'){
 const r=await fetch(url,{cache,credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error('HTTP '+r.status);
 return r;
}
async function checked(meta){
 if(!/^[a-z0-9-]+\.json$/.test(meta.file))throw Error('Dateiname');
 const raw=await (await request(new URL(meta.file,baseURL))).arrayBuffer();
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',raw));
 if(Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('')!==meta.sha256)throw Error('Datenversion');
 return JSON.parse(new TextDecoder().decode(raw));
}
const safeLink=url=>typeof url==='string' && /^https:\/\//.test(url);
async function launch(){
 const index=await (await request(new URL('index.json',baseURL),'no-store')).json();
 if(index.schema!==1||!index.years.every(Number.isInteger)||!index.comparison.every(Number.isInteger))throw Error('Datenformat');
 const archive=await request('./rr/archiv.json').then(r=>r.json()).catch(()=>({}));
 const parts=await Promise.all(index.files.map(checked));
 const [stats,subjects]=await checked(index.analysis);
 const data=parts.flat();
 for(const r of data){
  if(!safeLink(r[5])||!index.years.includes(r[4]))throw Error('Ungültiger Eintrag');
  const doc=archive[r[0]+'|'+r[2]];
  r[6]=doc&&doc[2]===r[3]?doc[0]:'';
  r[7]=r[6]&&safeLink(doc[1])?doc[1]:'';
 }
 if(!stats[0].every(Number.isInteger)||!stats[2].every(t=>t[1].every(id=>Number.isInteger(id)&&data[id])&&t[2].every(Number.isInteger)&&t[3].every(Number.isInteger)))throw Error('Trendanalyse');
 init(data,index,stats,subjects);
 statusBox.hidden=true;document.querySelector('main').hidden=false;
}
launch().catch(err=>{
 console.error(err);
 statusBox.textContent='Der Datenstand ist gerade nicht vollständig abrufbar. ';
 const retry=document.createElement('button');retry.textContent='Erneut laden';retry.onclick=()=>location.reload();statusBox.append(retry);
});
