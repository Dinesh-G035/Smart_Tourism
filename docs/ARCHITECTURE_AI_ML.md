# How the crowd forecast works

```
Visitor CSV ─┐
Weather ─────┼─> SQLite ─> LSTM (PyTorch) ─> 14-day forecast ─> Flask API ─> React
Holidays ────┘                                     │
                                                   └─> calmer places, dates and trip plans
```

## 1. Data
`server/importer.py` rejects rows with an unknown place, a bad date, a negative count or a repeated day. Unusually high counts are kept and marked, because festivals can cause them.

## 2. Model
`server/forecasting.py`

- One LSTM layer with 48 units reads the last 14 days and predicts the next day.
- That prediction is fed back in to reach 14 days ahead, so later days are less certain.
- Days are split in time order: 70% training, 15% validation, 15% test. Scaling uses training days only.
- It is compared with two simple guesses: the same day last week and the same day last year.
- Measures: MAE, RMSE and MAPE for counts, macro-F1 for crowd levels.

## 3. Crowd level
`occupancy = predicted visitors / daily capacity`

| Occupancy | Level | Shown as |
| --- | --- | --- |
| below 0.5 | Low | Calm |
| 0.5 to below 0.8 | Moderate | Filling up |
| 0.8 and above | High | Crowded |

Admins can change both limits for each place.

## 4. Suggestions
`server/crowd.py`

`score = 0.5 × interest match − 0.3 × occupancy − 0.2 × distance`

Interest match compares the type of place with the one you wanted and with the types you like. Distance is measured from your start city if you set one. Places with an active warning or danger alert are left out. The three weights are starting values and have not been tuned with real users.

## 5. Not built
Live hourly counts, traffic data and gate sensors. See [ARCHITECTURE_IOT.md](ARCHITECTURE_IOT.md) for the sensor idea, which still describes the earlier Node.js version.
