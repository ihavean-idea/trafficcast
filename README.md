# TrafficCast

Forecast a week of website traffic and check whether the model beats repeating last week. An editor can estimate an upcoming traffic peak, inspect the uncertainty, then export daily estimates to a planning sheet.

## Try it

Serve the repository with `python3 -m http.server 8231 --directory dist` and open http://localhost:8231. No build, API key or package install is needed. Use Node 22 to run `npm test`.

1. Choose a saved article or enter an exact English Wikipedia title such as Lucknow and click Forecast. Searches contact Wikimedia and request up to 1,095 days ending two UTC days ago to allow for publication lag.
2. For your own analytics, click Import CSV. Use the header `date,views` with one YYYY-MM-DD date and one nonnegative integer per row. Include 180–4,000 consecutive days. The app sorts dates and rejects gaps and duplicates. CSV processing stays in the browser.
3. Switch to Backtest to see historical predictions and weekly mean absolute error (MAE). Export CSV saves whichever view is selected.

## Data and reproducibility

[Wikimedia Analytics API](https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/) supplies daily English Wikipedia all-access user pageviews. These count page requests, not unique visitors. Exact article titles matter. Redirects and renamed articles can split a time series.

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
