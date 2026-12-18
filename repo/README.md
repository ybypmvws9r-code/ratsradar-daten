# RatsRadar – öffentliche Daten für den Landkreis Esslingen

Die führende Quelle der 33 öffentlichen Ratsbestände, ihrer Prüfstände, der Haushaltsdaten und Mandate ist `source/councils.sqlite`. In `repo` schreibt `python update.py` geprüfte Änderungen in einer Transaktion. Fehlgeschlagene Abrufe behalten ihre bisherigen Einträge. `python publish.py` liest die Datenbank und schreibt die Webausgabe nach `public`. Nur der ältere PDF-Archivimport erhält bei Bedarf temporäre JSON-Dateien. Die Datenbank enthält ausschließlich bereits öffentliche Daten. Haushalts- und Mandatsdaten werden pro Kommune in municipal_data gespeichert. Geschützte Kalender und PDF-Indizes haben weiterhin eigene Importwege.

Mit `python test_council_db.py` lassen sich Aktualisierung, Rücknahme fehlerhafter Änderungen und Archivexport auf Kopien prüfen. Die Erstübernahme mit `python council_db.py --migrate` benötigt die alten Quellen und verweigert das Überschreiben der bestehenden Datenbank.

## GitHub Pages

Den Inhalt dieses Ordners einschließlich .github/workflows/pages.yml in den Hauptbranch eines eigenen Repositorys übernehmen. Unter Settings → Pages → Source die Option GitHub Actions wählen. Der Workflow benötigt Schreibrecht auf den Hauptbranch sowie die Berechtigung, Pages zu veröffentlichen. Keine persönlichen Schlüssel hinterlegen. Unter Actions → RatsRadar → Run workflow zunächst ohne Abruf starten. Unter der ausgegebenen Pages-Adresse index.json aufrufen. Das Stammverzeichnis selbst enthält keine Webseite.

Geplant sind der Morgenlauf um 04:17 Uhr und der Kontrolllauf um 07:37 Uhr (Europe/Berlin). Das PDF-Archiv wird um 21:15 Uhr geprüft. GitHub kann Starts verzögern und Zeitpläne öffentlicher Repositorys nach 60 Tagen ohne Aktivität deaktivieren. Bei einem Fehler das Actions-Protokoll prüfen. Einzelne fehlerhafte Quellen behalten ihren vorherigen Stand. Der Job meldet dann nach der Veröffentlichung einen Fehler. Scheitert die Gesamtprüfung, bleibt die vorige Veröffentlichung aktiv.

## Abdeckung

Die Ausgangsdaten enthalten öffentliche Metadaten von 33 Kommunen. 20 RIS-Portale und drei gremien.info-Quellen werden für Sitzungen bis einschließlich heute erneut geprüft, mindestens 45 Tage rückwirkend. Esslingen prüft die ersten drei Seiten der aktuellen Anträge und des Vorlagenregisters. Ältere Änderungen, Rücknahmen und Lücken können unentdeckt bleiben. Neun weitere Kommunen sind Archivbestände. Die Suchseite verlinkt weitere Portale. Es gibt keinen PDF-Download durch den Job.

Die Suche übernimmt neue Jahre sofort. Für Trends werden nur Kommunen mit Standardtreffern in allen Vergleichsjahren berücksichtigt. Ein neues Jahr wird erst bei mindestens zwei durchgehend vertretenen Kommunen einbezogen. Die Gruppengröße kann sich ändern.

## Format

Jede Zeile in source enthält Kommune, Typ, Kennung, Titel, Jahr, HTTPS-Quelle, zwei leere reservierte Felder und gegebenenfalls das Sitzungsdatum. index.json verweist auf Dateien mit Inhaltsprüfsummen. Die Analyse verwendet Zeilennummern in der Reihenfolge des Index. Bei Formatänderungen auch die Ghost-Anwendung prüfen.
