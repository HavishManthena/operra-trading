import sqlite3,json,hashlib
from pipeline import ROOT


def encode(x):
    return json.dumps(x,sort_keys=True,allow_nan=False,separators=(',',':'))


def connect(path=ROOT/'lab.sqlite'):
    db=sqlite3.connect(path,timeout=10)
    db.executescript("""
        CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY,kind TEXT,body TEXT);
        CREATE TABLE IF NOT EXISTS books(name TEXT PRIMARY KEY,body TEXT);
    """)
    return db


def record(db,kind,body):
    text=encode(body)
    key=hashlib.sha256((kind+text).encode()).hexdigest()
    db.execute('INSERT OR IGNORE INTO records VALUES(?,?,?)',(key,kind,text))
    return key

