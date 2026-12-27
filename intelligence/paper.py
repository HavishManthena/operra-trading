"""Isolated manual replay. Caller must own a transaction."""
import re,json
from store import encode,record
from lab import panel
from pipeline import IDS

LIMITS=dict(position_pct=20,total_pct=50,loss_pct=2,drawdown_pct=8,order_units=5000,fee_bps=5)


def snapshot(b):
    dates,px=panel()
    marks=[round(p[b['i']]*10000)*q for q,p in zip(b['units'],px)]
    nav=b['cash']+sum(marks)
    return dict(date=dates[b['i']],equity=nav,marks=marks,exposure=sum(marks)/nav,
                drawdown=nav/b['peak']-1,limits=LIMITS,book=b)


def risk(nav,marks,old,peak):
    if nav*100<=old*98 or nav*100<=peak*92:
        return 'loss halt'
    if 100*sum(marks)>50*nav or max(marks)*100>20*nav:
        return 'exposure breach'
    return ''


def paper(db,action,name,**args):
    if not re.fullmatch('[a-zA-Z0-9_-]{1,40}',name):
        raise ValueError('Invalid account')
    row=db.execute('SELECT body FROM books WHERE name=?',(name,)).fetchone()
    if action=='create':
        if row or args:
            raise ValueError('Account exists or invalid fields')
        b=dict(i=3000,cash=1000000000,peak=1000000000,units=[0]*3,orders={},halt='')
    else:
        if not row:
            raise ValueError('Missing account')
        b=json.loads(row[0])
    orders=b['orders']
    if action in ('order','cancel'):
        oid=args.pop('id')
        if not re.fullmatch('[a-zA-Z0-9_-]{1,40}',oid):
            raise ValueError('Invalid ID')
    if action=='order':
        symbol=args.pop('symbol')
        qty=args.pop('qty')
        if (symbol not in IDS or type(qty)!=int or not 0<abs(qty)<=5000
            or oid in orders or b['halt'] or any(o['status']=='pending' for o in orders.values())):
            raise ValueError('Invalid order, duplicate, halted or already pending')
        if b['units'][IDS.index(symbol)]+qty<0:
            raise ValueError('No shorting')
        orders[oid]=dict(symbol=symbol,qty=qty,status='pending')
    elif action=='cancel':
        if orders[oid]['status']!='pending':
            raise ValueError('Cannot cancel')
        orders[oid]['status']='cancelled'
    elif action=='stop':
        b['halt']='manual'
        for o in orders.values():
            if o['status']=='pending':
                o['status']='cancelled'
    elif action=='advance':
        old=snapshot(b)['equity']
        dates,px=panel()
        if b['i']+1>=len(dates) or b['halt']:
            raise ValueError('End or halted')
        b['i']+=1
        marked=snapshot(b)
        b['halt']=risk(marked['equity'],marked['marks'],old,b['peak'])
        for o in orders.values():
            if o['status']!='pending':
                continue
            j=IDS.index(o['symbol'])
            price=round(px[j][b['i']]*10000)
            qty=o['qty']
            value=qty*price
            fee=(abs(value)*5+9999)//10000
            nav=marked['equity']-fee
            marks=marked['marks'][:]
            marks[j]+=value
            reason=b['halt'] or risk(nav,marks,old,b['peak'])
            if reason or b['cash']<value+fee:
                o.update(status='rejected',reason=reason or 'cash')
            else:
                b['cash']-=value+fee
                b['units'][j]+=qty
                o.update(status='filled',price=price,fee=fee,date=dates[b['i']])
        b['peak']=max(b['peak'],snapshot(b)['equity'])
    elif action not in ('create','risk'):
        raise ValueError('Unknown paper operation')
    if args:
        raise ValueError('Unexpected fields')
    if action!='risk':
        db.execute('INSERT OR REPLACE INTO books VALUES(?,?)',(name,encode(b)))
        record(db,'paper',dict(name=name,action=action,book=b))
    return snapshot(b)

