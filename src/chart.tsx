import { useEffect, useRef, useState } from "react";
import {
  createChart,
  CandlestickSeries,
  BarSeries,
  LineSeries,
  AreaSeries,
  HistogramSeries,
  ColorType,
} from "lightweight-charts";
import type { Feed, Bar } from "./data";
import { studies } from "./research";
export function Chart({ bars, peers }: { bars: Bar[]; peers?: Feed[] }) {
  let [peer, compare] = useState(-1),
    readout = useRef<HTMLParagraphElement>(null);
  let ref = useRef<HTMLDivElement>(null),
    [style, set] = useState("Candles"),
    [study, choose] = useState("EMA"),
    [range, zoom] = useState(90),
    [tool, draw] = useState("Inspect");
  useEffect(() => {
    let chart = createChart(ref.current!, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "#121315" },
        textColor: "#999993",
      },
      grid: { vertLines: { visible: false }, horzLines: { color: "#232427" } },
      timeScale: { borderVisible: false },
      rightPriceScale: { borderVisible: false },
    });
    let gold = "#e2ba76",
      up = "#55c1a3",
      down = "#e27869";
    let data = bars.map((b) => ({ ...b, value: b.close }));
    if (style === "Candles")
      chart
        .addSeries(CandlestickSeries, {
          upColor: up,
          downColor: down,
          wickUpColor: up,
          wickDownColor: down,
          borderVisible: false,
        })
        .setData(data);
    else if (style === "OHLC")
      chart
        .addSeries(BarSeries, { upColor: up, downColor: down })
        .setData(data);
    else if (style === "Area")
      chart
        .addSeries(AreaSeries, {
          lineColor: gold,
          topColor: "#dfb97055",
          bottomColor: "#dfb97000",
        })
        .setData(data);
    else chart.addSeries(LineSeries, { color: gold }).setData(data);
    let second = peers?.[peer];
    if (second) {
      let map = new Map(second.bars.map((x) => [x.time, x.close]));
      let shared = bars.filter((x) => map.has(x.time));
      if (shared.length) {
        let ratio = shared[0].close / map.get(shared[0].time)!;
        chart
          .addSeries(LineSeries, {
            color: "#a6acff",
            lineWidth: 2,
            priceLineVisible: false,
            lastValueVisible: false,
          })
          .setData(
            shared.map((x) => ({
              time: x.time,
              value: map.get(x.time)! * ratio,
            })),
          );
      }
    }
    let lookup = new Map(bars.map((x) => [x.time, x]));
    chart.subscribeCrosshairMove((p) => {
      let bar = lookup.get(String(p.time));
      if (readout.current)
        readout.current.textContent = bar
          ? [
              bar.time,
              "O " + bar.open,
              "H " + bar.high,
              "L " + bar.low,
              "C " + bar.close,
            ].join("  ·  ")
          : "Move across the chart to inspect a session";
    });
    let vol = chart.addSeries(HistogramSeries, {
      priceScaleId: "vol",
      priceFormat: { type: "volume" },
      lastValueVisible: false,
      priceLineVisible: false,
    });
    vol.priceScale().applyOptions({ scaleMargins: { top: 0.85, bottom: 0 } });
    vol.setData(
      bars.flatMap((b) =>
        b.volume === undefined
          ? []
          : [
              {
                time: b.time,
                value: b.volume,
                color: b.close >= b.open ? up + "55" : down + "55",
              },
            ],
      ),
    );
    let st = studies(bars, 14);
    for (let key of study === "Bands"
      ? ["Upper", "Lower", "SMA"]
      : study === "None"
        ? []
        : [study]) {
      let pane = ["ATR", "RSI", "MACD"].includes(key) ? 1 : 0;
      let line = chart.addSeries(
        LineSeries,
        { color: gold, lineWidth: 1, priceLineVisible: false },
        pane,
      );
      line.setData(
        st.flatMap((s, i) => {
          let value = s[key as keyof typeof s];
          return i >= 13 && Number.isFinite(value)
            ? [{ time: bars[i].time, value }]
            : [];
        }),
      );
    }
    chart
      .timeScale()
      .setVisibleLogicalRange({
        from: Math.max(0, bars.length - range),
        to: bars.length + 1,
      });
    let first: Bar | undefined;
    chart.subscribeClick((p) => {
      let b = bars.find((v) => v.time === p.time);
      if (!b || tool === "Inspect") return;
      if (!first) {
        first = b;
        return;
      }
      if (first === b) return;
      for (let ratio of tool === "Trend"
        ? [0]
        : [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1]) {
        let value = first.close + (b.close - first.close) * ratio;
        chart
          .addSeries(LineSeries, {
            color: "#a6acff",
            lineWidth: 1,
            priceLineVisible: false,
            lastValueVisible: false,
          })
          .setData(
            [
              { time: first.time, value },
              { time: b.time, value: tool === "Trend" ? b.close : value },
            ].sort((a, b) => a.time.localeCompare(b.time)),
          );
      }
      first = undefined;
    });
    return () => chart.remove();
  }, [bars, style, study, range, tool, peer, peers]);
  return (
    <>
      <div className="row">
        {[30, 90, 365, 5000].map((n) => (
          <button
            key={n}
            className={range === n ? "active" : ""}
            onClick={() => zoom(n)}
          >
            {n === 5000 ? "All" : n + " bars"}
          </button>
        ))}
        <select
          aria-label="Chart"
          value={style}
          onChange={(e) => set(e.target.value)}
        >
          {["Candles", "OHLC", "Line", "Area"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select
          aria-label="Study"
          value={study}
          onChange={(e) => choose(e.target.value)}
        >
          {["None", "EMA", "SMA", "Bands", "RSI", "ATR", "MACD", "VWAP"].map(
            (x) => (
              <option key={x}>{x}</option>
            ),
          )}
        </select>
        <select
          aria-label="Drawing"
          value={tool}
          onChange={(e) => draw(e.target.value)}
        >
          {["Inspect", "Trend", "Fibonacci"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        {peers && peers.length > 1 && (
          <select
            aria-label="Compare"
            value={peer}
            onChange={(e) => compare(+e.target.value)}
          >
            <option value="-1">Compare</option>
            {peers.map((v, i) => (
              <option key={i} value={i}>
                {v.symbol} · {i + 1}
              </option>
            ))}
          </select>
        )}
      </div>
      {peers?.[peer] && (
        <p>
          Violet · {peers[peer].symbol} rebased to first shared close, shared
          dates only.
        </p>
      )}
      <p ref={readout}>Move across the chart to inspect a session</p>
      {tool !== "Inspect" && (
        <p>Click two dates to join closes. Changing views clears drawings.</p>
      )}
      <div ref={ref} className="plot" />
    </>
  );
}
