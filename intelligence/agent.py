from contextlib import closing
import sys,json,argparse
from store import encode,record,connect
from pipeline import ROOT,load,digest
from paper import paper
from lab import evaluate,ACTIVE,CFG
H=ROOT/'handover'


def read(name):
    return json.loads((H/(name+'.json')).read_text(encoding='utf8'))


def backtest(db,strategy,window=20,bps=5,start=2010,end=2015):
    if (type(strategy)!=int or strategy not in ACTIVE or type(window)!=int or window not in CFG['windows']
        or type(bps)!=int or not 0<=bps<=100 or not (type(start)==type(end)==int and 2001<=start<end<=2025)):
        raise ValueError('Unsupported experiment or reserved date')
    result=evaluate(strategy,window,start,end,bps)[0]
    body=dict(version=1,strategy=strategy,window=window,bps=bps,start=start,end=end,
              inputs={f:digest(ROOT/f) for f in ['lab.py','rules.py','pipeline.py','study.json','data/manifest.json']},metrics=result)
    return dict(id=record(db,'experiment',body),result=body)


def history(db,kind='experiment',limit=10,offset=0):
    if type(limit)!=int or not 1<=limit<=100 or type(offset)!=int or offset<0:
        raise ValueError('Invalid page')
    return [dict(id=k,record=json.loads(v)) for k,v in db.execute(
        'SELECT id,body FROM records WHERE kind=? ORDER BY rowid DESC LIMIT ? OFFSET ?',(kind,limit,offset))]


def data(symbol,start,end):
    rows,sha=load(symbol)
    return dict(sha256=sha,rows=[x for x in rows if start<=x[0]<end])


def search(db,query):
    if not isinstance(query,str) or not query.strip():
        raise ValueError('Search text required')
    items=read('SOURCE_INDEX')+read('STRATEGY_REGISTRY')
    items.extend(json.loads(v) for v, in db.execute("SELECT body FROM records WHERE kind='finding'"))
    return [x for x in items if query.casefold() in encode(x).casefold()]


def finding(db,text,source):
    if not all(isinstance(s,str) and 0<len(s.strip())<=4000 for s in (text,source)):
        raise ValueError('Missing or excessive text')
    return record(db,'finding',dict(version=1,text=text,source=source,status='hypothesis'))


def report(strategy):
    obj=read('EXPERIMENT_RESULTS')
    rows=[]
    for f in obj['folds']:
        if f['strategy']==strategy:
            ids=[*f['train'],f['evaluation'],f['stress'],*f['benchmarks'].values()]
            rows.append(dict(fold=f,runs={i:obj['experiments'][i] for i in ids}))
    return dict(registry=next(x for x in read('STRATEGY_REGISTRY') if x['id']==strategy),results=rows)


def call(db,cmd,args,allowed=False):
    if cmd=='paper':
        if args.get('action')!='risk' and not allowed:
            raise PermissionError('Paper writes disabled')
        return paper(db,**args)
    if cmd=='compare' and not args:
        return read('EXPERIMENT_RESULTS')['ranking']
    if cmd in ['report','data']:
        return dict(report=report,data=data)[cmd](**args)
    return dict(search=search,finding=finding,history=history,backtest=backtest)[cmd](db,**args)


if __name__=='__main__':
    try:
        ap=argparse.ArgumentParser()
        ap.add_argument('command')
        ap.add_argument('payload',nargs='?',default='{}')
        ap.add_argument('--paper-write',action='store_true')
        a=ap.parse_args()
        with closing(connect()) as db, db:
            db.execute('BEGIN IMMEDIATE')
            result=call(db,a.command,json.loads(a.payload),a.paper_write)
            output=encode(dict(ok=True,data=result))
        print(output)
    except Exception as e:
        print(encode(dict(ok=False,error=type(e).__name__,detail=str(e))))
        sys.exit(1)


