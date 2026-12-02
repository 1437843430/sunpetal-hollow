[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/1437843430/sunpetal-hollow/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/1437843430/sunpetal-hollow/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

# Sunpetal Hollow

An entry for the [make.fun best gardening game bounty](https://make.fun/bounty/best-gardening-game-20261201-2200).

Mira, keeper of a walled spring garden, has 14 days to grow and sell crops for the Harvest Festival on Day 14. Reach **350 coins** and take home the Golden Trowel.

## How to play

| Control | What it does |
| --- | --- |
| WASD / arrow keys | Walk Mira along the garden paths |
| Click a plot | Walk there and use the selected tool |
| 1 / 2 / 3 / 4 | Hoe / Seeds / Watering Can / Basket |
| Q / E | Cycle seed pouch |
| B or click the Market Stall | Open the seed and compost shop |
| N | End the day early |
| P / Esc | Pause |
| M | Mute |
| Click / Space | Start, next morning, play again |

## The garden

- **4 beds × 6 plots = 24 plots.** Till with the hoe, plant, water, harvest.
- A crop grows one stage overnight **only if watered that day**. Rain waters every tilled plot for free. Two dry days in a row wilt a crop one stage back — never kills it.
- **Compost (5c)** boosts a planted crop +1 stage, once per plot per day.
- **Weeds** (1–3 each morning) halve growth until pulled. **Snails** from Day 4 nibble a stage overnight unless shooed.
- Neighbouring **Sunpetals** attract bees and gain +1 extra stage overnight. Sunpetal is the Spring star crop: **+50% sell price (22c → 33c)**.

## Crops

| Crop | Grows in | Seed | Sells for |
| --- | --- | --- | --- |
| Ember Radish | 2 days | 2c | 6c |
| Mist Pea | 3 days | 4c | 12c |
| Sunpetal | 4 days | 7c | 33c (Spring) |
| Moonmelon | 5 days | 10c | 35c |
| Amber Squash | 6 days | 14c | 55c |

Moonmelon is thirsty: it stalls if its plot goes dry. Amber Squash is the slowest and pays the most per crop.

## Run it

```bash
node serve.ts
```

Then open http://localhost:8080. The game is plain static files and plays fully offline, with synthesised WebAudio sound (no audio files).

Referral: `6yj4kajf`
