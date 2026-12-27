import math, statistics as st
from pipeline import load, ROOT, digest

RULES = {'trend': lambda w: w[-1]>st.fmean(w)}
PERIODS={'train':('2000','2015'),'test':('2015','2025'),
         'early':('2015','2020'),'late':('2020','2025')}


def simulate(rows, rule, n, fee, start, end, delay=10):
    # Feed one observation at a time. Signals see immutable trailing windows.
    queue=[]
    prices=[]
    cash=1.
    units=0.
    last=peak=1.
    trough=0.
    returns=[]
    fills=days=0
    first=None
    for day,price in rows:
        if day>=end:
            break
        prices.append(price)
        target=queue.pop(0) if len(queue)==delay else False
        queue.append(bool(rule(tuple(prices[-n:]))) if len(prices)>=n else False)
        if day<start:
            continue
        first=first or price
        if target!=bool(units):
            fills+=1
            if target:
                units,cash=cash/(price*(1+fee)),0.
            else:
                cash,units=units*price*(1-fee),0.
        days+=int(target)
        value=cash+units*price
        returns.append(value/last-1)
        peak=max(peak,value)
        trough=min(trough,value/peak-1)
        last=value
        final=price
    if len(returns)<2:
        raise ValueError('Insufficient observations')
    vol=st.stdev(returns)
    return dict(net=last-1, hold=final/first-1, drawdown=trough, fills=fills,
                exposure=days/len(returns), sessions=len(returns),
                sharpe=st.fmean(returns)*math.sqrt(252)/vol if vol else None)


def run(symbol, strategy, window=20, bps=5, period='test'):
    if type(window)!=int or not 2<=window<=252 or type(bps)!=int or not 0<=bps<=100:
        raise ValueError('Invalid cost or lookback')
    rows,sha=load(symbol)
    config=dict(symbol=symbol,strategy=strategy,window=window,bps=bps,period=period,
                delay=10,version=1,dataset=sha,engine=digest(ROOT/'engine.py'),pipeline=digest(ROOT/'pipeline.py'))
    return dict(config=config,metrics=simulate(rows,RULES[strategy],window,bps/10000,*PERIODS[period]))

