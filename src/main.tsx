import { useState, useEffect, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import { load, csv, alpha, type Feed } from "./data";
import { account, place, advance, equity, kinds, type Book } from "./execution";
import { signal } from "./research";
import { Lab, Portfolio, DCF, Stats, money, pct } from "./panels";
import { Reports } from "./reports";
import { Chart } from "./chart";
import "./style.css";
type Session = Feed & { a: Book };
type State = { list: Session[]; index: number; wide: boolean; rev: number };
const key = "operra-trading-v2",
  pages = [
    "Markets",
    "Replay",
    "Portfolio",
    "Strategy lab",
    "Companies",
    "Data",
  ];
function read(): State {
  return (
    JSON.parse(localStorage.getItem(key) || "null") ?? {
      list: [],
      index: 0,
      wide: false,
      rev: 0,
    }
  );
}
function save(name: string, s: string) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([s]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function App() {
  let [state, update] = useState<State>(read),
    [page, go] = useState(0),
    [symbol, type] = useState("BTC-USD"),
    [msg, say] = useState(""),
    [busy, wait] = useState(false),
    [kind, choose] = useState("Market"),
    [overview, report] = useState<any>(),
    [palette, show] = useState(false);
  let token = useRef<HTMLInputElement>(null),
    search = useRef<HTMLInputElement>(null);
  let { list, index, wide } = state,
    s = list[index],
    a = s?.a,
    b = useMemo(() => s?.bars.slice(0, a.i + 1), [s]),
    last = b?.at(-1)!,
    end = s && a.i === s.bars.length - 1;
  function commit(fn: (d: State, a: Book) => void) {
    try {
      let d = structuredClone(state);
      if (read().rev !== d.rev)
        throw Error("Session changed in another tab. Reload first.");
      fn(d, d.list[d.index]?.a);
      d.rev++;
      localStorage.setItem(key, JSON.stringify(d));
      update(d);
      say("");
    } catch (e) {
      say(String(e));
    }
  }
  function add(f: Feed) {
    commit((d) => {
      d.index = d.list.length;
      d.list.push({
        ...f,
        a: account(
          f.symbol + " · " + (d.index + 1),
          Math.max(19, Math.floor(f.bars.length * 0.7)),
        ),
      });
    });
    go(0);
  }
  async function fetchData(id: string, file?: File, company = false) {
    if (busy) return;
    wait(true);
    say("");
    type(id);
    try {
      if (!/^[A-Z0-9.:-]{1,20}$/.test(id)) throw Error("Enter a symbol");
      let k = token.current?.value.trim() || "";
      if (company) {
        report(null);
        let j = await alpha("OVERVIEW", id, k);
        if (!j.Symbol) throw Error("No overview. Check quota or symbol.");
        report(j);
      } else if (file) {
        if (file.size > 2000000) throw Error("CSV exceeds 2 MB");
        add({
          symbol: id,
          bars: csv(await file.text()),
          source: "User CSV",
          stamp: new Date().toISOString(),
        });
      } else add(await load(id, k));
    } catch (e) {
      say(String(e) + " · Saved sessions retained.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (!list.length) void fetchData("BTC-USD");
    function shortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        show((v) => !v);
      }
      if (e.key === "Escape") show(false);
      if (e.key === "/" && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        search.current?.focus();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  let nav = pages.map((x, i) => (
    <button
      key={x}
      className={page === i ? "active" : ""}
      onClick={() => {
        go(i);
        show(false);
      }}
    >
      {x}
    </button>
  ));
  let controls = (
    <div className="row">
      {["BTC-USD", "ETH-USD", "IBM"].map((x) => (
        <button key={x} disabled={busy} onClick={() => fetchData(x)}>
          {x}
        </button>
      ))}
      <button onClick={() => go(5)}>Import CSV</button>
    </div>
  );
  let visible = page === 0 ? s?.bars : b,
    quote = visible?.at(-1)!;
  let chart = s && (
    <section>
      <div className="row">
        <h2>{s.symbol}</h2>
        <b>{money(quote.close * 100)}</b>
        <em>{pct(quote.close / visible.at(-2)!.close - 1)}</em>
      </div>
      <p>
        {s.source} · Daily USD · {quote.time} ·{" "}
        {page === 0 ? "Latest stored bar · not live" : "Historical replay"}
      </p>
      <Chart bars={visible} peers={page === 0 ? list : undefined} />
      <p>
        O {quote.open}　H {quote.high}　L {quote.low}　C {quote.close}　Vol{" "}
        {quote.volume?.toLocaleString() ?? "—"}
      </p>
    </section>
  );
  let summary = s && (
    <Stats
      data={{
        "Net equity": money(equity(a, last)),
        Cash: money(a.cash),
        Units: a.units,
        "Open P&L": money(equity(a, last) - a.cash - a.cost),
      }}
    />
  );
  function step() {
    commit((d, x) => {
      if (x.bot) {
        let buy = signal(b, "Trend", 10).at(-1)!;
        let qty = buy ? x.max - x.units : x.units;
        x.log.push(
          last.time + ",SMA10 " + (qty > 0 ? (buy ? "buy" : "sell") : "hold"),
        );
        if (qty > 0) place(x, last, buy, qty, "Market", 1, 1);
      }
      advance(x, d.list[d.index].bars);
    });
  }
  return (
    <>
      <aside>
        <h1>◈ Operra</h1>
        <nav>{nav}</nav>
        <small>TRADING　/　PAPER</small>
      </aside>
      <main>
        <header>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              fetchData(symbol);
            }}
          >
            <input
              ref={search}
              aria-label="Symbol"
              placeholder="/ Search symbol"
              value={symbol}
              onChange={(e) => type(e.target.value.trim().toUpperCase())}
            />
            <button disabled={busy}>Load</button>
            <button type="button" onClick={() => show(true)}>
              Ctrl K
            </button>
          </form>
          <select
            aria-label="Session"
            value={index}
            onChange={(e) =>
              commit((d) => {
                d.index = +e.target.value;
              })
            }
          >
            {list.map((v, i) => (
              <option key={i} value={i}>
                {v.a.name}
              </option>
            ))}
          </select>
        </header>
        {palette && <section className="palette">{nav}</section>}
        <div className="row">
          <h2>{pages[page]}</h2>
          {s && page > 0 && page < 3 && (
            <>
              <button className="gold" disabled={end} onClick={step}>
                {end ? "Replay complete" : "Next day →"}
              </button>
              <button onClick={() => add({ ...s })}>New portfolio</button>
              {a.bot && (
                <button
                  onClick={() =>
                    commit((d, x) => {
                      x.bot = false;
                    })
                  }
                >
                  Stop bot
                </button>
              )}
            </>
          )}
        </div>
        {busy && <p>Loading historical data…</p>}
        {msg && <p role="alert">{msg}</p>}
        <div hidden={page !== 5 && page !== 4 && !!s}>
          <section>
            <label>
              Alpha Vantage session key{" "}
              <input type="password" ref={token} placeholder="Demo · IBM" />
            </label>
            <p>
              Use the top field for a USD equity or ETF ticker, or a Coinbase
              pair ending in -USD. Each load starts a separate frozen replay.
              Never enter private brokerage credentials.
            </p>
            {controls}
            <label>
              Daily USD CSV for {symbol}
              <input
                type="file"
                accept=".csv"
                onChange={(e) => {
                  let f = e.target.files?.[0];
                  if (f) fetchData(symbol, f);
                  e.target.value = "";
                }}
              />
            </label>
            <p>
              Date,Open,High,Low,Close,Volume · ISO dates · 30–5000 rows ·
              Volume optional
            </p>
            {s && (
              <>
                <p>
                  Snapshot fetched/imported {s.stamp} · {s.bars.length} bars
                </p>
                <button
                  onClick={() =>
                    save(
                      s.symbol + ".csv",
                      "Date,Open,High,Low,Close" +
                        (s.bars[0].volume === undefined ? "" : ",Volume") +
                        "\n" +
                        s.bars
                          .map((v) =>
                            Object.values(v)
                              .filter((x) => x !== undefined)
                              .join(","),
                          )
                          .join("\n"),
                    )
                  }
                >
                  Export bars
                </button>
                <button
                  onClick={() =>
                    save(
                      "ledger.csv",
                      "Date,Order,Side,Qty,Price,Fee,Cash,Realized\n" +
                        a.log.join("\n"),
                    )
                  }
                >
                  Export ledger
                </button>
              </>
            )}
            {localStorage.getItem("operra-v1") && (
              <button
                onClick={() =>
                  save("legacy.json", localStorage.getItem("operra-v1")!)
                }
              >
                Export original simulation
              </button>
            )}
          </section>
        </div>
        {page === 4 && (
          <>
            <section>
              <button
                disabled={busy}
                onClick={() => fetchData(symbol, undefined, true)}
              >
                Company overview · {symbol}
              </button>
              {overview && (
                <>
                  <h3>
                    {overview.Name} · {overview.Symbol}
                  </h3>
                  <p>
                    Alpha Vantage · latest quarter {overview.LatestQuarter} ·
                    independent of replay
                  </p>
                  <Stats
                    data={Object.fromEntries(
                      [
                        "Sector",
                        "RevenueTTM",
                        "QuarterlyRevenueGrowthYOY",
                        "ProfitMargin",
                        "PERatio",
                        "EPS",
                        "PriceToBookRatio",
                      ].map((k) => [k, overview[k] ?? "—"]),
                    )}
                  />
                </>
              )}
            </section>
            <Reports
              symbol={symbol}
              getKey={() => token.current?.value.trim() || ""}
            />
            <DCF />
          </>
        )}
        {s && page === 0 && (
          <>
            <Stats
              data={{
                Open: money(quote.open * 100),
                High: money(quote.high * 100),
                Low: money(quote.low * 100),
                Volume: quote.volume?.toLocaleString() ?? "—",
              }}
            />
            <div className={wide ? "" : "grid"}>
              {chart}
              <section>
                <h3>Sessions</h3>
                {list.map((v, i) => (
                  <button
                    className={"session " + (i === index ? "active" : "")}
                    key={i}
                    onClick={() =>
                      commit((d) => {
                        d.index = i;
                      })
                    }
                  >
                    {v.a.name} <span>{v.bars.at(-1)!.time}</span>
                  </button>
                ))}
                <h3>Quick load</h3>
                {controls}
                <p>
                  Snapshot {s.stamp.slice(0, 10)} · {s.bars.length} daily bars
                </p>
                <hr />
                <button
                  onClick={() =>
                    commit((d) => {
                      d.wide = !wide;
                    })
                  }
                >
                  {wide ? "Split view" : "Full width"}
                </button>{" "}
                <button className="gold" onClick={() => go(1)}>
                  Replay →
                </button>
              </section>
            </div>
          </>
        )}
        {s && page === 1 && (
          <>
            {summary}
            <div className="grid">
              {chart}
              <section>
                <h3>Paper order</h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    let f = new FormData(e.currentTarget);
                    commit((d, x) =>
                      place(
                        x,
                        last,
                        f.get("side") === "Buy",
                        Number(f.get("qty")),
                        kind,
                        Number(f.get("limit") ?? 1),
                        Number(f.get("stop") ?? 1),
                      ),
                    );
                  }}
                >
                  <fieldset disabled={end || a.bot}>
                    <select name="side">
                      <option>Buy</option>
                      <option>Sell</option>
                    </select>
                    <select
                      value={kind}
                      onChange={(e) => choose(e.target.value)}
                    >
                      {kinds.map((k) => (
                        <option key={k}>{k}</option>
                      ))}
                    </select>
                    <label>
                      Whole units
                      <input
                        required
                        type="number"
                        min="1"
                        defaultValue="1"
                        name="qty"
                      />
                    </label>
                    {["Limit", "Stop-limit", "Take-profit"].includes(kind) && (
                      <label>
                        Limit USD
                        <input required type="number" step=".01" name="limit" />
                      </label>
                    )}
                    {["Stop", "Stop-limit", "Trailing"].includes(kind) && (
                      <label>
                        {kind === "Trailing" ? "Trail %" : "Trigger USD"}
                        <input required type="number" step=".01" name="stop" />
                      </label>
                    )}
                    <button className="gold">Queue order</button>
                  </fieldset>
                </form>
                <p>
                  At this close, cash covers{" "}
                  {Math.max(
                    0,
                    Math.floor(
                      (a.cash - a.fee) /
                        Math.ceil((last.close * (10000 + a.bps)) / 100),
                    ),
                  )}{" "}
                  units before open orders.
                </p>
                <p>
                  Stops checked at close. Fills at next eligible open. Cash
                  checked at fill.
                </p>
              </section>
            </div>
            <section>
              <h3>Orders</h3>
              {!a.orders.length && "No orders yet."}
              {a.orders.map((o, i) => (
                <p key={i}>
                  #{o.id} {o.buy ? "Buy" : "Sell"} {o.qty} · {o.kind}{" "}
                  {["Limit", "Stop-limit", "Take-profit"].includes(o.kind) &&
                    o.limit}{" "}
                  {["Stop", "Stop-limit", "Trailing"].includes(o.kind) &&
                    o.stop}{" "}
                  · {o.status}{" "}
                  {o.status === "Open" && (
                    <button
                      onClick={() =>
                        commit((d, x) => {
                          x.orders[i].status = "Cancelled";
                        })
                      }
                    >
                      Cancel
                    </button>
                  )}
                </p>
              ))}
              <h3>Execution settings & SMA 10 bot</h3>
              {(["fee", "bps", "max", "loss"] as const).map((k, i) => (
                <label key={k}>
                  {
                    [
                      "Commission ¢",
                      "Slip bp",
                      "Max bot units",
                      "Daily loss ¢",
                    ][i]
                  }
                  <input
                    type="number"
                    disabled={a.bot}
                    value={a[k]}
                    onChange={(e) => {
                      let n = +e.target.value;
                      if (
                        Number.isInteger(n) &&
                        n >= (i > 1 ? 1 : 0) &&
                        n <= [100000, 1000, 100000, 10000000][i]
                      )
                        commit((d, x) => {
                          x[k] = n;
                        });
                    }}
                  />
                </label>
              ))}
              <button
                disabled={
                  !a.bot &&
                  (end ||
                    a.units > a.max ||
                    a.orders.some((o) => o.status === "Open"))
                }
                onClick={() =>
                  commit((d, x) => {
                    x.bot = !x.bot;
                  })
                }
              >
                {a.bot ? "Emergency stop" : "Enable on next step"}
              </button>
              <p>
                Targets maximum units above SMA, otherwise cash. Loss stop
                disables future decisions and leaves positions open.
              </p>
              <h3>Decisions & fills</h3>
              <pre>{a.log.slice().reverse().join("\n") || "No activity"}</pre>
            </section>
          </>
        )}
        {s && page === 2 && (
          <Portfolio
            a={a}
            b={b}
            other={list
              .filter((v) => v !== s)
              .map((v) => ({ name: v.a.name, bars: v.bars }))}
          />
        )}
        {s && page === 3 && (
          <Lab b={s.bars} annual={s.source === "Coinbase" ? 365 : 252} />
        )}
        <footer>
          Historical simulation only · Stored on this device ·{" "}
          <a href="https://www.tradingview.com/">
            TradingView Lightweight Charts™ Copyright (с) 2025 TradingView, Inc.
          </a>
        </footer>
      </main>
    </>
  );
}
try {
  read();
  createRoot(document.getElementById("root")!).render(<App />);
} catch {
  document.body.textContent =
    "Browser storage unavailable or unreadable. Preserve your site data before recovery.";
}
