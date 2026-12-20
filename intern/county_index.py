"""Authenticated, portable snapshot of the public, filtered Kreis search index."""
import gzip, hashlib, json, os
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

SOURCE = Path(__file__).with_name('kreis.enc')
CONTEXT = b'RatsRadar-Kreis-v1'

def cipher(password, salt):
    if len(password) < 12:
        raise ValueError('Kennwort fehlt')
    return AESGCM(hashlib.pbkdf2_hmac('sha256', password, salt, 1_000_000, 32))

def decode(blob, password):
    raw = cipher(password, blob[:16]).decrypt(blob[16:28], blob[28:], CONTEXT)
    return json.loads(gzip.decompress(raw))

def save(data, password, path=SOURCE):
    if issues(data) or not data.get('pages') or not data.get('lists'):
        raise ValueError('Kreisstand unvollständig')
    salt, nonce = os.urandom(16), os.urandom(12)
    raw = gzip.compress(json.dumps(data, ensure_ascii=False).encode())
    blob = salt + nonce + cipher(password, salt).encrypt(nonce, raw, CONTEXT)
    if decode(blob, password) != data:
        raise ValueError('Kreis-Rücklesetest fehlgeschlagen')
    temp = path.with_suffix('.tmp')
    temp.write_bytes(blob)
    temp.replace(path)

def issues(data):
    errors = []
    if data.get('directoryFailed'):
        errors.append('Gremienverzeichnis nicht aktualisiert')
    for count, what in ((len(data.get('failed', [])), 'Gremienlisten'),
                        (data.get('detailFailed', 0), 'Sitzungsdetails'),
                        (data.get('pdfFailed', 0), 'PDF-Abrufe')):
        if count:
            errors.append(f'{count} {what} nicht aktualisiert')
    return errors

def prefer_snapshot(current, password):
    if SOURCE.exists():
        saved = decode(SOURCE.read_bytes(), password)
        if saved['date'] > current['date'] or (
            saved['date'] == current['date'] and (issues(current) or not current.get('pages'))
        ):
            return saved
    return current
