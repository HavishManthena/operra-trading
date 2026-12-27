# Intelligence v1

Read [methods](BACKTEST_METHODOLOGY.md) before comparing results. The frozen study covers 19 executable rules and 21 blocked candidates. Three related FX rates share USD risk. The project measures price changes and omits financing. It cannot establish implementable excess returns.

Across the three development folds, rule 27 led by median cumulative excess over equal weight (+7.85 percentage points). In the single 2025 holdout it lost 0.09% while equal weight returned 10.12%, passive buy-and-hold 10.10% and cash 0%. Rules 17 and 18 had the worst and second-worst median development excess yet were the only rules above equal weight in 2025 (13.79%, 13.13%). Their stressed returns were 10.98% and 11.43%. The smallest holdout adjusted p was about 0.337. These are descriptive simulations. No promotions.

Start with agent.py compare or report. See STRATEGY_REGISTRY.json for IDs and EXPERIMENT_RESULTS.json for run hashes. The lab is separate from the website. The next priorities are publication-time data, financing and an independent assessment of broker-free simulation assumptions. See RESEARCH_ROADMAP.md.
