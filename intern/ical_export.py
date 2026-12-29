"""Public meeting metadata only. Both exports use the same event identity."""
import datetime as dt
import hashlib
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit, parse_qs
from zoneinfo import ZoneInfo

BERLIN=ZoneInfo('Europe/Berlin')
HEADER=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//RatsRadar//Sitzungen//DE','CALSCALE:GREGORIAN']

def ident(*args):
    return hashlib.sha256(json.dumps(args,ensure_ascii=False).encode()).hexdigest()[:32]

def fold(line):
    parts=['']
    size=0
    for ch in line:
        width=len(ch.encode())
        if size+width>75:
            parts.append(' ')
            size=1
        parts[-1]+=ch
        size+=width
    return '\r\n'.join(parts)

def escape(value):
    clean=' '.join(value.split())
    return re.sub(r'([\\;,])',lambda m:'\\'+m[0],clean)

def stamp(moment):
    return moment.astimezone(dt.timezone.utc).strftime('%Y%m%dT%H%M%SZ')

def event(city,m,shared=False):
    body=m.get('body') or 'Sitzung'
    source=m.get('url','')
    place=m.get('place') or ''
    if m.get('cancelled') or re.search(r'nicht[ -]?öffentlich|abgesagt|entfällt|vertraulich|klausur',body+' '+(m.get('note') or ''),re.I):
        return
    if shared and (m.get('stale') or m.get('fetchFailed') or '@' in place):return
    u=urlsplit(source)
    if u.scheme!='https' or not u.hostname or u.username or re.search(r'[\s\x00-\x1f]',source):return
    if set(parse_qs(u.query,keep_blank_values=True))-{'__','SILFDNR','sitzungId','refresh'}:return
    day=dt.date.fromisoformat(m['day'])
    checked=dt.date.fromisoformat(m.get('checked') or m['day'])
    when=m.get('time') or ''
    summary=body+' · '+city
    finish=None
    description='Sitzung und Unterlagen · '+source
    if re.fullmatch(r'([01]\d|2[0-3]):[0-5]\d',when):
        begin=dt.datetime.combine(day,dt.time.fromisoformat(when),BERLIN)
        start='DTSTART:'+stamp(begin)
        end=m.get('endTime') or ''
        if re.fullmatch(r'([01]\d|2[0-3]):[0-5]\d',end) and end>when:
            finish=dt.datetime.combine(day,dt.time.fromisoformat(end),BERLIN)
        else:
            finish=begin.astimezone(dt.timezone.utc)+dt.timedelta(hours=2)
            description='Endzeit geschätzt (2 Stunden). Keine bestätigte Endzeit verfügbar. '+description
    else:
        start='DTSTART;VALUE=DATE:'+day.strftime('%Y%m%d')
        summary+=' · Uhrzeit offen'
    if 'Jahresliste' in place:
        place=''
        summary+=' · Termin prüfen'
    fallback=m.get('overview') or not ({'sitzungId','SILFDNR','__'} & set(parse_qs(u.query)) or '/meeting/' in u.path)
    uid=ident(city,source,body if fallback else '',m['day'] if fallback else '')
    lines=['BEGIN:VEVENT','UID:'+uid+'@ratsradar.gruene-es.de',
           'DTSTAMP:'+checked.strftime('%Y%m%dT000000Z'),'SEQUENCE:'+str(checked.toordinal()*2+int(bool(m.get("endTime")))),
           start,'SUMMARY:'+escape(summary)]
    if finish:lines.append('DTEND:'+stamp(finish))
    if place:lines.append('LOCATION:'+escape(place))
    return lines+['URL:'+source,'DESCRIPTION:'+escape(description),'END:VEVENT']

def serialize(lines):
    return '\r\n'.join(fold(line) for line in lines)+'\r\n'

def prepare(calendar,dest=None):
    if dest:dest.mkdir(parents=True,exist_ok=True)
    sources=json.loads(Path(__file__).with_name('calendars.json').read_text())
    for city,entry in calendar.items():
        if city not in sources:continue
        sessions=entry.get('sessions',[])
        groups={}
        for m in sessions:
            if urlsplit(m.get('url','')).hostname!=urlsplit(sources[city]).hostname:
                from le_notices import URL
                if city!='Leinfelden-Echterdingen' or not m.get('notice') or not re.fullmatch(re.escape(URL)+r'#anker[0-9]+',m['url']):continue
            single=event(city,m)
            if single:m['ical']=serialize(HEADER+single+['END:VCALENDAR'])
            public=event(city,m,True)
            if not public:continue
            for name in ('',m.get('body') or 'Sitzung'):
                groups.setdefault(name,{})[public[1]]=public
        feeds={}
        for name,events in groups.items():
            filename=ident(city,name)+'.ics'
            feeds[name]=filename
            if dest:
                lines=HEADER+['X-WR-CALNAME:'+escape(city+' · '+(name or 'Alle Gremien'))]
                for item in events.values():lines.extend(item)
                (dest/filename).write_bytes(serialize(lines+['END:VCALENDAR']).encode())
        entry['feeds']=feeds
    return calendar

if __name__=='__main__':
    prepare(json.loads(Path(sys.argv[1]).read_text()),Path(sys.argv[2]))
