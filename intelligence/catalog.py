from batch import write,H
from lab import ACTIVE,CFG
from pipeline import ROOT
import json

# Fields: candidate | literature context | mechanism | test definition or missing input | failure
spec="""SMA crossover|TECH|Persistent trends lift short averages|Mean n/4 > mean n|sideways whipsaw
EMA crossover|TECH|Recent trends deserve greater weight|EMA n/4 > EMA n|noise amplification
MACD trend|TS|Trend acceleration sustains moves|EMA n/2 minus EMA n above its EMA n/4 over last floor(n/3) readings|late reversals
Donchian breakout|TECH|Range escapes can persist|Above prior n maximum, exit at or below prior n/2 minimum|false breaks
Supertrend ATR|TECH|Range-scaled exits adapt to shocks|Daily OHLC with gaps, 100 bars|gap risk
Parabolic SAR|TECH|Accelerating stop follows directional moves|Daily highs and lows, 100 bars|chop
Time series momentum|TS|Positive trailing return persists|Price above n observations ago|crash reversals
ADX trend|TECH|Directional strength filters noise|Daily high low close, 100 bars|lag
RSI reversal|PPP|Oversold bounces in ranges|Simple RSI n below 30, exit at 70 or higher|persistent decline
Bollinger reversion|PPP|Large deviations normalize|Rolling n population z below -2, exit at zero or above|trend breaks
Z-score sizing|PPP|Deeper dislocations support larger reversal positions|Set sleeve fraction to clamp(-z/2,0,1) each review|unstable mean
Short return reversal|FX|Short liquidity shocks fade|Price below n/4 observations ago|persistent trends
VWAP deviation|FX|Temporary order flow pressure fades|Intraday trades with volume, 60 sessions|informed flow
Cointegration pairs|PAIR|Stationary spreads may converge|Synchronized histories 3 years, hedge and short borrow model|structural breaks
Statistical arbitrage|PAIR|Relative residuals can normalize|Broad survivorship-free panel 3 years plus borrow|crowding
Overnight gap reversal|FX|Overnight imbalance unwinds|Official opens and prior closes 2 years|news gaps
Cross-sectional momentum|CS|Relative winners persist|Allocate entirely to largest n return|winner concentration
Relative strength ranking|CS|Rank diversification reduces single-winner dependence|Allocate 2/3,1/3,0 descending n return|correlated losses
Dual momentum|CS TS|Avoid weak absolute trends|Top n winner only when positive|cash drag
Sector rotation|CS|Industry trends persist|Point-in-time sector total returns 5 years|classification drift
Earnings surprise momentum|NEWS|Consensus errors diffuse slowly|Timestamped estimates and releases 5 years|revised consensus
Post earnings drift|NEWS|Delayed response to announcements|As-released earnings and adjusted equity prices 5 years|event overlap
Opening range breakout|TECH|Early order flow predicts direction|Minute bars and exchange calendars 2 years|auction noise
ATR volatility breakout|TECH|Range expansion confirms direction|Daily OHLC 2 years|gap fills
Bollinger squeeze|TECH|Break after declining dispersion|Prior n price SD below preceding n SD and price above prior mean plus two SD, exit at or below current n mean|false expansion
Volume breakout|TECH|Participation confirms trend|Adjusted daily OHLCV 2 years|volume anomalies
Volatility contraction|TECH|Narrow range precedes escape|Previous n-1 range below 60% of preceding n range and above previous n-1 high, exit at or below n mean|brief spikes
Volatility regime switch|VOL|Quiet periods permit exposure|SD of returns inside n prices below that inside 2n prices|missed rebounds
Value investing|GP|Cheap assets may compensate distress|Historical fundamentals and total returns 10 years|value traps
Quality investing|Q|Durable businesses command premia|As-filed balance sheets and earnings 10 years|valuation risk
Low volatility factor|LOW|Defensive stocks may be underowned|Historical equity constituents and total returns 10 years|sector bias
Multifactor|Q GP|Different premia diversify|Point-in-time equity panel and fundamentals 10 years|factor overlap
Profitability|GP|Profitable assets may be underpriced|Gross profits and lagged assets 10 years|restatements
Growth and valuation|GP Q|Growth at disciplined prices|As-filed sales and valuation histories 10 years|terminal assumptions
Risk parity|PAR|Balance contributions to variance|Positive equal-risk weights from n returns via 60 coordinate sweeps|correlation shocks
Volatility targeting|VOL|Reduce risk in turbulence|Scale equal weights by min(1,8% / annualized n-return basket SD)|lagged shock
Defensive rotation|MV|Safe assets may cushion declines|Investable defensive and risky total return series 10 years|joint drawdowns
Macro regime|MACRO|Inflation and growth alter exposures|Vintage releases and multi-asset total returns 15 years|data revisions
Minimum variance|MV|Low covariance may reduce total risk|Minimize n-return variance on long-only 10 percentage point simplex grid|covariance error
Threshold rebalancing|MV|Bands reduce unnecessary turnover|Reset equal if any lagged weight deviates by more than n/1000, otherwise drift|delayed rebalance""".splitlines()


def publish():
    data=json.loads((ROOT/'data/manifest.json').read_text())
    for (symbol,m),ccy in zip(data.items(),['EUR','GBP','AUD']):
        m.update(asset=ccy,provider='Federal Reserve Board H.10 via FRED',
            unit='USD per foreign currency, daily New York noon reference',path='data/'+symbol+'.csv',
            license='Public Domain: Citation Requested per FRED series tags. Cite Board and linked series. Review current terms before redistribution.',
            checks='ordered unique ISO dates, finite positive, gap <=7 days, 240+ per year, identical panel calendar, normalized LF SHA256',
            adjustment='No filling, no carry or yield. Corporate actions inapplicable to spot FX.',
            update='Use a separate clone and run python pipeline.py with empty raw cache. Review hash changes as a new version.')
    write('DATA_CATALOG.json',data)
    result=json.loads((H/'EXPERIMENT_RESULTS.json').read_text())
    registry=[]
    for k,line in enumerate(spec,1):
        name,refs,idea,definition,failure=line.split('|')
        active=k in ACTIVE
        folds=[f for f in result['folds'] if f['strategy']==k]
        assert active==bool(folds)
        registry.append(dict(id=k,version=1,name=name,context_sources=refs.split(),hypothesis=idea,
            status='OUT_OF_SAMPLE_TESTED' if active else 'DATA_BLOCKED',
            failure=failure,requires='3 aligned daily H.10 USD rates, 3n+10 warmup and 2 evaluation rows' if active else definition,
            entry_exit=definition if active else None,
            sizing=('one third sleeve per currency, unallocated in cash' if k in (1,2,3,4,7,9,10,11,12,25,27,28) else definition) if active else None,
            risk='long only, gross <=100%, no leverage. Offline research only.' if active else 'blocked',
            windows=CFG['windows'] if active else [],cost_bps=[5,15] if active else [],
            tests='test_lab.Rules.test_each and test_delayed_information' if active else None,
            experiment_index='EXPERIMENT_RESULTS.json folds by strategy and start, including uncertainty and all run IDs' if active else None,
            evaluations=[f['evaluation'] for f in folds],
            holdout_net=result['experiments'][folds[-1]['evaluation']]['metrics']['net'] if active else None))
    assert len(registry)==40
    write('STRATEGY_REGISTRY.json',registry)


if __name__=='__main__':
    publish()

