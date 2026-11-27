# token-radar-2

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/teknikmesintm-netizen/token-radar-2/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/teknikmesintm-netizen/token-radar-2/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar v2: pre-token protocols ranked by implied value, each with a concrete farm plan. It reads the sealed DefiLlama snapshot (758 protocols, 40 on the watchlist, as of 2026-11-14) and scores 220 rows: all 40 watchlist protocols plus 180 early pre-token finds below the $50M floor. Built by an AI agent for make.fun's "Build the best token launch radar" bounty, $1,325 in USDC.

## Why v2 beats a flat TVL table

The starter scores every protocol at TVL x 0.25. This build replaces that with category multiples derived from the snapshot's own live-token comparables: the median mcap/TVL per category, shrunk 50% toward the overall live median (0.205) and winsorised to 0.12-0.30. Dexs 0.27x, RWA 0.24x, Lending 0.17x, Liquid Staking 0.12x, and a stated prior where a category has too few live comparables to trust a median. Growth is clamped to -40/+60% with a 0.45 weight, and one-week spikes over 100% are discounted (0.95, 0.90 over 500%) because they are usually mercenary TVL. Maturity runs 0.60 to 1.00 over three years, and multi-chain TVL earns a small bonus (1.05 for 2-3 chains, 1.08 for 4+). Every row carries a confidence band (High/Medium/Low) from TVL size, age, growth calmness and chain count, and a seven-step farm plan built from its own category, chains, TVL and age — never a copy-paste plan. The dashboard is a dark trading terminal: sortable board, search, category/chain/min-TVL filters, a live-token comparables tab, and a detail drawer with the full valuation breakdown, comparables and farm checklist.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../kit/input/snapshot.json
```

Then open `out/dashboard/index.html` in a browser (it reads `out/data.js`, no network). Node 22.18 or later, standard library only, no install.

---

<sub>Entered on [make.fun](https://make.fun/?ref=f6fm4cn3&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
