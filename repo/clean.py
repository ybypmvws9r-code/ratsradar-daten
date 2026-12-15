import re
ignore=set("""frau herr herrn herren doktor professor prof stadtrat stadträtin gemeinderätin gemeinderäte gemeinderats gemeinderates gemeinderäten stadtrats mitglied mitglieder mitgliedern mitgliedes mitglieds mitgliedern gemeinderatsmitglieder vertreter vertreters vertreterin vertretern stellvertreterin stellvertreters stellvertretung stellvertretungen stellvertretenden stellvertretender stellvertretende stellvertretend ehrenamtlichen ehrung blutspenderehrung verabschiedung begrüßung langjähriger langjährige nachfolge nachfolger nachfolgerin ausscheidenden ausscheidende verpflichtung verpflichtungen wiedergewählten besetzung neubesetzung neubesetzungen nachbesetzung nachrücker bürgermeister bürgermeisters bürgermeisterin oberbürgermeister oberbürgermeisterin vorsitzenden verbandsvorsitzenden ausschüssen ausschüsse ausschusses beschließenden beratenden gemeinderatssitzungen gemeinderatssitzung ausschusssitzungen sitzungen fraktionsantrag fraktionsanträge gemeinderatsfraktion interfraktioneller bekanntmachungen tagesordnung tagesordnungspunkt einladung vortrag referent referentin vorstellt stellt vorgestellt präsentiert erläutert berichtet eingeladen vortragende erörtert bestehenden vorliegenden allgemeinen gemarkung landkreises angelegenheiten unterrichtung protokoll niederschrift informationen""".split())
# Work on the index only. Never change the portal title.
routine=re.compile(r'\b(?:nachrücken|ausscheiden|mandatswechsel|folgt auf|ratswechsel|wechsel im (?:gemeinde|stadt)rat|verpflichtung|neubesetzung|nachbesetzung|umbesetzung|besetzung|verabschiedung|ehrung|einsetzung|bestellung|abbestellung|wahl|wiederwahl|ersatzwahl)\b',re.I)
role=re.compile(r'\b(?:gemeinder[aä]t\w*|stadtr[aä]t\w*|ratsmitglied\w*|mandatsträger\w*|ausschüss\w*|\w*ausschuss(?:es)?|\w*kommandant\w*|stellvertreter\w*|vorsitzend\w*|aufsichtsrat\w*|gremien|verbandsversammlung|bürgermeisterstellvertreter\w*)\b',re.I)
name=re.compile(r'\b(?:Frau|Herrn?|Stadträtin|Stadtrat|Gemeinderätin|Bürgermeisterin|Bürgermeister|Oberbürgermeisterin|Oberbürgermeister|Dr\.|Prof\.)\s+(?:(?:Dr\.|Prof\.|med\.|Ing\.|Gemeinderat|Gemeinderätin|Stadtrat|Stadträtin|Bürgermeister|von|van|de)\s+)*(?:[A-ZÄÖÜ][a-zäöüß]+(?:-[A-ZÄÖÜ][a-zäöüß]+)?\b)(?:\s+(?:von |van |de )?[A-ZÄÖÜ][a-zäöüß]+(?:-[A-ZÄÖÜ][a-zäöüß]+)?\b){0,2}')
def subject(title):
 if routine.search(title) and (role.search(title) or re.search(r'\b(?:Frau|Herrn?)\b',title)) and not re.search(r'\b(?:haushalt\w*|bauleitplanung|bebauungsplan|klimaschutz\w*|gebühren\w*|sanierung|stichwahl|bürgermeisterwahl|kommunalwahl|schulentwicklung\w*)\b',title,re.I):
  return ''
 if re.search(r'\b(?:blutspenderehrung|kommandantenwahl|personalwechsel|amtseinführung|verabschiedung von frau|verabschiedung von herrn)\b',title,re.I):return ''
 return name.sub(' / ',title)

def terms_only(title):
 return re.sub(r'\b(?:[A-ZÄÖÜ][a-zäöüß]+-){2,}(?=Straße|Weg|Platz|Halle|Stadion|Schule|Haus|Brücke|Park)', ' / ',title)

