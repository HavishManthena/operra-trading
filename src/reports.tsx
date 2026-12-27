import { useState } from "react";
import { alpha } from "./data";
const fields = {
  INCOME_STATEMENT: [
    "totalRevenue",
    "grossProfit",
    "operatingIncome",
    "netIncome",
  ],
  BALANCE_SHEET: [
    "totalAssets",
    "totalLiabilities",
    "totalShareholderEquity",
    "cashAndCashEquivalentsAtCarryingValue",
  ],
  CASH_FLOW: ["operatingCashflow", "capitalExpenditures", "dividendPayout"],
  EARNINGS: ["reportedEPS", "estimatedEPS", "surprisePercentage"],
};
type Report = keyof typeof fields;
export function Reports({
  symbol,
  getKey,
}: {
  symbol: string;
  getKey: () => string;
}) {
  let [data, set] = useState<{
      id: string;
      kind: Report;
      rows: Record<string, string>[];
    }>(),
    [note, say] = useState("");
  async function query(kind: Report) {
    say("Loading…");
    try {
      let j = await alpha(kind, symbol, getKey()),
        rows = kind === "EARNINGS" ? j.quarterlyEarnings : j.annualReports;
      if (!Array.isArray(rows) || !rows.length)
        throw Error("No reports. Check quota and symbol.");
      set({ id: j.symbol, kind, rows: rows.slice(0, 5) });
      say("");
    } catch (e) {
      say(String(e));
    }
  }
  return (
    <section>
      <h3>Reported financials · {symbol}</h3>
      <div className="row">
        {(Object.keys(fields) as Report[]).map((k) => (
          <button
            disabled={note === "Loading…" || !/^[A-Z0-9.-]{1,20}$/.test(symbol)}
            key={k}
            onClick={() => query(k)}
          >
            {k.replaceAll("_", " ").toLowerCase()}
          </button>
        ))}
      </div>
      <p>{note}</p>
      {data && (
        <>
          <p>
            Alpha Vantage · {data.id} ·{" "}
            {data.kind === "EARNINGS"
              ? "Quarterly EPS and analyst estimates"
              : "Annual · reported currency units"}{" "}
            · independent of replay
          </p>
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th>Period</th>
                  {fields[data.kind].map((k) => (
                    <th key={k}>{k.replace(/[A-Z]/g, (c) => " " + c)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row) => (
                  <tr key={row.fiscalDateEnding}>
                    <td>
                      {row.fiscalDateEnding} {row.reportedCurrency}
                    </td>
                    {fields[data.kind].map((k) => (
                      <td key={k}>
                        {row[k] && row[k] !== "None"
                          ? Number(row[k]).toLocaleString("en-US", {
                              maximumFractionDigits: 4,
                            })
                          : "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
