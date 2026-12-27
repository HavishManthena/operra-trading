import json,sys,itertools,statistics
from lab import evaluate,uncertainty,CFG,ACTIVE
from pipeline import ROOT,IDS,digest
from store import record,connect

H=ROOT/'handover'


def write(name,obj):
    (H/name).write_text(json.dumps(obj,indent=2,allow_nan=False,sort_keys=True)+'\n',encoding='utf8')


def execute(final=False):
    db=connect()
    hashes={s:digest(ROOT/'data'/f'{s}.csv') for s in IDS}
    code={s:digest(ROOT/s) for s in ['rules.py','lab.py','pipeline.py','study.json','batch.py']}
    plan=CFG['folds']+([CFG['holdout']] if final else [])
    costs=CFG['baseline_bps']
    runs={}
    summary=[]
    signals={}
    def run(k,n,a,b,cost):
        result,r,s=evaluate(k,n,a,b,cost)
        body=dict(strategy=k,window=n,start=a,end_exclusive=b,bps=cost,metrics=result,
                  datasets=hashes,code=code,version=1)
        key=record(db,'experiment',body)
        runs[key]=body
        return key,r,s
    for a,b in plan:
        refs={k:run(k,20,a,b,costs) for k in ('equal','hold','cash')}
        for k in ACTIVE:
            train=[run(k,n,2001,a,costs)[0] for n in CFG['windows']]
            winner=max(train,key=lambda key:runs[key]['metrics']['net'])
            n=runs[winner]['window']
            key,r,s=run(k,n,a,b,costs)
            stress=run(k,n,a,b,CFG['stress_bps'])[0]
            if [a,b]!=CFG['holdout']:
                signals.setdefault(k,[]).extend(s)
            net=runs[key]['metrics']['net']
            summary.append(dict(strategy=k,start=a,train=train,selected=n,evaluation=key,
                stress=stress,benchmarks={z:v[0] for z,v in refs.items()},
                uncertainty=uncertainty(r,refs['equal'][1]),
                conclusion='below cash' if net<0 else 'below equal' if net<runs[refs['equal'][0]]['metrics']['net'] else 'matched or exceeded both'))
        db.commit()
        print(a,len(runs),flush=True)
    distances=[]
    for i,j in itertools.combinations(ACTIVE,2):
        distance=statistics.mean(sum(abs(a-b) for a,b in zip(u,v)) for u,v in zip(signals[i],signals[j]))
        distances.append((distance,i,j))
    ranks=[]
    for k in ACTIVE:
        folds=[x for x in summary if x['strategy']==k and x['start']<2025]
        excess=[runs[x['evaluation']]['metrics']['net']-runs[x['benchmarks']['equal']]['metrics']['net'] for x in folds]
        ranks.append(dict(strategy=k,median_fold_excess=statistics.median(excess)))
    ranks.sort(key=lambda x:-x['median_fold_excess'])
    obj=dict(version=1,protocol=CFG,code=code,datasets=hashes,experiments=runs,folds=summary,
             hypothesis='Net performance exceeds the rebalanced equal-weight basket. See STRATEGY_REGISTRY by numeric id.',
             execution='BACKTEST_METHODOLOGY.md', ranking=ranks,overlap=sorted(distances),
             reproduce='python batch.py --final' if final else 'python batch.py')
    if final:
        write('EXPERIMENT_RESULTS.json',obj)
    else:
        print(ranks[:3], sorted(distances)[:3])
    return obj


if __name__=='__main__':
    execute(sys.argv[1:]==['--final'])

