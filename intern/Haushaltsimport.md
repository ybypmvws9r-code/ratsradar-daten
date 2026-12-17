# Haushaltspläne aus den Fraktionen

Der Import läuft im Projekt auf einem Verwaltungsrechner mit Python 3.12, lxml, Poppler und für bekannte Scans zusätzlich Tesseract, Pillow und NumPy. PDFs außerhalb des Repositories ablegen. Vor der Übernahme Kommune, Planjahr und Freigabe zur Nutzung der aggregierten Beträge prüfen.

1. Im Ordner `intern` die Vorschau starten, z. B. mit `python budget_import.py /tmp/Plan.pdf Lenningen --draft`. Bei einem beschlossenen Plan entfällt `--draft`.
2. Produktgruppen, Jahresüberschriften, Beträge und PDF-Seiten mit der Vorlage vergleichen. Nur den ordentlichen Aufwand des Kernhaushalts übernehmen. Keine Ergebnisse, Investitionen oder künftigen Finanzplanwerte.
3. Bei unbekanntem Scan oder Sonderlayout die geprüften Zeilen in einer UTF-8-CSV mit Kopfzeile `Jahr;Produktgruppe;Euro;PDF-Seite` bereitstellen. Ganze Euro ohne Tausendertrennzeichen verwenden. Die PDF-Seitenzählung beginnt bei 1. Mit `--rows /tmp/Werte.csv` werden ausschließlich diese Zeilen verwendet.
4. Den geprüften Aufruf mit `--apply` wiederholen. Bestehende Werte bleiben erhalten. Konflikte werden ausgegeben. `python test_budget_history.py` ausführen und die Änderungen an `budget_history.json` prüfen.
5. Nur die geprüfte JSON-Datei committen und auf main veröffentlichen. Die Oberfläche zeigt den Beleg mit Dokumentkennung und Seite. PDF und CSV verbleiben außerhalb des Projekts. Das Original für Rückfragen anhand seiner SHA-256-Kennung intern aufbewahren.
