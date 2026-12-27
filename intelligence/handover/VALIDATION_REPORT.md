# Reproduction record

CPython 3.13.7, Windows, standard library only. A local clean Git clone at 648942a with an empty venv created without pip ran the unit suite, verify.py, batch.py --final and catalog.py. The regenerated tracked artifacts had no Git diff. Test connection cleanup was subsequently tightened.

The panel contains 19,554 positive observations across three series, 2000-01-03 through 2025-12-31. Each series excluded 265 blank rows. The catalog records per-file hashes. Hashes cover normalized LF CSVs rather than raw provider responses.

Reference tests cover a two-fill cash calculation, buy-and-hold arithmetic, diagonal risk parity and post-cost weights. Every active ID receives target bounds and a first-decision future perturbation check. The architecture restricts signal inputs to trailing windows. These checks cannot establish point-in-time integrity of provider revisions. No live order, authenticated GrokBot runtime or deployment was tested.
