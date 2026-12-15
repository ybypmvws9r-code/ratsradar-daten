"""Local PDF extraction. Keep page-level sets only. Not anonymisation."""
import re,unicodedata
# Do not exclude substantive words by frequency, including Müllerstraße.
risk=re.compile(r'(?i)\b(?:geboren am|geburtsdatum|geb\. am)\s*:?\s*\d{1,2}\.\s*\d{1,2}\.\s*\d{2,4}\b|\b(?:patientenakte|sozialversicherungsnummer|personalakte|krankenversichertennummer|ärztliches attest|anamnese|nicht[ -]?öffentliche (?:vorlage|sitzungsunterlage))\b')
contact=re.compile(r'(?i)(?:https?://|www\.)\S+|[\w.%+\-]+\s*(?:@|\[at\]|\(at\))\s*[\w.\-]+|\b[a-z]{2}\s*\d\s*\d(?:[ -]*\d){12,30}\b|\b(?:IBAN|BIC|SWIFT|kontonummer|konto-?nr|bankverbindung|telefon|fax|mobil|durchwahl|tel\.)\s*[:.]?[^\n]{0,80}')
address=re.compile(r'(?i)\b(?:[\w-]+(?:straße|strasse|str\.|platz|weg|gasse|allee)|[\w-]+ straße)\s+\d{1,4}[a-z]?\b|\b\d{5}\s+[a-zäöüß-]{2,}')
person=re.compile(r'\b(?:Herrn?|Frau|Dr\.|Prof\.|Ansprechpartner(?:in)?|Bearbeiter(?:in)?|Sachbearbeiter(?:/in|in)?|Bürgermeister(?:in)?|Oberbürgermeister(?:in)?|Stadtrat|Stadträtin|Gemeinderätin|Ortsvorsteher(?:in)?|gez\.)\s*:?\s+(?:(?:Herr|Frau|Dr\.|Prof\.|med\.)\s+)*(?:[A-ZÄÖÜ][a-zäöüß-]{1,}(?:\s+(?:von |van )?[A-ZÄÖÜ][a-zäöüß-]{1,})?)')
word=re.compile('[a-zäöüß0-9]+')
def excluded(text):
    return bool(risk.search(text))
def tokens(page):
    s=unicodedata.normalize('NFKC',page).replace('\xad','')
    s=re.sub(r'(?<=[a-zäöüß])-\s*\n\s*(?=[a-zäöüß])','',s)
    # Suppress contact lines and the paired name printed elsewhere on that page.
    pairs=re.findall(r'(?i)\b([a-zäöüß-]{2,})[._]([a-zäöüß-]{2,})@',s)
    s=contact.sub(' ',s)
    s=address.sub(' ',s)
    s=person.sub(' ',s).lower().replace('ß','ss')
    omit={x.lower().replace('ß','ss') for pair in pairs for x in pair}
    return {w for w in word.findall(s) if 2<=len(w)<=80 and w.isalpha() and w not in omit}
