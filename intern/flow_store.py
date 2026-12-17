"""Public meeting metadata. No vote lists, participants or unpublished submissions."""
import base64,datetime,gzip,hashlib,json,os,re
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
import privacy
root=Path(__file__).parent
context=b'RatsRadar.public.flows.v1'
domains={'nuertingen','plochingen','filderstadt'}
def compact(o):
    result={}
    for x in o['agenda_items']:
        s=x.get('submission') or {}
        uid=str(s.get('id',''))
        if not re.fullmatch(r'\d{10,22}',uid) or uid!=str(x.get('vorlagennummer')) or s.get('is_draft'):continue
        if s.get('documentPublicStatusId') not in (1,None):continue
        number=str(x.get('number',''))
        role=(x.get('counselling_status') or {}).get('name','')
        if role not in ('vorberatend','beschließend','zur Kenntnis'):role=''
        date=(s.get('erstellungsdatum') or '')[:10]
        if not re.fullmatch(r'20\d\d-\d\d-\d\d',date) or date>o['datum']:date=''
        alias=str(s.get('alias') or '').replace('|','/')
        if not re.fullmatch(r'[0-9A-Za-zäöüÄÖÜ ./-]{1,36}',alias):alias=''
        raw=(x.get('short_resolution') or {}).get('title') or ''
        raw=' '.join(re.sub('<[^>]*>',' ',raw).split())
        if privacy.excluded(raw) or privacy.contact.search(raw) or privacy.person.search(raw):raw=''
        # Limit displayed summaries to official outcome wording and non-personal text.
        summary=''
        if raw:
            line=' '.join(x['short_resolution']['title'].strip().splitlines()[0].split())
            vote=re.match(r'(?i)^(?:einstimmig\w*|mehrheitlich\w*|einmütig\w*)\s+(?:Empfehlung|Beschluss|abgelehnt|angenommen)\b',line)
            if vote:
                rest=line[vote.end():]
                summary=line if len(line)<=180 and re.fullmatch(r'(?i)(?:bei|und|(?:Ja-|Nein-|Gegen-?)?Stimmen?|Enthaltungen?|Enthaltung|[0-9 ,().:-])*',rest) else vote[0]
        excerpt=''
        if raw and len(raw)<=680 and not privacy.address.search(raw) and not re.search(r'(?i)personal|wahlen|bestell|ehrung|benennung|geburt|anwalt|bürgermeister|familie|spende|\b(?:Herr|Frau|Dr|Prof)\b',raw):
            if re.search(r'(?i)Hebesatz|Satzung über die Erhebung|Haushaltssatzung|Gebührensatzung|Grundsteuer',raw):
                excerpt=raw
        source=s.get('documentUrl','') if s.get('documentPublicStatusId')==1 else ''
        if not re.match(r'^https://(?:nuertingen|filderstadt|plochingen)\.gremien\.info/',source or ''):source=''
        if not number or not x.get('title'):continue
        key=number+'|'+re.sub(r'\s+',' ',x['title']).strip()
        result[key]=[uid,alias,date,role,summary,excerpt,source]
    return [o['datum'],result]
def run(seed=None):
    key=base64.b64decode(os.environ.pop('RATSRADAR_KEY').strip(),validate=True)
    if len(key)!=32:raise ValueError('Key')
    aes=AESGCM(hashlib.sha256(context+key).digest())
    path=root/'flows.enc'
    if seed is None:
        b=path.read_bytes()
        rows=json.loads(gzip.decompress(aes.decrypt(b[:12],b[12:],context)))
    else:rows=seed
    before=rows.copy()
    folder=Path(os.environ['RUNNER_TEMP'])/'rr-meetings'
    for f in folder.glob('*.json'):
        if f.stem.split('-')[0] in domains:
            rows[f.stem]=json.loads(f.read_text())
    if seed is not None or before!=rows:
        iv=os.urandom(12)
        path.write_bytes(iv+aes.encrypt(iv,gzip.compress(json.dumps(rows,ensure_ascii=False).encode()),context))
    (root/'flows.local.json').write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':')))
    print(len(rows),'Sitzungen im Beratungsverzeichnis')
if __name__=='__main__':run()
