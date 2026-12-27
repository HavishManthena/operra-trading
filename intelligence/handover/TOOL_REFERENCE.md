# CLI v1

From intelligence/ use Python 3.13. PowerShell 7.4+ or Bash. One JSON object per invocation. Success returns {"ok":true,"data":...}. Invalid payloads or operations return {"ok":false,"error":"type","detail":"message"} and exit 1. CLI syntax errors use argparse stderr and exit 2. There is no HTTP service. Every invocation needs writable local SQLite for initialization. Restrict the caller to documented commands.

|Command after python agent.py|Input object|Success data|
|---|---|---|
|data|symbol string DEXUSEU, DEXUSUK or DEXUSAL, start and end ISO strings, end exclusive|sha256 and rows of [date, rate], empty if unmatched|
|search|query nonempty string|case-insensitive literal matches in sources, strategies and local findings|
|report|strategy integer 1–40|registry and results with folds and runs, empty results for blocked candidates|
|compare|{}|array of strategy and median_fold_excess sorted descending|
|history|kind experiment (default), finding or paper, limit integer 1–100 default 10, offset integer >=0 default 0|newest inserted records first with id and record, scoped by kind|
|backtest|strategy executable integer ID, window 20 or 60 default 20, bps integer 0–100 default 5, start and end years default 2010 and 2015, 2001 <= start < end <= 2025|id and stored result with metrics, inputs and parameters|
|finding|text and source strings 1–4000 characters|content ID of local unvalidated hypothesis|
|paper|name and action strings, fields below|date, equity, marks, exposure, drawdown, limits, book with orders|

Read operations are data, search, report, compare, history and paper risk. Research writes are backtest and finding. Automation must use a restricted launcher. Require human-only --paper-write for create, order, cancel, advance and stop. Account name and order id match [a-zA-Z0-9_-]{1,40}. Order requires id, symbol and signed integer qty. Cancel takes id. No other fields. Fills, rejections and stops must be inspected in the book even on successful commands. Negative qty sells. Missing records, malformed arguments, hash failures and forbidden actions fail closed.

```
python agent.py data '{"symbol":"DEXUSEU","start":"2019-01-01","end":"2019-01-10"}'
python agent.py search '{"query":"risk"}'
python agent.py compare
python agent.py report '{"strategy":17}'
python agent.py backtest '{"strategy":1}'
python agent.py history '{"kind":"experiment","limit":3}'
python agent.py finding '{"text":"Test whether exposure explains the spread","source":"v1 fold 2015, rule 17"}'
```

Operator-only example in a disposable database. Use once per fresh clone.

```
python agent.py paper '{"action":"create","name":"demo"}' --paper-write
python agent.py paper '{"action":"risk","name":"demo"}'
python agent.py paper '{"action":"order","name":"demo","symbol":"DEXUSEU","qty":100,"id":"a"}' --paper-write
python agent.py paper '{"action":"cancel","name":"demo","id":"a"}' --paper-write
python agent.py paper '{"action":"advance","name":"demo"}' --paper-write
python agent.py paper '{"action":"stop","name":"demo"}' --paper-write
```

Operator utilities use no JSON input. python verify.py validates evidence and imports the SQLite history. python batch.py runs development only. python batch.py --final regenerates the frozen report including the consumed holdout. python catalog.py rebuilds the registry and catalog. python pipeline.py reuses raw/ or downloads the three FRED CSVs and replaces normalized snapshots. Run rebuilding commands only in a disposable clone. Keep source data changes separate from reproduction.
