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
        return {"run": value["run"], "completed": stamp.isoformat(timespec="seconds")}
    except HTTPError as exc:
        if exc.code != 404:
            raise
        return INITIAL

def needed(event, last, now):
    if event != "schedule" or not last:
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
    run = needed(os.environ["GITHUB_EVENT_NAME"], last, dt.datetime.now(BERLIN))
    message = "Aktualisierung zugelassen" if run else "Heute bereits aktualisiert – kein erneuter PDF-Lauf"
    print(message, last)
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as out:
        print("###", message, file=out)
        if last:
            print("Letzter erfolgreicher Datenabruf", display(last), file=out)
    with open(os.environ["GITHUB_OUTPUT"], "a") as out:
        print("run="+str(run).lower(),file=out)
        print("last="+json.dumps(last,separators=(',',':')),file=out)

def display(record):
    return dt.datetime.fromisoformat(record["completed"]).astimezone(BERLIN).strftime("%d.%m.%Y um %H:%M Uhr")

def stamp():
    if 'RR_LAST' not in os.environ:
        return ''
    record=json.loads(os.environ["RR_LAST"])
    if os.environ.get('RR_FULL')=='true':
        record={"run":int(os.environ["GITHUB_RUN_ID"]), "completed":dt.datetime.now(BERLIN).isoformat(timespec="seconds")}
    # This file goes live atomically with the encrypted app, only if Pages deploys.
    if record:
        Path("public",FILE).write_text(json.dumps(record))
        return "Letzte erfolgreiche Datenaktualisierung · "+display(record)
    return "Letzte erfolgreiche Datenaktualisierung unbekannt"

if __name__=="__main__":
    gate()
