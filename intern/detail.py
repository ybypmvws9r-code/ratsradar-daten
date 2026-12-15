from urllib.parse import urljoin,urlsplit
from html import unescape
import re
def links_of(u,t):
 for link,extra in re.findall(r'href="([^"]+?\.pdf)"([^>]*)>',t,re.I):
  link=urljoin(u,unescape(link))
  if urlsplit(link).hostname!=urlsplit(u).hostname:continue
  name=unescape(extra)
  title=re.search("PDF-Datei '(.*?)' in",name)
  if title:
   name=title[1]
   if 'Sammeldokument' in name:continue
  else:name=link.split('/')[-1][:-4].replace('_',' ')
  yield link,name
