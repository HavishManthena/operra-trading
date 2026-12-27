# First session

Work only in an isolated clone. The objective is to disprove weak currency signals and build auditable research memory. No website edits or real trading.

Use Git and CPython 3.13 with SQLite. No packages, account or network required after cloning. Example for PowerShell 7.4+ or Bash from a parent directory with a free destination.

```
git clone --branch codex/trading-intelligence --single-branch https://github.com/HavishManthena/operra-trading.git operra-research
cd operra-research/intelligence
python --version
python -m unittest
python verify.py
python agent.py compare
python agent.py report '{"strategy":27}'
python agent.py search '{"query":"momentum"}'
python agent.py backtest '{"strategy":17,"window":60,"start":2015,"end":2020,"bps":15}'
python agent.py history '{"limit":2}'
```

For Windows isolation, run `python -m venv --without-pip .venv` and substitute `.venv/Scripts/python.exe` for python. Keep the SQLite file outside version control. The current implementation checkout is C:/Users/Manth/Documents/operra-intelligence-research/intelligence.

Read MASTER_CONTEXT, RISK_POLICY and TOOL_REFERENCE. Contrast 27 and 17 across the three pre-2025 folds. Explain the role of USD exposure before suggesting new parameters. Save the hypothesis with finding. Do not consume another holdout or enable orders in this session. If shell access is unavailable, request the JSON reports from the operator. No GrokBot integration has been verified.
