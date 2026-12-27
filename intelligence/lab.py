import json, math, statistics
from functools import lru_cache
from pipeline import ROOT,IDS,load,digest
from rules import ZERO, EW, ACTIVE, target, dot

CFG=json.loads((ROOT/'study.json').read_text())


@lru_cache
def panel():
    series=[load(s)[0] for s in IDS]
    dates=[d for d,_ in series[0]]
    if not all([d for d,_ in r]==dates for r in series):
        raise ValueError('Calendar mismatch')
    return dates,tuple(tuple(v for _,v in r) for r in series)


def trade(current,goal,fee):
    if goal is None:
        return current,1.,0.
    if min(goal)<0 or sum(goal)>1.00000001 or not all(map(math.isfinite,goal)):
        raise ValueError('Exposure violation')
    # Solve for post-cost equity before allocating.
    value=1.
    for _ in range(6):
        turnover=sum(abs(g*value-w) for g,w in zip(goal,current))
        value=1-fee*turnover
    return goal,value,turnover


def evaluate(k,n,start,end,bps,source=None):
    dates,px=source or panel()
    w=previous=ZERO
    wealth=high=1.
    dd=turn=exposure=0.
    rets=[]
    signals=[]
    history=[]
    first=next(i for i,d in enumerate(dates) if d>=str(start))
    delay=CFG['delay']
    if first<3*n+delay:
        raise ValueError('Insufficient warmup')
    for i in range(first,len(dates)):
        if dates[i]>=str(end):
            break
        before=wealth
        if i>first:
            marked=tuple(v*p[i]/p[i-1] for v,p in zip(w,px))
            factor=1-sum(w)+sum(marked)
            wealth*=factor
            w=tuple(v/factor for v in marked)
        if (i-first)%CFG['step']==0:
            j=i-delay+1
            if k=='hold':
                goal=EW if i==first else None
            elif k=='equal':
                goal=EW
            elif k=='cash':
                goal=ZERO
            else:
                goal=target(k,tuple(p[j-3*n:j] for p in px),n,(history[-delay] if len(history)>=delay else ZERO) if k==40 else previous)
            w,ratio,t=trade(w,goal,bps/10000)
            previous=w
            signals.append(w)
            turn+=t
            wealth*=ratio
        history.append(w)
        exposure+=sum(w)
        high=max(high,wealth)
        dd=min(dd,wealth/high-1)
        rets.append(wealth/before-1)
    if len(rets)<2:
        raise ValueError('Empty interval')
    sd=statistics.stdev(rets)
    return dict(net=wealth-1,drawdown=dd,turnover=turn,exposure=exposure/len(rets),
                sharpe=statistics.mean(rets)*math.sqrt(252)/sd if sd else None,
                sessions=len(rets)),rets,signals


def uncertainty(r,bench):
    # Nonoverlapping 21-observation arithmetic excess blocks, normal approximation.
    diff=[a-b for a,b in zip(r,bench)]
    x=[sum(diff[i:i+21]) for i in range(0,len(diff)-20,21)]
    m=statistics.mean(x)
    se=statistics.stdev(x)/math.sqrt(len(x))
    return dict(blocks=len(x),mean=m,approx95=[m-1.96*se,m+1.96*se],
                adjusted_p=min(1,CFG['family']*math.erfc(abs(m/se)/math.sqrt(2))) if se else None)


