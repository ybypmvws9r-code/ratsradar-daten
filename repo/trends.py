import re,collections
def generate(D,Y):
    A=[[r for r in D if r[4]==y and r[1]!='Nur Tagesordnungstitel'] for y in Y]
    C=set.intersection(*[{r[0] for r in a} for a in A])
    B=[[r for r in a if r[0] in C] for a in A]
    stop=set('der die für und bei zum zur von über des den dem aus sowie durch einer eines einem eine einen vom unter nach mit oder bis neue neuen neuer stadt gemeinde esslingen kirchheim nürtingen plochingen filderstadt gemeinderat antrag fraktion fraktionen anträge beschluss beschlüsse beschlussfassung beratung bekanntgabe bekanntgaben bekanntmachung vorstellung vergabe verschiedenes anfragen sitzung bericht mitteilungen verwaltung zustimmung verwaltungsausschuss öffentlich öffentlichen nicht beschlossenen sonstiges kenntnisnahme abschluss genehmigung ergebnisse änderung feststellung satzung neubau umsetzung beschlussvorlage anlage erlass verfahren neubestellung einbringung bestimmung sachstand ergänzung planung weitere weiteren aufstellung anpassung information entscheidung festlegung wahl ersatzbeschaffung gmbh ausschuss schriftliche anfrage vorberatung verweisung keine haushaltsmittel verwendung haushaltsmitteln vereinfachten grünen berichtsantrag erhalten vorlage gegen seine ihrer dezember september oktober november januar februar märz april juni juli august'.split())
    stop.update("flst zuständigen straße örtliche beschleunigten laufende bautagebuch neuhausen walter träger beschlüssen benutzungs linke auslegung flurstück bausache bausachen anwendung jahr stadtteil oberbürgermeisters frühzeitigen beschaffung bürger gesetzes aufgaben maschinen gewerke hier einschließlich aktuellen anlegen aufnahme nachrücken ausscheiden zweiten städtebaulichen stellplätzen netze baugb projektaufruf frickenhausen beteiligung gartenhauses einfamilienhauses garage".split())
    stop.update("errichtung erweiterung verwaltungsgemeinschaft ortsteil städtischer eigenbetrieb bauleistungen stuttgart stellungnahmen stellvertreter örtlichen baubeschluss erstellung neufassung grundsatzbeschluss wohnungsbaus flächennutzungsplans erlenhau bauvoranfrage umbau".split())
    from clean import subject,ignore,terms_only
    stop.update(ignore)
    titles=[subject(r[3]) for r in D]
    changes={i:t for i,t in enumerate(titles) if t!=D[i][3]}
    print('Edited',len(changes),'Excluded',titles.count(''))
    idx=collections.defaultdict(list);names={}
    for i,r in enumerate(D):
     if r[4] not in Y or r[0] not in C or r[1]=='Nur Tagesordnungstitel':continue
     tokens=re.findall('[A-Za-zÄÖÜäöüß]+|[^\\s]',re.sub('bau[- ]turbo','Bauturbo',terms_only(titles[i]),flags=re.I))
     def good(w):return len(w)>=4 and w.lower() not in stop
     words=[w for w in tokens if good(w) and (len(w)>5 or w[0].isupper())]
     words.extend(a+' '+b for a,b in zip(tokens,tokens[1:]) if good(a) and good(b))
     for w in dict.fromkeys(words):
      k=w.lower()
      if not idx[k] or idx[k][-1]!=i:idx[k].append(i)
      names[k]=w[0].upper()+w[1:]
    def counts(l):return [sum(D[i][4]==y for i in l) for y in Y]
    def cities(l):return [len({D[i][0] for i in l if D[i][4]==y}) for y in Y]
    terms={names[k]:v for k,v in idx.items() if len(v)>=4 and len({D[i][0] for i in v})>=2}
    N=list(map(len,B))
    for name,pattern in [('Wohnungsbau','wohnungsbau'),('Flächennutzungsplan','flächennutzungsplan'),('Künstliche Intelligenz',r'künstliche[nr]? intelligenz|\bKI\b'),('Energiesparen / Energiekrise','energieeinspar|energiespar|energiekrise'),('Windenergie / Windkraft','windkraft|windenergie'),('Grundsteuer','grundsteuer'),('Wärmeplanung','wärmeplan'),('Photovoltaik','photovoltaik'),('Bauturbo','bau[- ]?turbo'),('Corona / Pandemie','corona|covid|pandemie')]:
     terms[name]=[i for i,r in enumerate(D) if r[4] in Y and r[0] in C and r[1]!='Nur Tagesordnungstitel' and re.search(pattern,titles[i],re.I)]
    payload=[[k,v,counts(v),cities(v)] for k,v in terms.items()]
    return [N,sorted(C),payload],changes
