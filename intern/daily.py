"""One published daily refresh for RatsRadar. All timestamps include the UTC offset."""
import datetime as dt
import json
import os
from pathlib import Path
import urllib.request
from urllib.error import HTTPError
from zoneinfo import ZoneInfo

BERLIN = ZoneInfo("Europe/Berlin")
FILE = "ratsradar-update.json"
PAGES = "https://ybypmvws9r-code.github.io/ratsradar-daten/"
# Last verified full scheduled run before introducing the timestamp file (run 27).
INITIAL = {"run": 49834160012, "completed": "2026-12-16T15:53:27+00:00"}

def previous():
    query = os.environ["GITHUB_RUN_ID"] + "-" + os.environ["GITHUB_RUN_ATTEMPT"]
    req = urllib.request.Request(PAGES + FILE + "?check=" + query, headers={"Cache-Control":"no-cache"})
    try:
        with urllib.request.urlopen(req, timeout=15) as response:
            value = json.loads(response.read(1024))
        stamp = dt.datetime.fromisoformat(value["completed"])
        if stamp.tzinfo is None or not isinstance(value["run"],int):
            raise ValueError("Zeitangabe fehlt")
        return {**({"countyRetry": True} if value.get("countyRetry") is True else {}), "run": value["run"], "completed": stamp.isoformat(timespec="seconds"), "retry": value.get("retry") is True}
    except HTTPError as exc:
        if exc.code != 404:
            raise
        return INITIAL

def needed(event, last, now):
    if event not in ("schedule", "catchup"):
        return True
    if event == "catchup" and (not last or last is INITIAL):
        raise ValueError("Veröffentlichung nicht verifizierbar")
    if not last or last.get("retry"):
        return True
    when = dt.datetime.fromisoformat(last["completed"]).astimezone(BERLIN)
    return when.date() != now.astimezone(BERLIN).date() or when > now

def gate():
    for attempt in range(3):
        try:
            last = previous()
            break
        except (OSError,ValueError,TypeError,KeyError):
            last = None
    if not last:
        print("::warning::Letzter Abruf unbekannt. Automatische Aktualisierung vorsorglich zulassen.")
    event = "catchup" if os.getenv("RR_CATCHUP") == "true" else os.environ["GITHUB_EVENT_NAME"]
    run = needed(event, last, dt.datetime.now(BERLIN))
    message = "Aktualisierung zugelassen" if run else "Heute bereits aktualisiert – kein erneuter PDF-Lauf"
    print(message, last)
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as out:
        print("###", message, file=out)
        if last:
            print("Letzter veröffentlichter Datenlauf", display(last), file=out)
    with open(os.environ["GITHUB_OUTPUT"], "a") as out:
        print("run="+str(run).lower(),file=out)
        print("last="+json.dumps(last,separators=(',',':')),file=out)

def display(record):
    return dt.datetime.fromisoformat(record["completed"]).astimezone(BERLIN).strftime("%d.%m.%Y um %H:%M Uhr")

