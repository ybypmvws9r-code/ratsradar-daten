"""Financial statement cash flows, in integer cents. No inferred project completion."""
import re
from decimal import Decimal

def amounts(line):
    tokens=re.findall(r'(?<![\d.])-?\d+(?:\.\d{3})*(?:,\d{2})?-?(?![\d,]|\.\d)',line)
    return [int(Decimal(v.strip('-').replace('.','').replace(',','.'))*100) for v in tokens]

def extract_investment(text,year):
    pages=text.lower().split('\f')
    for j,page in enumerate(pages):
        header=' '.join(page[:1800].split()).replace(' ansatz ',' ').replace(' ergebnis eur ',' ')
        if not all(s in header for s in ('gesamtfinanzrechnung','fortg','ergebnis','vergl',f'{year-1} {year} {year}')):
            continue
        if 'teilfinanzrechnung' in header:return
        found={}
        for pos in range(j,min(j+4,len(pages))):
            lines=pages[pos].splitlines()
            for k,line in enumerate(lines):
                m=re.match(r'^\s*(16|30)\s+(.*)',line)
                if not m:continue
                context=' '.join(lines[max(0,k-1):k+5])
                if 'ausz' not in context or ('verwaltung' if m[1]=='16' else 'investition') not in context:continue
                values=amounts(m[2])
                if len(values)<4 or m[1] in found:return
                _,plan,actual,delta=values[:4]
                if abs(abs(actual-plan)-delta)>100:return
                found[m[1]]=(plan,actual,pos+1)
            if len(found)==2:break
        if list(found)!=['16','30']:return
        op,inv=found.values()
        return dict(plan=inv[0],actual=inv[1],operating=op[1],pages=[inv[2],op[2]],updated=True)
