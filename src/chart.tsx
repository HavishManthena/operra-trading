import {useEffect,useRef,useState} from 'react'
import {createChart,CandlestickSeries,BarSeries,LineSeries,AreaSeries,HistogramSeries,ColorType} from 'lightweight-charts'
import type {Bar} from './data'
import {studies} from './research'
export function Chart({bars}:{bars:Bar[]}){
let ref=useRef<HTMLDivElement>(null),[style,set]=useState('Candles'),[study,choose]=useState('EMA'),[range,zoom]=useState(90),[tool,draw]=useState('Inspect')
useEffect(()=>{
let chart=createChart(ref.current!,{autoSize:true,layout:{background:{type:ColorType.Solid,color:'#121315'},textColor:'#999993'},grid:{vertLines:{visible:false},horzLines:{color:'#232427'}},timeScale:{borderVisible:false},rightPriceScale:{borderVisible:false}})
let gold='#e2ba76',up='#55c1a3',down='#e27869'
let data=bars.map(b=>({...b,value:b.close}))
if(style==='Candles')chart.addSeries(CandlestickSeries,{upColor:up,downColor:down,wickUpColor:up,wickDownColor:down,borderVisible:false}).setData(data)
else if(style==='OHLC')chart.addSeries(BarSeries,{upColor:up,downColor:down}).setData(data)
else if(style==='Area')chart.addSeries(AreaSeries,{lineColor:gold,topColor:'#dfb97055',bottomColor:'#dfb97000'}).setData(data)
else chart.addSeries(LineSeries,{color:gold}).setData(data)
let vol=chart.addSeries(HistogramSeries,{priceScaleId:'vol',priceFormat:{type:'volume'},lastValueVisible:false,priceLineVisible:false})
vol.priceScale().applyOptions({scaleMargins:{top:.85,bottom:0}})
vol.setData(bars.flatMap(b=>b.volume===undefined?[]:[{time:b.time,value:b.volume,color:b.close>=b.open?up+'55':down+'55'}]))
let st=studies(bars,14)
for(let key of study==='Bands'?['Upper','Lower','SMA']:study==='None'?[]:[study]){
let pane=['ATR','RSI','MACD'].includes(key)?1:0
let line=chart.addSeries(LineSeries,{color:gold,lineWidth:1,priceLineVisible:false},pane)
line.setData(st.flatMap((s,i)=>{let value=s[key as keyof typeof s];return i>=13&&Number.isFinite(value)?[{time:bars[i].time,value}]:[]}))}
chart.timeScale().setVisibleLogicalRange({from:Math.max(0,bars.length-range),to:bars.length+1})
let first:Bar|undefined
chart.subscribeClick(p=>{
let b=bars.find(v=>v.time===p.time)
if(!b||tool==='Inspect')return
if(!first){first=b;return}
if(first===b)return
for(let ratio of tool==='Trend'?[0]:[0,.236,.382,.5,.618,.786,1]){
let value=first.close+(b.close-first.close)*ratio
chart.addSeries(LineSeries,{color:'#a6acff',lineWidth:1,priceLineVisible:false,lastValueVisible:false}).setData([{time:first.time,value},{time:b.time,value:tool==='Trend'?b.close:value}].sort((a,b)=>a.time.localeCompare(b.time)))}
first=undefined})
return ()=>chart.remove()
},[bars,style,study,range,tool])
return <><div className="row">{[30,90,365,5000].map(n=><button key={n} className={range===n?'active':''} onClick={()=>zoom(n)}>{n===5000?'All':n+' bars'}</button>)}
<select aria-label="Chart" value={style} onChange={e=>set(e.target.value)}>{['Candles','OHLC','Line','Area'].map(x=><option key={x}>{x}</option>)}</select>
<select aria-label="Study" value={study} onChange={e=>choose(e.target.value)}>{['None','EMA','SMA','Bands','RSI','ATR','MACD','VWAP'].map(x=><option key={x}>{x}</option>)}</select>
<select aria-label="Drawing" value={tool} onChange={e=>draw(e.target.value)}>{['Inspect','Trend','Fibonacci'].map(x=><option key={x}>{x}</option>)}</select></div>
{tool!=='Inspect'&&<p>Click two dates to join closes. Changing views clears drawings.</p>}
<div ref={ref} className="plot"/></>}
