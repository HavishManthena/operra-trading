import type { Bar } from "./data.ts";
export const kinds = [
  "Market",
  "Limit",
  "Stop",
  "Stop-limit",
  "Take-profit",
  "Trailing",
];
export type Order = {
  id: number;
  buy: boolean;
  qty: number;
  kind: string;
  limit: number;
  stop: number;
  armed?: boolean;
  peak: number;
  status: string;
};
export function account(name: string, i: number) {
  return {
    name,
    i,
    cash: 10000000,
    cost: 0,
    units: 0,
    realized: 0,
    fee: 0,
    bps: 0,
    orders: [] as Order[],
    log: [] as string[],
    history: [10000000],
    bot: false,
    max: 1,
    loss: 10000,
  };
}
export type Book = ReturnType<typeof account>;
export const equity = (a: Book, b: Bar) =>
  a.cash + Math.round(a.units * b.close * 100);
export function place(
  a: Book,
  b: Bar,
  buy: boolean,
  qty: number,
  kind: string,
  limit: number,
  stop: number,
) {
  if (
    !Number.isSafeInteger(qty) ||
    qty <= 0 ||
    qty > 100000 ||
    !kinds.includes(kind) ||
    ![limit, stop].every((v) => Number.isFinite(v) && v >= 0.01 && v <= 1e8) ||
    (buy && ["Trailing", "Take-profit"].includes(kind)) ||
    (kind === "Trailing" && stop >= 100)
  )
    throw Error(
      "Check quantity and prices. Trailing and take-profit are sell only.",
    );
  if (
    !buy &&
    qty +
      a.orders
        .filter((o) => !o.buy && o.status === "Open")
        .reduce((s, o) => s + o.qty, 0) >
      a.units
  )
    throw Error("Insufficient unreserved units");
  a.orders.push({
    id: a.orders.length + 1,
    buy,
    qty,
    kind,
    limit,
    stop,
    peak: b.close,
    status: "Open",
  });
}
export function advance(a: Book, bars: Bar[]) {
  let prev = bars[a.i],
    b = bars[a.i + 1];
  if (!b) throw Error("End of history");
  let before = equity(a, prev);
  a.i++;
  let used = 0;
  for (let o of a.orders) {
    if (o.status !== "Open") continue;
    let { kind, buy, qty, limit, stop } = o;
    let sign = buy ? 1 : -1;
    o.peak = Math.max(o.peak, prev.close);
    if (kind === "Trailing") stop = o.peak * (1 - stop / 100);
    if (["Stop", "Stop-limit", "Trailing"].includes(kind)) {
      o.armed ||= sign * (prev.close - stop) >= 0;
      if (!o.armed) continue;
    }
    let price = (buy ? Math.ceil : Math.floor)(
      Number(((b.open * (10000 + sign * a.bps)) / 100).toFixed(6)),
    );
    if (
      ["Limit", "Stop-limit", "Take-profit"].includes(kind) &&
      sign * (price - Math.round(limit * 100)) > 0
    )
      continue;
    let value = price * qty,
      net = value + sign * a.fee;
    if (
      !Number.isSafeInteger(value) ||
      price <= 0 ||
      (prev.volume !== undefined && qty + used > prev.volume) ||
      (buy
        ? net > a.cash ||
          a.units + qty > 100000 ||
          (a.bot && a.units + qty > a.max)
        : qty > a.units || net < 0)
    ) {
      o.status = "Rejected";
      continue;
    }
    used += qty;
    if (buy) a.cost += net;
    else {
      let basis = Math.round(a.cost * (qty / a.units));
      a.cost -= basis;
      a.realized += net - basis;
    }
    a.cash -= sign * net;
    a.units += sign * qty;
    o.status = "Filled";
    a.log.push(
      [
        b.time,
        o.id,
        buy ? "Buy" : "Sell",
        qty,
        price / 100,
        a.fee / 100,
        a.cash / 100,
        a.realized / 100,
      ].join(","),
    );
  }
  let mark = equity(a, b);
  a.history.push(mark);
  if (a.bot && before - mark >= a.loss) {
    a.bot = false;
    a.log.push(b.time + ",Daily loss stop");
  }
}
