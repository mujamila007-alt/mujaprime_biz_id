"""One-shot logical backup of primary Firestore. No cloud writes except a private encrypted Drive archive."""
import datetime as dt
import getpass
import gzip
import hashlib
import io
import json
import secrets
import sqlite3
from urllib.parse import quote

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.scrypt import Scrypt

PROJECT = 'shoppe-muja-prime'
ROOT = 'projects/' + PROJECT + '/databases/(default)/documents'
BASE = 'https://firestore.googleapis.com/v1/' + ROOT
MAGIC = b'MP-COLAB-1'
LIMIT = 128 * 1024 * 1024
REQUIRED = ('products', 'registrations', 'orders')


def check(ok, message):
    if not ok:
        raise ValueError(message)


def encode(obj):
    return json.dumps(obj, sort_keys=True, separators=(',', ':'), allow_nan=False).encode()


def path_of(doc):
    name = doc['name']
    check(name.startswith(ROOT + '/'), 'wrong project')
    path = name[len(ROOT)+1:]
    parts = path.split('/')
    check(len(parts) % 2 == 0 and all(p not in ('', '.', '..') for p in parts), 'bad path')
    check(doc.get('updateTime') and doc.get('createTime'), 'incomplete document')
    return path


def pages(call):
    token, seen = None, set()
    while True:
        page = call(token)
        check(isinstance(page, dict) and 'error' not in page, 'invalid response')
        yield page
        token = page.get('nextPageToken')
        if not token:
            return
        check(isinstance(token, str) and token not in seen and len(seen) < 1500, 'pagination')
        seen.add(token)


def capture(request, budget=1500):
    check(type(budget) is int and 0 < budget <= 1500, 'budget')
    at = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(seconds=5)).isoformat(timespec='milliseconds').replace('+00:00','Z')
    collections, docs, names, size = [], [], set(), 0
    def inventory(token):
        data = dict(readTime=at, pageSize=100)
        if token:
            data['pageToken'] = token
        return request('POST', BASE + ':listCollectionIds', data)
    for page in pages(inventory):
        for cid in page['collectionIds']:
            check(cid and '/' not in cid and cid not in ('.','..') and cid not in collections, 'inventory')
            collections.append(cid)
    check(set(REQUIRED).issubset(collections), 'unexpected source')
    for cid in collections:
        def read(token):
            check(budget > 0, 'read cap')
            params = dict(readTime=at, recursive='true', pageSize=min(budget, 40))
            if token:
                params['pageToken'] = token
            return request('GET', BASE + '/' + quote(cid, safe=''), params)
        for page in pages(read):
            rows = page.get('documents', [])
            check(isinstance(rows, list) and len(rows) <= budget, 'page size')
            budget -= max(1, len(rows))
            for row in rows:
                path = path_of(row)
                check(path.startswith(cid + '/') and path not in names, 'duplicate or unexpected document')
                names.add(path)
                size += len(encode(row))
                check(size <= LIMIT, 'size cap')
                docs.append(row)
    return dict(project=PROJECT, readTime=at, collections=collections, docs=docs)


def derive(password, salt):
    check(len(password) >= 16, 'password length')
    return Scrypt(salt=salt, length=32, n=2**16, r=8, p=1).derive(password.encode())


def encrypt(data, password):
    salt, nonce = secrets.token_bytes(16), secrets.token_bytes(12)
    check(len(data) <= LIMIT, 'size cap')
    return MAGIC + salt + nonce + AESGCM(derive(password, salt)).encrypt(nonce, gzip.compress(data), MAGIC)


