import { test } from "node:test";
import assert from "node:assert/strict";
import { account, place, advance, equity } from "../src/execution.ts";
import { clean } from "../src/data.ts";
import { signal } from "../src/research.ts";
const bars = clean(
  Array.from({ length: 31 }, (_, i) => [
    "2020-01-" + String(i + 1).padStart(2, "0"),
    10 + i,
    11 + i,
    9 + i,
    10 + i,
    20000,
  ]),
);
test("partial sells, fees, residual basis and no repeated fills", () => {
  let a = account("a", 0);
  a.fee = 1;
  place(a, bars[0], true, 3, "Market", 1, 1);
  advance(a, bars);
  assert.equal(a.cost, 3301);
  place(a, bars[1], false, 1, "Market", 1, 1);
  advance(a, bars);
  assert.equal(a.realized, 99);
  assert.equal(a.units, 2);
  place(a, bars[2], false, 2, "Market", 1, 1);
  assert.throws(() => place(a, bars[2], false, 1, "Market", 1, 1));
  advance(a, bars);
  assert.equal(a.cost, 0);
  assert.equal(a.realized, 497);
  assert.equal(equity(a, bars[3]), 10000497);
});
test("cash, cancellation and slippage protection", () => {
  let a = account("a", 0);
  a.bps = 10;
  for (let q of [0, -1, NaN, 1.1])
    assert.throws(() => place(a, bars[0], true, q, "Market", 1, 1));
  place(a, bars[0], true, 10000, "Market", 1, 1);
  place(a, bars[0], true, 1, "Limit", 11, 1);
  place(a, bars[0], true, 1, "Market", 1, 1);
  a.orders[2].status = "Cancelled";
  advance(a, bars);
  assert.deepEqual(
    a.orders.map((x) => x.status),
    ["Rejected", "Open", "Cancelled"],
  );
  assert.equal(a.cash, 10000000);
});
test("close trigger persists across gap", () => {
  let a = account("a", 0);
  place(a, bars[0], true, 1, "Stop-limit", 11, 11);
  advance(a, bars);
  advance(a, bars);
  assert.ok(a.orders[0].armed);
  assert.equal(a.units, 0);
});
test("causal signals and duplicate rejection", () => {
  assert.deepEqual(
    signal(bars, "Trend", 5).slice(0, 20),
    signal(bars.slice(0, 20), "Trend", 5),
  );
  assert.throws(() => clean(bars.map(() => ["2020-01-01", 1, 1, 1, 1])));
});
import { bootstrap, walk, test as simulate } from "../src/research.ts";
test("walk-forward future edits cannot alter first evaluation", () => {
  assert.deepEqual(
    walk(bars, "Momentum", 252)[0],
    walk(
      bars.map((v, i) => (i > 25 ? { ...v, close: 1 } : v)),
      "Momentum",
      252,
    )[0],
  );
  assert.ok(bootstrap([1, 1, 1]).every((x) => x === 0));
  assert.ok(
    Math.abs(
      simulate(bars, "Trend", 5, 16, 252).curve.at(-1)! - (0.999 * 40) / 26,
    ) < 1e-10,
  );
});
test("daily halt and maximum units", () => {
  let a = account("bot", 0);
  a.bot = true;
  a.loss = 50;
  a.fee = 100;
  place(a, bars[0], true, 2, "Market", 1, 1);
  place(a, bars[0], true, 1, "Market", 1, 1);
  advance(a, bars);
  assert.equal(a.units, 1);
  assert.equal(a.bot, false);
});
test("trailing stop exits after close breach, not intraday", () => {
  let a = account("trail", 0);
  place(a, bars[0], true, 1, "Market", 1, 1);
  advance(a, bars);
  place(a, bars[1], false, 1, "Trailing", 1, 5);
  let path = [...bars.slice(0, 3), bars[0], bars[1]];
  advance(a, path);
  advance(a, path);
  assert.equal(a.units, 1);
  advance(a, path);
  assert.equal(a.units, 0);
});
test("next open does not use future daily volume", () => {
  const a = account("volume", 0);
  place(a, bars[0], true, 2, "Market", 1, 1);
  advance(a, [bars[0], { ...bars[1], volume: 1 }]);
  assert.equal(a.units, 2);
});
