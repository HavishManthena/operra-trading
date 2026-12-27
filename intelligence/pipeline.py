import csv, hashlib, json, math, time, urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent
IDS = ('DEXUSEU','DEXUSUK','DEXUSAL')
DATA = ROOT/'data'


def digest(path):
    return hashlib.sha256(path.read_bytes().replace(b'\r\n', b'\n')).hexdigest()


def parse(text, symbol):
    if symbol not in IDS:
        raise ValueError('Unknown dataset')
    rows = csv.reader(text.splitlines())
    if next(rows) != ['observation_date',symbol]:
        raise ValueError('Header mismatch')
    output = []
    previous = ''
    missing = 0
    for day, value in rows:
        if date.fromisoformat(day).isoformat()!=day or day<=previous:
            raise ValueError('Invalid calendar or order')
        previous = day
        if not '2000' <= day < '2026':
            continue
        if value in ('','.'):
            missing += 1
            continue
        price = float(value)
        if not math.isfinite(price) or price<=0:
            raise ValueError('Invalid price')
        if output and (date.fromisoformat(day)-date.fromisoformat(output[-1][0])).days>7:
            raise ValueError('Unexpected gap')
        output.append((day,price))
    if any(sum(d.startswith(str(y)) for d,_ in output)<240 for y in range(2000,2026)):
        raise ValueError('Incomplete year')
    return output, missing


def build():
    DATA.mkdir(exist_ok=True)
    manifest = {}
    for symbol in IDS:
        raw = ROOT/'raw'/f'{symbol}.csv'
        raw.parent.mkdir(exist_ok=True)
        if not raw.exists():
            time.sleep(2)
            with urllib.request.urlopen('https://fred.stlouisfed.org/graph/fredgraph.csv?id='+symbol,timeout=45) as r:
                content = r.read()
            parse(content.decode(),symbol)
            raw.write_bytes(content)
        rows, missing = parse(raw.read_text(),symbol)
        path = DATA/f'{symbol}.csv'
        path.write_text('observation_date,'+symbol+'\n'+''.join(f'{d},{p}\n' for d,p in rows),newline='\n')
        manifest[symbol] = dict(version=1, source='https://fred.stlouisfed.org/series/'+symbol,
            sha256=digest(path), count=len(rows), start=rows[0][0], end=rows[-1][0], blanks_removed=missing)
    (DATA/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')


def load(symbol):
    if symbol not in IDS:
        raise ValueError('Unknown dataset')
    meta=json.loads((DATA/'manifest.json').read_text())[symbol]
    path=DATA/f'{symbol}.csv'
    if digest(path)!=meta['sha256']:
        raise ValueError('Dataset digest mismatch')
    rows,_=parse(path.read_text(),symbol)
    if len(rows)!=meta['count']:
        raise ValueError('Count mismatch')
    return rows,meta['sha256']


if __name__=='__main__':
    build()


