"""Public meeting announcements from the city, without ALLRIS credentials."""
import datetime as dt
import re
from lxml import html

URL='https://www.leinfelden-echterdingen.de/serviceportal/Dienstleistungen/bekanntmachungen'
ANNOUNCEMENT=re.compile(
    r'Am \w+,\s*(\d{2}\.\d{2}\.\d{4}) findet um (\d{1,2}:\d{2}) Uhr '
    r'(?:im|in der|in|am) (.+?) eine öffentliche Sitzung des (.+?) statt\b',re.I)

def parse(raw):
    doc=html.fromstring(raw)
    for p in doc.xpath('//p[@id]'):
        anchor=p.get('id')
        if not re.fullmatch('anker[0-9]+',anchor):continue
        text=' '.join(p.text_content().split())
        match=ANNOUNCEMENT.search(text)
        if not match or re.search('abgesagt|entfällt|nicht öffentlich',text,re.I):continue
        day,start,place,body=match.groups()
        body=body.split(' - ')[0].strip()
        body=re.sub('ausschusses$', 'ausschuss',body)
        body=re.sub('Ausschusses$', 'Ausschuss',body)
        body=re.sub('^Technischen Ausschuss$', 'Technischer Ausschuss',body)
        body=re.sub('^Gemeinderat(e)?s$', 'Gemeinderat',body)
        if not re.search('Gemeinderat|Ausschuss',body,re.I):continue
        day=dt.datetime.strptime(day,'%d.%m.%Y').date().isoformat()
        start=dt.datetime.strptime(start,'%H:%M').strftime('%H:%M')
        items=[]
        for i,li in enumerate(p.xpath('following-sibling::*[1][self::div]/ol/li'),1):
            title=' '.join(li.text_content().split())
            if re.search(r'nicht[ -]?öffentlich',title,re.I):break
            if title:items.append([str(i),title,False,URL+'#'+anchor,None,''])
        yield dict(day=day,time=start,place=place,body=body,url=URL+'#'+anchor,
                   items=items,overview=True,notice=True,note='Öffentliche Bekanntmachung der Stadt')
