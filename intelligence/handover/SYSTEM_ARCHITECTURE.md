# System boundaries

pipeline.py ingests three allowlisted FRED series, validates and writes data/*.csv and manifest.json. load verifies normalized SHA-256. lab.panel enforces a common calendar. rules.target receives immutable windows and state. lab.evaluate marks holdings, applies delayed decisions and solves trading costs. study.json fixes folds. batch.py writes content-addressed SQLite records and optionally the frozen JSON report. catalog.py maps evidence to candidate definitions. engine.py is the original single-series reference harness and is excluded from ranking.

store.py uses lab.sqlite. records(id,kind,body) stores canonical JSON keyed by SHA-256 of kind plus body. Duplicate content is idempotent. books(name,body) is current manual replay state. agent.py uses one immediate transaction per invocation. verify.py checks hashes and restores the committed experiment index. Personal findings and books require separate local SQLite backups with all writers closed. No cloud sync, authentication, network listener or automatic execution.

Agent input is untrusted. SQL parameters are bound and no CLI command executes generated code. Deliver only a command allowlist through a separate operator-controlled wrapper. Anyone with writable filesystem or shell access can bypass in-process controls. Do not give an untrusted runtime those capabilities.
