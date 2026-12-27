export type Bar = {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};
export type Feed = {
  symbol: string;
  source: string;
  bars: Bar[];
  stamp: string;
};
export function clean(rows: unknown[][]): Bar[] {
  let seen = new Set();
  if (rows.length < 30 || rows.length > 5000)
    throw Error("Use 30–5000 daily bars");
  return rows
    .map(([d, ...r]) => {
      let time = String(d),
        [open, high, low, close, volume] = r.map((x) =>
          x == null || !String(x).trim() ? NaN : Number(x),
        );
      if (
        !/^\d{4}-\d\d-\d\d$/.test(time) ||
        new Date(time).toISOString().slice(0, 10) !== time ||
        seen.has(time) ||
        ![open, high, low, close].every(
          (x) => Number.isFinite(x) && x >= 0.01 && x <= 1e8,
        ) ||
        low > Math.min(open, close) ||
        high < Math.max(open, close) ||
        r.length > 5 ||
        r.length < 4 ||
        (r.length === 5 && !(Number.isFinite(volume) && volume >= 0))
      )
        throw Error("Invalid or duplicate OHLCV row " + time);
      seen.add(time);
      return {
        time,
        open,
        high,
        low,
        close,
        volume: r.length === 5 ? volume : undefined,
      };
    })
    .sort((a, b) => a.time.localeCompare(b.time));
}
export function csv(s: string) {
  let [header, ...rows] = s.trim().split(/\r?\n/);
  if (!/^date,open,high,low,close(,volume)?$/i.test(header))
    throw Error("Expected Date,Open,High,Low,Close[,Volume]");
  return clean(
    rows.map((x) => {
      let cols = x.split(",");
      if (cols.length !== header.split(",").length)
        throw Error("Column mismatch");
      return cols;
    }),
  );
}
let next = 0;
export async function request(url: string) {
  if (Date.now() < next) throw Error("Please wait before retrying");
  next = Date.now() + 2500;
  let res = await fetch(url, {
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });
  if (res.status === 429) next = Date.now() + 60000;
  if (!res.ok) throw Error("Provider HTTP " + res.status);
  return res.json();
}
export const alpha = (fn: string, s: string, key: string) =>
  request(
    "https://www.alphavantage.co/query?" +
      new URLSearchParams({ function: fn, symbol: s, apikey: key || "demo" }),
  );
const providers = {
  Coinbase: async (s: string) => {
    let rows = await request(
      "https://api.exchange.coinbase.com/products/" +
        s +
        "/candles?granularity=86400",
    );
    return clean(
      rows
        .filter(([t]: number[]) => (t + 86400) * 1000 <= Date.now())
        .map(([t, l, h, o, c, v]: number[]) => [
          new Date(t * 1000).toISOString().slice(0, 10),
          o,
          h,
          l,
          c,
          v,
        ]),
    );
  },
  "Alpha Vantage": async (s: string, k: string) => {
    let j = await alpha("TIME_SERIES_DAILY", s, k);
    if (!j["Time Series (Daily)"])
      throw Error("No daily bars. Check symbol, key or quota.");
    return clean(
      Object.entries(j["Time Series (Daily)"]).map(([d, b]: [string, any]) => [
        d,
        b["1. open"],
        b["2. high"],
        b["3. low"],
        b["4. close"],
        b["5. volume"],
      ]),
    );
  },
};
export async function load(symbol: string, key: string): Promise<Feed> {
  let source = symbol.endsWith("-USD") ? "Coinbase" : "Alpha Vantage";
  let bars = await providers[source as keyof typeof providers](symbol, key);
  return { symbol, source, bars, stamp: new Date().toISOString() };
}
