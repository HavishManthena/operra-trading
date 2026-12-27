# Evidence map

Use the IDs in [SOURCE_INDEX.json](SOURCE_INDEX.json) to retrieve sources. Context references motivate candidate families. They do not validate the precise implementations. A source record is bibliographic evidence, an experiment is a historical simulation, and a local finding is always a hypothesis pending review.

|Topic|Evidence and practical constraint|
|---|---|
|Market mechanics|H10 and DATA_CATALOG. USD per foreign currency rises when USD weakens. Reference rates have no bid/ask or volume. Publication and execution times differ.|
|Trend|TECH and FX motivate range and average rules. ADAPT documents erosion of earlier technical-rule performance. Rule 27 illustrates the danger of extrapolation.|
|Momentum|TS concerns excess returns on futures and forwards at longer horizons. CS concerns relative currency rankings. Rules 7 and 17 ask different questions. Three shared-USD rates cannot replicate broad long-short studies.|
|Indicators|SMA weights history uniformly, EMA emphasizes recent data. Simple RSI maps up moves to total absolute change. Rolling z measures distance in local standard deviations. PPP uses much longer horizons. Rule 9 sat in cash in 2025.|
|Relative value|PAIR motivates convergence tests. A distance match does not establish stationary residuals. Require a formation sample, short financing and a break policy.|
|Fundamentals|SEC, GP, Q, LOW and NEWS. Align filings by availability and surprises by announcement timestamp. Revisions, delistings and stale estimates can contaminate a sort. No tested equity evidence in this panel.|
|Macro|MACRO. Use vintage releases and calendars. Revised current data can reveal future revisions. Spot-only results omit the short-rate differential.|
|Portfolio construction|MV, PAR and VOL. Minimizing estimated variance differs from balancing contributions and scaling total volatility. Shared USD shocks can undermine all three.|
|Statistics|MULT. Preserve losses and reserve untouched periods. Compare against equivalent exposure and turnover. See BACKTEST_METHODOLOGY.md for the 40-way adjustment and approximation limits.|
|Risk|RISK_POLICY.md. A loss halt restricts future actions. It cannot bound a gap already realized. Research and paper limits are distinct.|

Validation states are RESEARCHED, IMPLEMENTED, UNIT_TESTED, BACKTESTED, OUT_OF_SAMPLE_TESTED, PAPER_TEST_ELIGIBLE, PAPER_TESTING, REJECTED and DATA_BLOCKED. No automatic promotion. Require an independent implementation check, publication and transaction audit, appropriate risk sizing and written owner signoff before paper eligibility. Record rejection reasons and the new evidence needed to reopen. Keep versioned copies of superseded records.
