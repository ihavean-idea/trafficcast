# TrafficCast

**Seven-day traffic forecasts that you can check against what actually happened.**

[Open the dashboard](https://trafficcast-ml.vercel.app/) · [Benchmark results](#reproduce-the-benchmark) · [Model implementation](dist/model.js)

TrafficCast helps an editor decide whether next week's audience could exceed a daily traffic limit. Enter an English Wikipedia title or import daily website analytics. The browser trains four forecasting methods, evaluates them on past weeks, and flags unusual traffic. Your CSV stays on your device.

### Which model should you trust?

Across 36 article-periods, ridge regression beat the weekly baseline **33 times**. Boosted trees delivered the **lowest pooled MAE**, reducing it by 20.82%. Frequent wins and smaller total errors answer different questions. The dashboard lets you inspect both.

### Try a three-minute experiment

1. Search for **Lucknow**. Check the date of the latest observation and the method chosen for next week.
2. Open **Backtest** and compare the weekly errors. Pin **Ridge AR** and then **Repeat last week** to see how the predictions change.
3. Set the daily limit below the predicted peak. Compare the dates flagged by the point estimate and by the upper range. Export the forecast or the historical predictions.

## Run locally

```sh
git clone https://github.com/ihavean-idea/trafficcast.git
cd trafficcast
npm test
python3 -m http.server 8231 --directory dist
```

Open [localhost:8231](http://localhost:8231). Use Node 22 for tests and Python 3 for the static server. Forecasting requires no package install or API key.

## Import your own traffic

Use a CSV under 500 KB with 180–4,000 consecutive dates. Headers and sample rows look like this.

```csv
date,views
2026-01-01,2471
2026-01-02,2925
```

Dates are sorted before training. Missing days, duplicates and negative counts are rejected. Use **Import CSV → Get sample CSV** for a complete example.

## Architecture

```mermaid
flowchart TD
  A[Wikimedia API] --> D[Daily series validation]
  B[Local CSV] --> D
  C[Saved articles] --> D
  D --> E[Browser worker]
  E --> F[Weekly backtests]
  E --> G[Anomaly and level checks]
  F --> H[Model selection]
  H --> I[Forecast and capacity dashboard]
  G --> I
  I --> J[CSV export]
```

## Data and reproducibility

[Wikimedia Analytics API](https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/) supplies daily English Wikipedia all-access user pageviews. These count page requests, not unique visitors. Paste an English Wikipedia article URL or enter a title. TrafficCast resolves redirects before querying pageviews. It uses the current canonical title without adding historical counts for aliases or previous names. The article forecast starts tomorrow according to your device calendar. TrafficCast requests data through yesterday in UTC. The dashboard separates observed counts, estimates for missing days (dashed amber), and the seven future dates (purple). If the last observation is more than seven days behind the local date, TrafficCast withholds the forecast.

Use **Refresh data** to check for newer observations while keeping your selected method and daily limit. The dashboard also refreshes when the local date changes. CSV forecasts always start the day after the file's final observation, even for historical files.

The committed snapshot contains 4,352 article-days from January 1, 2024 through December 23, 2026. Run `python3 refresh.py` with curl installed to replace the snapshot, then rerun the tests. Live searches use a rolling window, so results can differ.

## Model selection

Choose Adaptive or pin a method. A module worker trains the candidates off the UI thread. The app falls back to the same computations on the main thread if workers are unavailable.

| Method | Implementation | Tradeoff |
| --- | --- | --- |
| Repeat last week | Copy the previous seven counts | Tracks weekly patterns but repeats spikes |
| Weekday median | Median of four matching weekdays | Ignores isolated outliers but responds slowly to new levels |
| Ridge AR | Center the last 14 log1p counts and solve a regularized linear system with seven output columns and penalty 2 | Uses the latest day at every horizon but assumes linear relationships in log space |
| Boosted trees | 40 histogram regression trees of depth 3 correct a four-week weekday average in log space | Captures nonlinear effects but uses features ending seven days before the target |

The tree learner fits quantile bins within each training fold, with at most 24 bins per feature, a minimum of 12 examples per leaf and learning rate 0.075. It uses weekday, annual phase, lag deviations, recent trend and dispersion. Its seven-day lag keeps all features available at prediction time but can delay reaction to sudden changes.

The initial four weekly forecasts establish a selection history. Before each of eight scored weeks, the adaptive selector picks the lowest MAE on the preceding 28 out-of-sample days. Each model trains again on the expanding history. The app makes a fresh choice after the final scored week. The adaptive score measures the policy including model switches. Choosing a fixed method after inspecting its test performance introduces selection bias.

## Reproduce the benchmark

Run `npm run benchmark` with Node 22 to regenerate `dist/data/report.json` from the frozen `panel.json`. Run `python3 benchmark.py` only to download the 12 source series again. Upstream revisions may affect results. The four dashboard presets are separate from this benchmark.

Each of 12 articles has 1,088 daily counts. Evaluate three non-overlapping 56-day windows per article ending 336, 168 and 0 days before December 23, 2026. All methods score the same 2,016 daily targets. Pooled MAE weights daily misses equally, so high-volume pages have greater influence. Median gain is the median percentage reduction in MAE across 36 article-periods relative to repeating the prior week.

| Method | Pooled MAE | Wins vs previous week | Median gain |
| --- | ---: | ---: | ---: |
| Boosted trees | 1,045.30 | 27/36 | 9.39% |
| Adaptive | 1,068.19 | 26/36 | 7.93% |
| Ridge AR | 1,095.24 | 33/36 | 12.70% |
| Weekday median | 1,302.47 | 18/36 | 0.25% |
| Repeat last week | 1,320.09 | — | — |

Ridge won most often against the baseline. Trees minimized pooled error. The adaptive method can lag after a regime change or choose a recent winner by chance. These are retrospective observations on selected pages. The windows share training history and the pages are not a random sample of websites.

## Monitoring and planning

- Anomalies compare each of the latest 56 observations against the preceding eight matching weekdays. Flag absolute robust log scores of at least 3.5 using 1.4826 times the median absolute deviation with a 0.12 floor.
- The level check contrasts the last four weekly mean log1p values against the previous eight. The percentage is the relative change in the geometric mean of views plus one. A two-sided permutation test considers all 495 four-week allocations. Treat p below 0.05 as an exploratory alert because autocorrelation and seasonality can violate exchangeability.
- Set a daily view limit to see forecast exceedances and days when only the upper range crosses it. Daily pageviews alone cannot determine peak requests per second or server count.
- The range uses the 46th smallest of the latest 56 absolute log errors. Its nominal 80% coverage is approximate. Campaigns and unforeseen events can invalidate it.

The tests alter future outcomes to verify earlier forecasts, compare a truncated run with the next recorded test week, and exercise invalid CSVs, zero traffic, spikes and sustained shifts.
