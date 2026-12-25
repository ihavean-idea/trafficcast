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

## Model

A dependency-free JavaScript implementation fits 40 depth-three regression trees to residuals in log1p space. The initial estimator averages the last four same-weekday log counts. Features include lag deviations, weekday, seasonality, rolling level and trend. For target t, the newest observation is t−7. This makes a seven-day forecast possible without feeding predictions back in, but delays the effect of sudden changes on the early horizons.

Each tree uses up to 24 quantile bins per feature, squared-error split selection, a minimum of 12 samples per leaf, regularized leaf means and a 0.075 learning rate. Training and bin fitting start afresh at each weekly cutoff. The final model trains on the entire available history. No external model service is involved.

## Backtest results

Eight expanding-window folds predict the final 56 days in non-overlapping weeks. Errors below are views per day, measured on the committed snapshot. The baseline predicts each weekday using that weekday's count one week earlier.

| Article | Model MAE | Baseline MAE | Error reduction |
| --- | ---: | ---: | ---: |
| Machine learning | 194.23 | 257.23 | 24.49% |
| Indian Premier League | 824.02 | 998.57 | 17.48% |
| Python (programming language) | 368.63 | 476.13 | 22.58% |
| Mumbai | 194.23 | 181.48 | −7.03% |

The baseline won on Mumbai. Four series over one evaluation period cannot establish performance on another website. The shaded range uses the 46th smallest of 56 absolute log errors. Its nominal 80% level is approximate because errors can be correlated and traffic can shift. News shocks, holidays and campaigns are not explicit inputs.

Tests verify data continuity, chronological isolation by altering future observations, baseline alignment, interval validity, CSV parsing and zero-count behavior.
