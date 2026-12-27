import type { Bar } from "./data.ts";
export const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
export function sd(x: number[]) {
  let m = mean(x);
  return Math.sqrt(mean(x.map((v) => (v - m) ** 2)));
}
export function draw(x: number[]) {
  let peak = x[0];
  return Math.min(...x.map((v) => v / (peak = Math.max(peak, v)) - 1));
}
export function studies(b: Bar[], n: number) {
  let c = b.map((v) => v.close),
    ema = (p: number) => {
      let m = c[0];
      return c.map((v) => (m += ((v - m) * 2) / (p + 1)));
    },
    e = ema(n),
    fast = ema(12),
    slow = ema(26);
  let pv = 0,
    vol = 0;
  return b.map(({ close, high, low, volume }, i) => {
    let w = c.slice(Math.max(0, i - n + 1), i + 1),
      m = mean(w),
      s = sd(w),
      gain = 0,
      loss = 0,
      atr = 0;
    for (let j = Math.max(1, i - n + 1); j <= i; j++) {
      let d = c[j] - c[j - 1];
      gain += Math.max(0, d);
      loss += Math.max(0, -d);
      atr += Math.max(b[j].high, c[j - 1]) - Math.min(b[j].low, c[j - 1]);
    }
    pv += ((high + low + close) / 3) * (volume ?? 0);
    vol += volume ?? 0;
    return {
      SMA: m,
      EMA: e[i],
      Upper: m + 2 * s,
      Lower: m - 2 * s,
      RSI: gain + loss ? (100 * gain) / (gain + loss) : 50,
      ATR: atr / n,
      MACD: fast[i] - slow[i],
      VWAP: pv / vol,
      Momentum: close / c[i - n] - 1,
      Breakout: Math.max(...c.slice(Math.max(0, i - n), i)),
    };
  });
}
export const strategies = ["Trend", "Momentum", "Reversion", "RSI", "Breakout"];
export function signal(b: Bar[], name: string, n: number) {
  let st = studies(b, n),
    held = false;
  return b.map(({ close }, i) => {
    let x = st[i];
    if (i < n) return false;
    return (held =
      name === "Trend"
        ? close > x.SMA
        : name === "Momentum"
          ? x.Momentum > 0
          : name === "Reversion"
            ? close < (held ? x.SMA : x.Lower)
            : name === "RSI"
              ? x.RSI < (held ? 55 : 30)
              : close > (held ? x.SMA : x.Breakout));
  });
}
export function test(
  b: Bar[],
  name: string,
  n: number,
  start: number,
  annual: number,
) {
  let flags = signal(b, name, n),
    curve = [1],
    returns: number[] = [],
    trades: number[] = [],
    entry = 0,
    days = 0,
    held = false;
  for (let i = start; i < b.length; i++) {
    let v = curve.at(-1)!;
    if (held) v *= b[i].open / b[i - 1].close;
    if (held !== flags[i - 1]) {
      v *= 0.999;
      held = !held;
      if (held) entry = b[i].open / 0.999;
      else trades.push((b[i].open * 0.999) / entry - 1);
    }
    if (held) {
      days++;
      v *= b[i].close / b[i].open;
    }
    returns.push(v / curve.at(-1)! - 1);
    curve.push(v);
  }
  let k = Math.sqrt(annual),
    wins = trades.filter((v) => v > 0);
  return {
    curve,
    trades,
    metrics: {
      Return: curve.at(-1)! - 1,
      Benchmark: b.at(-1)!.close / b[start].open - 1,
      CAGR: curve.at(-1)! ** (annual / returns.length) - 1,
      Sharpe: (mean(returns) * k) / sd(returns),
      Sortino:
        (mean(returns) * k) /
        Math.sqrt(mean(returns.map((v) => Math.min(0, v) ** 2))),
      Drawdown: draw(curve),
      Volatility: sd(returns) * k,
      Exposure: days / returns.length,
      Win: wins.length / trades.length,
      Average: mean(trades),
      Factor:
        wins.reduce((s, v) => s + v, 0) /
        trades.reduce((s, v) => s - Math.min(v, 0), 0),
    },
  };
}
export function bootstrap(curve: number[]) {
  let r = curve.slice(1).map((v, i) => v / curve[i]),
    seed = 1729;
  return Array.from({ length: 500 }, () => {
    let equity = 1;
    for (let i = 0; i < r.length; i++) {
      seed = (seed * 16807) % 2147483647;
      equity *= r[Math.floor((seed / 2147483647) * r.length)];
    }
    return equity - 1;
  }).sort((a, b) => a - b);
}
export function walk(b: Bar[], name: string, annual: number) {
  return [7, 8, 9].map((k) => {
    let start = Math.floor((b.length * k) / 10),
      end = Math.floor((b.length * (k + 1)) / 10);
    let n = [3, 5, 7, 10, 14]
      .map((p) => ({
        p,
        r: test(b.slice(0, start), name, p, 16, annual).metrics.Return,
      }))
      .sort((a, b) => b.r - a.r)[0].p;
    return {
      date: b[start].time,
      n,
      r: test(b.slice(0, end), name, n, start, annual).metrics.Return,
    };
  });
}