def review(index, ft, calendar, plans, councils):
    """Separate retrieval failures from structural gaps in the current PDF catalog."""
    errors, gaps, notices = {}, {}, {}
    today=dt.datetime.now(BERLIN).date().isoformat()
    def note(city, reason):
        notices.setdefault(city, []).append(reason)
    def warn(city, reason):
        errors.setdefault(city, []).append(reason)
    for row in index["files"]:
        if row.get("error"):
            held=json.loads(os.getenv('RR_OWEN_ARCHIVE','[]'))
            if (row['city']=='Owen' and row['error']==today and held
                    and all(dt.date.fromisoformat(d).isoformat()<today for d in held)):
                note('Owen','Portal liefert keine Tagesordnung mehr. Archivstand erhalten für '+', '.join(held))
            else:
                warn(row["city"], "RIS-Abruf offen")
    for city, entry in calendar.items():
        if city == "_extra":
            for name, extra in entry.items():
                if extra.get("error"):
                    warn(name.removeprefix("Blatt "), "Amtsblattabruf offen" if name.startswith("Blatt ") else "Zusatzquelle offen")
            continue
        sessions=entry.get('sessions',[])
        fallback=city=='Leinfelden-Echterdingen' and any(
            x.get('notice') and x.get('portalLogin') and x.get('checked')==today and x.get('day','')>=today
            and not x.get('fetchFailed') and not x.get('stale') for x in sessions)
        if fallback:
            note(city,'Ratsportal verlangt Anmeldung. Öffentliche Bekanntmachungen der Stadt verwendet.')
        elif any(x.get('notice') for x in sessions):
            warn(city,'Ratsportal nicht bestätigt. Termine aus öffentlichen Bekanntmachungen der Stadt.')
        failed=sum(bool(x.get('fetchFailed')) for x in sessions)
        if fallback:
            archived=sum(bool(x.get('fetchFailed') and x.get('stale') and x.get('day') and x['day']<today) for x in sessions)
            if archived:note(city,f'{archived} vergangene Termine aus dem Archiv, nicht erneut bestätigt')
            failed-=archived
            if any(x.get('stale') and x.get('day','')>=today and not x.get('fetchFailed') for x in sessions):
                warn(city,'Anstehender Termin nicht bestätigt')
        if entry.get("fetchFailed"):
            warn(city, "Kalenderabruf offen")
        elif failed:
            warn(city, f"{failed} Sitzungstermine unbestätigt")
    for row in plans:
        if row.get("syncFailed"):
            warn(row["name"], "Haushaltsplan nicht bestätigt")
    for city, row in councils.items():
        if row.get("syncFailed"):
            warn(city, "Ratsbesetzung nicht bestätigt")
    for city, row in ft.get("cities", {}).items():
        if row.get("missing"):
            warn(city, f'{row["missing"]} PDF-Abrufe offen')
        total, covered = row.get("rows", 0), row.get("covered", 0)
        if total > covered:
            details = []
            if row.get("loginRequired"):
                details.append(f'Anmeldung erforderlich bei {row["loginRequired"]} von {total} Einträgen. Kein öffentlicher Volltext.')
            if "linked" in row and total > row["linked"]:
                details.append(f'{total-row["linked"]} ohne zugeordneten PDF-Link')
            if row.get("excluded"):
                details.append(f'Vom Datenschutzfilter ausgeschlossen: {row["excluded"]}')
            if row.get("empty"):
                details.append(f'Ohne lesbaren Text: {row["empty"]}')
            if city == "Hochdorf":
                details.append("Kurzberichte auch als Webtext verfügbar")
            gaps[city] = " · ".join([f"{covered} von {total} Einträgen mit PDF", *details])
    return {"errors": errors, "gaps": gaps, "notices": notices}

def stamp(report):
    if 'RR_LAST' not in os.environ:
        return ''
    record=json.loads(os.environ["RR_LAST"])
    if os.environ.get('RR_FULL')=='true':
        retry = bool(report["errors"])
        if retry:
            print(f'::warning::Kommunen mit Abrufproblemen: {len(report["errors"])}. Ersatzlauf bleibt zugelassen.')
        if os.getenv("GITHUB_STEP_SUMMARY"):
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as out:
                print("### Quellenprüfung 1.11", file=out)
                for city,reasons in report.get('notices',{}).items():
                    print('-',city,'·',', '.join(reasons),file=out)
                for key, title in [("errors","Abrufprobleme"), ("gaps","PDF-Lücken ab 2026")]:
                    print(f'**{title} · {len(report[key])} Kommunen**', file=out)
                    for city, reasons in sorted(report[key].items()):
                        print("-", city, "·", ", ".join(reasons) if isinstance(reasons,list) else reasons, file=out)
        record={"retry":retry,"run":int(os.environ["GITHUB_RUN_ID"]), "completed":dt.datetime.now(BERLIN).isoformat(timespec="seconds")}
    # A verified county-only repair can clear its own flag, never unrelated failures.
    if record and 'countyDate' in report:
        if 'Landkreis Esslingen' in report['errors']:
            record.update(countyRetry=True, retry=True)
        elif record.get('countyRetry') and report['countyDate']==dt.datetime.now(BERLIN).date().isoformat():
            record.pop('countyRetry')
            record['retry']=bool(report['errors'])
    # This file goes live atomically with the encrypted app, only if Pages deploys.
    if record:
        Path("public",FILE).write_text(json.dumps(record))
        return ("Datenlauf mit Abrufhinweisen · " if record.get("retry") else "Letzte Datenaktualisierung · ")+display(record)
    return "Letzte erfolgreiche Datenaktualisierung unbekannt"

if __name__=="__main__":
    gate()