def recover(blob, password, expected=None, inspect=None):
    check(blob.startswith(MAGIC), 'archive format')
    p = len(MAGIC)
    cipher = AESGCM(derive(password, blob[p:p+16]))
    zipped = cipher.decrypt(blob[p+16:p+28], blob[p+28:], MAGIC)
    with gzip.GzipFile(fileobj=io.BytesIO(zipped)) as stream:
        raw = stream.read(LIMIT+1)
    check(len(raw) <= LIMIT, 'size cap')
    digest = hashlib.sha256(raw).hexdigest()
    check(expected is None or digest == expected, 'archive mismatch')
    snapshot = json.loads(raw)
    check(snapshot['project'] == PROJECT, 'wrong project')
    db = sqlite3.connect(':memory:')
    try:
        db.execute('PRAGMA temp_store=MEMORY')
        db.execute('CREATE TABLE documents(path TEXT PRIMARY KEY, raw TEXT NOT NULL)')
        for doc in snapshot['docs']:
            path = path_of(doc)
            check(path.split('/')[0] in snapshot['collections'], 'unknown collection')
            db.execute('INSERT INTO documents VALUES(?,?)', (path, encode(doc).decode()))
        db.commit()
        check(db.execute('PRAGMA integrity_check').fetchone() == ('ok',), 'integrity')
        snapshot['docs'] = [json.loads(row[0]) for row in db.execute('SELECT raw FROM documents ORDER BY rowid')]
        check(hashlib.sha256(encode(snapshot)).hexdigest() == digest, 'restore mismatch')
        counts = {k: db.execute('SELECT count(*) FROM documents WHERE path GLOB ? AND path NOT GLOB ?',
                                 (k+'/*',k+'/*/*')).fetchone()[0] for k in REQUIRED + ('collection_items',)}
        check(all(counts[k] for k in REQUIRED), 'empty core collection')
        if inspect:
            inspect(db)
        return dict(readTime=snapshot['readTime'], documents=len(snapshot['docs']),
                    collections=len(snapshot['collections']), counts=counts, sha256=digest)
    finally:
        db.close()


def backup(request, save_and_read, password):
    raw = encode(capture(request))
    digest = hashlib.sha256(raw).hexdigest()
    blob = encrypt(raw, password)
    recover(blob, password, digest)
    name = 'MUJAPRIME-' + dt.datetime.now(dt.timezone.utc).strftime('%Y%m%dT%H%M%SZ') + '-' + secrets.token_hex(4) + '.mpb'
    stored = save_and_read(name, blob)
    check(blob == stored, 'storage mismatch')
    return dict(name=name, **recover(stored, password, digest))


def colab():
    from google.colab import auth
    from google.auth import default
    from google.auth.transport.requests import AuthorizedSession
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaIoBaseUpload
    auth.authenticate_user()
    credentials, _ = default()
    session = AuthorizedSession(credentials, max_refresh_attempts=0)
    drive = build('drive', 'v3', credentials=credentials, cache_discovery=False)
    stage = 'Drive access'
    try:
        quota = drive.about().get(fields='storageQuota').execute()['storageQuota']
        check(int(quota.get('limit',0))-int(quota.get('usage',0)) > LIMIT + 1048576, 'capacity')
        stage = 'passphrase'
        password = getpass.getpass('Frasa sandi backup baru, minimal 16 karakter. Simpan di pengelola sandi: ')
        check(len(password)>=16 and password == getpass.getpass('Ulangi frasa sandi: '), 'confirmation')
        def request(method, url, data):
            nonlocal stage
            stage = 'Firestore read'
            opts = {'params':data} if method=='GET' else {'json':data}
            response = session.request(method, url, timeout=35, allow_redirects=False, **opts)
            stage = 'Firestore HTTP ' + str(response.status_code) + ' or validation'
            check(response.status_code == 200, 'read')
            return response.json()
        def save_and_read(name, blob):
            nonlocal stage
            stage = 'Drive encrypted upload'
            media = MediaIoBaseUpload(io.BytesIO(blob), mimetype='application/octet-stream', resumable=True)
            f = drive.files().create(body={'name':name}, media_body=media, fields='id,shared,ownedByMe').execute()
            check(f.get('shared') is False and f.get('ownedByMe') is True, 'private storage')
            stage = 'Drive readback and restore'
            return drive.files().get_media(fileId=f['id']).execute()
        print('PASS', json.dumps(backup(request, save_and_read, password)))
    except Exception as exc:
        print('BLOCKED', stage, type(exc).__name__, getattr(getattr(exc,'resp',None),'status',''))
    finally:
        session.close()
