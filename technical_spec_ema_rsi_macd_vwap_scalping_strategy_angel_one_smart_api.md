# EMA-RSI-MACD-VWAP Scalping Strategy — Technical Spec

**Target runtime / environment:** Node.js (Cursor) using `tulind` for indicators and AngelOne SmartAPI for order execution.

**Purpose:** Copy-paste ready technical specification to implement an automated intraday scalping strategy. *All numeric values must come from the POST body / parameters — nothing hard-coded.*

---

## 1. High-level summary
- Instruments: indices, stocks, any instrument (provided in `symbol` + `exchange`).
- Indicators used: EMA (entry/target), RSI, MACD, VWAP (session), and candle close price.
- Timeframes supported (API accepts a string): `ONE_MINUTE`, `THREE_MINUTE`, `FIVE_MINUTE`, `TEN_MINUTE`, `FIFTEEN_MINUTE`, `THIRTY_MINUTE`, `ONE_HOUR`, `ONE_DAY`.
- Indicator library: `tulind` (npm).
- Order platform: AngelOne SmartAPI.
- Trade lifecycle: intraday only — **force square-off at 15:15 IST** if still open.

---

## 2. Session / VWAP
- VWAP is computed per trading session starting at **market open** (session start = market open). Use intraday candles for VWAP calculation.
- Buy requires: `close > VWAP (middle)`.
- Sell requires: `close < VWAP (middle)`.

---

## 3. Input / Postman body schema
> All fields are required unless marked `optional`. No strategy values should be statically written in code — read from request body.

```json
{
  "exchange": "STRING",                // e.g. "NSE" or "BSE"
  "symbol": "STRING",                  // instrument symbol
  "timeframe": "STRING",               // one of: ONE_MINUTE, THREE_MINUTE, FIVE_MINUTE, TEN_MINUTE, FIFTEEN_MINUTE, THIRTY_MINUTE, ONE_HOUR, ONE_DAY

  "entryEMA": {"period": "INTEGER"}, // e.g. {"period": 21}
  "targetEMA": {"period": "INTEGER"},

  "rsiPeriod": "INTEGER",

  "macd": {
    "useMACD": "BOOLEAN",
    "fast": "INTEGER",
    "slow": "INTEGER",
    "signal": "INTEGER"
  },

  "useVWAP": "BOOLEAN",                 // true to require VWAP check

  "stopLossPoints": "NUMBER",          // points from entry (absolute points)
  "quantity": "INTEGER",               // number of lots/shares (user said always 1 lot; still accept input)

  "maxTradesPerDay": "INTEGER or null",// null means unlimited
  "maxConcurrentTrades": "INTEGER or null", // null = unlimited

  "orderOptions": {
    "limitLifetime": "STRING"          // e.g. "IOC", "DAY", "GTC" (see note)
  }
}
```

**Notes:**
- `useMACD` is a boolean toggle. If `false`, MACD condition is ignored.
- `quantity` should default to `1` if client omits it; code should not hard-code — read and fallback.
- `limitLifetime` determines order behavior if limit order is unfilled; accepted values: `IOC`, `FOK`, `DAY`, `GTC` (document recommends `DAY` for intraday strategies).

---

## 4. Indicator computation (implementation notes)
- Use `tulind` to compute EMA, RSI, MACD. VWAP should be computed from raw intraday candles (typical VWAP uses cumulative typical price × volume / cumulative volume).
- Always compute indicators on the same timeframe as `timeframe` input (user requested same timeframe for RSI/EMA/MACD/VWAP).
- Use candle **close** when comparing price against EMAs and VWAP.
- All comparisons are **inclusive**: use `>=` for Buy conditions and `<=` for Sell conditions when specified.

---

## 5. Trade entry rules (all conditions required unless flagged optional)
General rule: evaluate at the close of each candle for the selected `timeframe`. When all required conditions are met on a candle close, place a **limit order at that candle's close price**.

### Buy entry conditions (ALL required):
1. `close >= EMA(entryEMA.period)` (close must be at or above entry EMA)
2. `RSI(rsiPeriod) > rsiThreshold` — **note:** you will supply `rsiThreshold` in the POST body if you want a numeric threshold; default behavior: client should provide this value. (schema above expects `rsiPeriod`; add `rsiThreshold` at runtime if required)
3. If `useMACD === true`: `macd.signal > macd.line` (signal line above MACD line) using the configured MACD periods.
4. `close > VWAP_middle` when `useVWAP === true`.

### Sell entry conditions (ALL required):
1. `close <= EMA(entryEMA.period)`
2. `RSI(rsiPeriod) < rsiThreshold` (client provides `rsiThreshold` when using Sell)
3. If `useMACD === true`: `macd.signal < macd.line` (signal below macd line)
4. `close < VWAP_middle` when `useVWAP === true`.

> **Strictness:** all conditions are `AND`ed (MACD can be toggled off via `useMACD`).

---

## 6. Order execution rules
- **Entry:** When a candle closes fulfilling the entry conditions, place a **limit buy/sell order at the close price** with the quantity from `quantity` field.
- **Limit order lifetime:** use the `orderOptions.limitLifetime` input. Recommended default: `DAY`.
- **Stop-loss:** place/update a stop-loss order according to `stopLossPoints` (points from entry). Implementation approach: place a stop-loss order (market/execution depending on broker support). The stop is expressed as price = `entryPrice ± stopLossPoints`.
- **Target EMA exit:** if the position is open and a candle close meets the target EMA exit rule, exit with a **limit order** (or market if target crossing requires immediate fill). The spec uses limit orders but your implementation may choose market for guaranteed exit — explicit behavior is configurable in code via `orderOptions`.
  - Buy: *close under target EMA* → exit.
  - Sell: *close above target EMA* → exit.
