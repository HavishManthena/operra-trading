"""Long-only, three-currency target functions. Inputs end at the decision date."""
from math import sqrt
from statistics import fmean as avg
from itertools import pairwise

SINGLE=(1,2,3,4,7,9,10,11,12,25,27,28)
ACTIVE=SINGLE+(17,18,19,35,36,39,40)
ZERO=(0.,)*3
EW=(1/3,)*3


def sd(x):
    m=avg(x)
    return sqrt(avg((a-m)**2 for a in x))


def ema(x,n):
    v=x[0]
    for a in x[1:]:
        v+=(a-v)*2/(n+1)
    return v


def changes(x):
    return [b/a-1 for a,b in pairwise(x)]


def gate(k,x,n,held):
    w=x[-n:]
    p=x[-1]
    if k==1:
        return avg(x[-(n//4):])>avg(w)
    if k==2:
        return ema(x,n//4)>ema(x,n)
    if k==3:
        def macd(y):
            return ema(y,n//2)-ema(y,n)
        series=[macd(x[:len(x)-i]) for i in reversed(range(n//3))]
        return series[-1]>ema(series,n//4)
    if k==4:
        return p> (min(x[-1-n//2:-1]) if held else max(x[-1-n:-1]))
    if k==7:
        return p>x[-1-n]
    if k==9:
        delta=[b-a for a,b in pairwise(x[-1-n:])]
        total=sum(map(abs,delta))
        rsi=100*sum(max(d,0) for d in delta)/total if total else 50
        return rsi<(70 if held else 30)
    if k in (10,11):
        z=(p-avg(w))/(sd(w) or 1)
        if k==10:
            return z<(0 if held else -2)
        return max(0,min(1,-z/2))
    if k==12:
        return p<x[-1-n//4]
    if k==25:
        if held:
            return p>avg(w)
        pre=x[-n-1:-1]
        return sd(pre)<sd(x[-2*n-1:-n-1]) and p>avg(pre)+2*sd(pre)
    if k==27:
        if held:
            return p>avg(w)
        return max(w[:-1])-min(w[:-1])<.6*(max(x[-2*n:-n])-min(x[-2*n:-n])) and p>max(w[:-1])
    if k==28:
        return sd(changes(w))<sd(changes(x[-2*n:]))
    raise ValueError('unknown rule')


def covariance(xs):
    centered=[]
    for x in xs:
        r=changes(x)
        m=avg(r)
        centered.append([v-m for v in r])
    return [[avg(a*b for a,b in zip(u,v)) for v in centered] for u in centered]


def dot(x,y):
    return sum(a*b for a,b in zip(x,y))


def variance(c,w):
    return dot(w,[dot(row,w) for row in c])


def parity(c):
    # Coordinate minimization of x'C x / 2 - sum(log x).
    x=[1.]*3
    for _ in range(60):
        for i,row in enumerate(c):
            a=row[i]+1e-12
            b=dot(row,x)-row[i]*x[i]
            x[i]=2/(sqrt(b*b+4*a)+b)
    return tuple(v/sum(x) for v in x)


GRID=[(a/10,b/10,(10-a-b)/10) for a in range(11) for b in range(11-a)]


def target(k,xs,n,prev):
    if k in SINGLE:
        return tuple(float(gate(k,x,n,w>0))/3 for x,w in zip(xs,prev))
    if k in (17,18,19):
        scores=[x[-1]/x[-n-1]-1 for x in xs]
        top=scores.index(max(scores))
        if k==18:
            ranks=sorted(range(3),key=scores.__getitem__,reverse=True)
            return tuple((2-ranks.index(i))/3 for i in range(3))
        return tuple(float(i==top and (k==17 or scores[i]>0)) for i in range(3))
    if k==40:
        return EW if max(abs(w-1/3) for w in prev)>n/1000 else None
    c=covariance([x[-n-1:] for x in xs])
    if k==35:
        return parity(c)
    if k==36:
        return tuple(w*min(1,.08/max(1e-10,sqrt(252*variance(c,EW)))) for w in EW)
    if k==39:
        return min(GRID,key=lambda w:variance(c,w))
    raise ValueError('Unknown strategy')

