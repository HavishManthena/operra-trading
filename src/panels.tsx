import { useState } from "react";
import type { Bar } from "./data";
import { walk, bootstrap, test, strategies, draw, mean, sd } from "./research";
import { equity, type Book } from "./execution";
export const money = (c: number) =>
  (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
export const pct = (v: number) =>
  Number.isFinite(v) ? (100 * v).toFixed(2) + "%" : "—";
export function Stats({ data }: { data: Record<string, string | number> }) {
  return (
    <div className="stats">
      {Object.entries(data).map(([k, v]) => (
        <div key={k}>
          {k}
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  );
}
function Curve({ x }: { x: number[] }) {
  let m = Math.min(...x),
    d = Math.max(...x) - m || 1;
  return (
    <svg
      viewBox="0 0 600 120"
      width="100%"
      role="img"
      aria-label="Equity curve"
    >
      <polyline
        fill="none"
        stroke="#ddba79"
        strokeWidth="2"
        points={x
          .map((v, i) =>
            [(600 * i) / (x.length - 1 || 1), 115 - (110 * (v - m)) / d].join(
              ",",
            ),
          )
          .join(" ")}
      />
    </svg>
  );
}
export function Lab({ b, annual }: { b: Bar[]; annual: number }) {
  let [name, set] = useState("Trend"),
    [n, period] = useState(10),
    [hold, toggle] = useState(true);
  let split = Math.floor(b.length * 0.7),
    start = hold ? split : 16;
  let run = test(b, name, n, start, annual);
  let mc = bootstrap(run.curve),
    folds = walk(b, name, annual);
  return (
    <section>
      <h2>Strategy lab</h2>
      <div className="row">
        <select value={name} onChange={(e) => set(e.target.value)}>
          {strategies.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select value={n} onChange={(e) => period(+e.target.value)}>
          {[3, 5, 7, 10, 14].map((x) => (
            <option key={x} value={x}>
              {x} bars
            </option>
          ))}
        </select>
        <button
          onClick={() =>
            period(
              [3, 5, 7, 10, 14]
                .map((p) => ({
                  p,
                  r: test(b.slice(0, split), name, p, 16, annual).metrics
                    .Return,
                }))
                .sort((a, b) => b.r - a.r)[0].p,
            )
          }
        >
          Optimize first 70%
        </button>
        <label>
          <input
            type="checkbox"
            checked={hold}
            onChange={() => toggle(!hold)}
          />{" "}
          Last 30% only
        </label>
      </div>
      <p>
        {b[start].time} — {b.at(-1)!.time} · Next open · 10 bp per side ·{" "}
        {annual} sessions/year · Buy & hold before costs
      </p>
      <Curve x={run.curve} />
      <Stats
        data={Object.fromEntries(
          Object.entries(run.metrics).map(([k, v]) => [
            k,
            !Number.isFinite(v)
              ? "—"
              : ["Sharpe", "Sortino", "Factor"].includes(k)
                ? v.toFixed(2)
                : pct(v),
          ]),
        )}
      />
      <h3>Expanding walk-forward</h3>
      <p>
        Each window starts flat. Choose the best lookback by prior return. Open
        positions marked at the end.
      </p>
      {folds.map((f) => (
        <p key={f.date}>
          {f.date} · {f.n} bars · {pct(f.r)}
        </p>
      ))}
      <h3>Monte Carlo · 500 resamples</h3>
      <p>
        Independent daily strategy returns, same horizon. Ignores serial
        dependence. Simulated outcomes only.
      </p>
      <Stats
        data={{
          "5th percentile": pct(mc[24]),
          Median: pct(mc[249]),
          "95th percentile": pct(mc[474]),
        }}
      />
      <h3>Closed trades</h3>
      {run.trades.map((v, i) => (
        <span key={i}>
          #{i + 1} {pct(v)}　
        </span>
      ))}
      {!run.trades.length && "No exits in this window."}
      <p>
        Long or cash. Unadjusted bars can contain corporate actions and gaps.
        Small samples and repeated tuning can exaggerate results.
      </p>
    </section>
  );
}
export function Portfolio({
  a,
  b,
  other,
}: {
  a: Book;
  b: Bar[];
  other: { name: string; bars: Bar[] }[];
}) {
  let [shock, set] = useState(-20),
    last = b.at(-1)!,
    v = equity(a, last),
    position = v - a.cash;
  let returns = (x: Bar[]) =>
    new Map(x.slice(1).map((bar, i) => [bar.time, bar.close / x[i].close - 1]));
  let r = returns(b),
    sorted = [...r.values()].sort((x, y) => x - y);
  return (
    <section>
      <h2>Portfolio exposure</h2>
      <progress value={position} max={v || 1} />
      <p>
        Security {pct(position / v)} · Cash {pct(a.cash / v)}
      </p>
      <Stats
        data={{
          Equity: money(v),
          Basis: money(a.cost),
          Realized: money(a.realized),
          Unrealized: money(position - a.cost),
          Drawdown: pct(draw(a.history)),
          "95% historical VaR": money(
            Math.max(0, -position * sorted[Math.floor(0.05 * sorted.length)]),
          ),
        }}
      />
      <p>
        One session, fifth percentile of observed close returns at current size.
        Cash held flat.
      </p>
      <label>
        Price shock {shock}%{" "}
        <input
          type="range"
          min="-100"
          max="100"
          value={shock}
          onChange={(e) => set(+e.target.value)}
        />
      </label>{" "}
      {money(v + (position * shock) / 100)}
      <h3>Replay equity</h3>
      {a.history.length > 1 ? (
        <Curve x={a.history} />
      ) : (
        "Advance replay to measure performance."
      )}
      <h3>Return correlation</h3>
      {!other.length && "Load another symbol to compare."}
      {other.map((x, i) => {
        let y = returns(x.bars),
          dates = [...r.keys()].filter((d) => y.has(d)),
          u = dates.map((d) => r.get(d)!),
          w = dates.map((d) => y.get(d)!),
          m = mean(u),
          l = mean(w),
          corr = mean(u.map((z, j) => (z - m) * (w[j] - l))) / sd(u) / sd(w);
        return (
          <p key={i}>
            {x.name} · {dates.length} shared dates ·{" "}
            {dates.length >= 10 && Number.isFinite(corr)
              ? corr.toFixed(3)
              : "Insufficient data"}
          </p>
        );
      })}
    </section>
  );
}
export function DCF() {
  let [f, set] = useState([0, 5, 10, 2]);
  let [cash, g, r, t] = f;
  function value(rate: number) {
    if (rate <= t || rate <= -100 || !cash) return "—";
    let q = (100 + g) / (100 + rate);
    return money(
      100 *
        cash *
        ([1, 2, 3, 4, 5].reduce((s, i) => s + q ** i, 0) +
          (q ** 5 * (100 + t)) / (rate - t)),
    );
  }
  return (
    <section>
      <h2>Five-year DCF</h2>
      <p>
        User assumptions · USD free cash flow to equity per share, constant
        growth and terminal perpetuity. Discount must exceed terminal growth.
      </p>
      {["Cash flow / share", "Growth %", "Discount %", "Terminal %"].map(
        (x, i) => (
          <label key={x}>
            {x}
            <input
              type="number"
              value={f[i]}
              onChange={(e) =>
                set(f.map((v, j) => (i === j ? +e.target.value : v)))
              }
            />
          </label>
        ),
      )}
      <Stats
        data={{
          "Discount −1 pt": value(r - 1),
          Estimate: value(r),
          "Discount +1 pt": value(r + 1),
        }}
      />
    </section>
  );
}