- **EOD force square-off at 15:15 IST:** if position remains open at or before 15:15, the system must **force-square at market**.
- If both `target EMA` and `15:15` happen same candle, **force square-off at 15:15** takes precedence.

---

## 7. Position sizing & trades per day
- `quantity` input governs the number of lots/shares; default should be `1` if omitted.
- Stop-loss is `stopLossPoints` from entry.
- `maxTradesPerDay` optional input to limit how many entries are taken per day (default: `null` = unlimited).
- `maxConcurrentTrades` optional input to limit concurrent open trades (default: `null` = unlimited).

---

## 8. Validation & filters
- Time-based trading window must be respected; user can pass additional filters if needed from the request body.
- All indicator checks should be performed on the **same timeframe** as `timeframe` input.
- Reject orders for instruments that do not have sufficient market data to compute VWAP/indicators (return a structured error).

---

## 9. Terminal logging (pretty format)
The system should print one pretty JSON-like block per event (entry attempt, entry placed, exit attempt, exit placed, stop-hit, force-square).

**Fields to include (recommended):**
```
Timestamp: 2025-11-04T14:05:00+05:30
Symbol: NSE:XYZ
Timeframe: FIVE_MINUTE
CandleClose: 1234.56
EntryEMA(21): 1230.12
TargetEMA(50): 1240.00
RSI(14): 62.3
MACD: { macdLine: 0.34, signal: 0.40 }
VWAP: 1229.50
Signal: BUY
EntryReason: ["close >= EMA", "RSI > threshold", "MACD signal > macdLine", "close > VWAP"]
Order: { type: LIMIT, price: 1234.56, quantity: 1, status: PLACED, orderId: 12345 }

ExitReason: (if exit)
PNL: +12.50
```

Implement terminal output as *pretty-printed JSON* or aligned key/value blocks — user asked for human-friendly pretty format.

---

## 10. Postman body examples
> Example bodies do not contain any hard-coded strategy numbers that must be treated as defaults by the code; they are example payloads. Your implementation must read these values from request body.

### Example: BUY (MACD used)
```json
{
  "exchange": "NSE",
  "symbol": "NIFTY21SEP",
  "timeframe": "FIVE_MINUTE",

  "entryEMA": {"period": 21},
  "targetEMA": {"period": 50},

  "rsiPeriod": 14,
  "rsiThreshold": 55,

  "macd": { "useMACD": true, "fast": 12, "slow": 26, "signal": 9 },
  "useVWAP": true,

  "stopLossPoints": 20,
  "quantity": 1,

  "maxTradesPerDay": null,
  "maxConcurrentTrades": null,

  "orderOptions": { "limitLifetime": "DAY" }
}
```

### Example: SELL (MACD ignored)
```json
{
  "exchange": "NSE",
  "symbol": "BANKNIFTY21SEP",
  "timeframe": "ONE_MINUTE",

  "entryEMA": {"period": 21},
  "targetEMA": {"period": 50},

  "rsiPeriod": 14,
  "rsiThreshold": 45,

  "macd": { "useMACD": false, "fast": 12, "slow": 26, "signal": 9 },
  "useVWAP": true,

  "stopLossPoints": 30,
  "quantity": 1,

  "maxTradesPerDay": 10,
  "maxConcurrentTrades": 2,

  "orderOptions": { "limitLifetime": "DAY" }
}
```

---

## 11. Single object listing possible values (for documentation / UI dropdowns)
```json
{
  "timeframes": ["ONE_MINUTE","THREE_MINUTE","FIVE_MINUTE","TEN_MINUTE","FIFTEEN_MINUTE","THIRTY_MINUTE","ONE_HOUR","ONE_DAY"],
  "limitLifetimeOptions": ["IOC","FOK","DAY","GTC"],
  "macdDefaultComponents": { "fast": 12, "slow": 26, "signal": 9 }
}
```

---

## 12. Implementation checklist (developer)
1. Read and validate POST body — reject missing required fields.
2. Fetch required historical intraday candles for `timeframe` from AngelOne SmartAPI.
3. Compute indicators using `tulind` (EMA, RSI, MACD) and compute VWAP from candle data.
4. Evaluate entry conditions at each candle **close**.
5. When entry triggered, place **limit order at close price** using AngelOne SmartAPI with `orderOptions.limitLifetime`.
6. Place/track stop-loss according to `stopLossPoints`.
7. Monitor open positions for target EMA close condition to exit (limit or market per settings).
8. Force-square open positions at 15:15 IST with a market order.
9. Emit pretty terminal logs for every significant event.

---

## 13. Important implementation notes & warnings
- **No overnight positions:** code must always square off before market close; force square-off at 15:15 IST.
- **All inputs must be read from the request body**. Do not hard-code periods, thresholds, or quantities.
- **VWAP computation** needs intraday volume; reject instrument/date combinations missing volume.
- **MACD semantics:** this spec uses "signal above macd" for Buy and the inverse for Sell; the boolean `useMACD` can disable this check.

---

If you want, I can now generate a ready-to-copy JSON Schema (for validation) and a Postman collection example with the above two example requests. Let me know if you want the JSON Schema file and Postman collection generated next.

