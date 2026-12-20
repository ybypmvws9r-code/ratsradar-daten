# Region Stuttgart in der Recherche

Der Datenlauf von pages.yml ruft calendar_store.py mit --refresh auf. supplement.refresh verbindet den öffentlichen Sitzungskalender mit region_sources.update. Die Verbandsseiten und der PDF-Index stehen unter _extra → Region Stuttgart → index im verschlüsselten SQLite-Kalender. Der Export komprimiert den Index innerhalb der geschützten App. Das Öffnen der Recherche entpackt ihn lokal. Suchwörter werden nicht an den Verband gesendet.

## Quellen

- Das Ratsportal liefert den iCalendar ab 2025. Tagesordnungspunkte und Anhänge stammen nur aus dem öffentlichen Abschnitt einer Sitzung. Protokollangaben werden nur bei eindeutiger Übereinstimmung von Datum, Tagesordnungspunkt und Vorlagennummer übernommen.
- Die deutsche Sitemap des Verbands liefert Meldungen, Bekanntmachungen, Regionalplanung, Landschaftsplanung, Regionalverkehrsplan und Beteiligungsverfahren. Das Änderungsdatum dient der Aktualisierung. Bei Meldungen zählt das Veröffentlichungsdatum für den Jahresfilter.
- Bei PDFs zählen die verlinkenden Meldungen oder Sitzungen für den Jahresfilter. Mehrfach verlinkte PDFs erscheinen in der Ergebnisliste einmal pro URL. Die Seitenzählung beginnt bei der ersten PDF-Seite. Wörter einer Abfrage müssen auf derselben Seite vorkommen. Für undatierte Materialien „Alle Jahre“ wählen.

## Betrieb und Prüfung

Der erste Import erfolgt schrittweise. Je Datenlauf werden bis zu 180 Seiten und 180 PDFs mit jeweils drei parallelen Abrufen bearbeitet. Pro Gruppe werden nach 105 Sekunden keine weiteren Abrufe begonnen. Laufende Abrufe haben eigene Zeitgrenzen. Geänderte Artikel, neue Dokumente und noch offene Abrufe werden bei weiteren Läufen berücksichtigt. Unveränderte Dokumente werden nach 30 Tagen erneut geprüft.

Bei einem Abruffehler bleibt der alte Bestand mit Hinweis erhalten. Bei einem Verlust von über einem Fünftel der Sitemap wird der Katalog nicht ersetzt. Regulär entfernte Links entfallen beim nächsten erfolgreichen Abgleich. Große Karten und Scans ohne Text bleiben über ihre Beschriftung auffindbar. Die Anzeige unter „Region Stuttgart · Datenstand und Grenzen“ benennt die Lücken. Ein fehlender Treffer ist kein Nachweis, dass es keine Beratung gab.

Für die lokale Prüfung im Verzeichnis intern python -m unittest test_region33 ausführen. In der App unter Recherche die Ebene Region Stuttgart wählen, nach Windkraft suchen, anschließend „Nur PDF-Suche“ wählen und einen Seitenlink im Original prüfen.
