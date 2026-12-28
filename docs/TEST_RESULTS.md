# Test results

Run on 28 December 2026 on a development laptop. Test cases are from section 6.3 of the report.

| Test case | Result | How it was checked |
| --- | --- | --- |
| Data validation: missing, negative, duplicate records | Pass | Automated, and a CSV upload in the browser |
| Prediction: never below zero | Pass | Automated |
| Crowd classification at the limits | Pass | Automated: 0.49, 0.50, 0.79 and 0.80 |
| Recommendation leaves out places with safety alerts | Pass | Automated |
| Privacy: location off until allowed | Pass | Automated, and in the browser |
| One-tap crowd answers: only near the place, one voice per phone, expiry, staff link, removal | Pass | Automated, and in the browser with a simulated location |
| Trips as a traveller: lunch, closed days, sunset, no repeats, no start in the past | Pass | Automated. Also 14 searches over a week to Chennai and Chengalpattu: 15 stops at places with a weekly closing day, none on that day |
| Login and access control | Pass | Automated |
| Performance: under three seconds | Pass | Pages up to 0.04 s. CSV import and calendar changes about 0.14 s. One user, local machine, 753 places. |
| End to end: upload, train, forecast, dashboard | Pass | Browser |

Totals: 84 of 84 automated tests (28 December 2026). Browser checks: 59 of 59, but two of them (changing to a taxi, planning from a place page) failed while other browsers ran at the same time and passed when run alone.

Planner sweep: 228 trips (from Salem and Chennai to all 38 districts, for 2, 3 and 5 days) were run twice, clean and with an old Salem place left in the address. None ended in another district and none had an empty day. Two were too far for 2 days (Chennai to Nilgiris and to Tenkasi) and the planner says they need 3. Half of the plans took 0.6 seconds or less, the slowest 2.8 seconds. Training runs in the background and takes about 14 seconds.

## Forecast accuracy

**Real data, nature site:** daily visitors to Jiuzhaigou Valley, China, 2013 to 2017, 247 test days. The middle of three runs is reported.

| Method | MAE | RMSE | MAPE |
|---|---|---|---|
| LSTM | 1,385 | 2,252 | 22.9% |
| Same day last week | 2,723 | 4,092 | 38.7% |
| Same day last year | 2,933 | 4,970 | 46.3% |

Improvement over last week (Eq. 5.11): (2,723 − 1,385) / 2,723 = 49%. The 15% error goal is not reached. Seven to 14 days ahead, the LSTM's MAPE is about 34%.

**Real data, zoo:** daily visitors to Helsinki zoo, 2017 to 2019, 165 test days.

| Method | MAE | MAPE |
| --- | --- | --- |
| LSTM | 564 | 83.3% |
| Same day last week | 749 | 95.9% |
| Same day last year | **467** | **62.7%** |

The LSTM does not reach the 15% goal here and does not beat last year's value.

**Made-up data (since removed from the app):** MAPE was about 12% and macro-F1 about 0.82, against a goal of 0.85. The visitor numbers are made up, so these figures only show that the system works. Do not report them as accuracy.

**History length:** 7, 14 and 28 days gave almost the same validation error on sample data (0.00262, 0.00264, 0.00264). 14 was kept. Repeat with `server/choose_window.py` once real data is loaded.

Not tested: many users at once, real tourists, real daily visitor data from Tamil Nadu (only yearly counts were found).
