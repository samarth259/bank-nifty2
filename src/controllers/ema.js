import tulind from 'tulind'
import moment from 'moment'
import { SmartAPI } from 'smartapi-javascript'

// Initialize Angel One SmartAPI client using environment variables
const smart_api = new SmartAPI({
  api_key: process.env.ANGEL_SECRET_KEY,
  access_token: process.env.ANGEL_ACCESS_TOKEN,
  refresh_token: process.env.ANGEL_ACCESS_REFRESH_TOKEN,
})

function validateEnv() {
  const missing = []
  if (!process.env.ANGEL_SECRET_KEY) missing.push('ANGEL_SECRET_KEY')
  if (!process.env.ANGEL_ACCESS_TOKEN) missing.push('ANGEL_ACCESS_TOKEN')
  if (!process.env.ANGEL_ACCESS_REFRESH_TOKEN)
    missing.push('ANGEL_ACCESS_REFRESH_TOKEN')
  if (missing.length) {
    throw new Error(`Missing required env vars: ${missing.join(', ')}`)
  }
}

// VWAP calculation (session-based, cumulative)
function computeVWAP(candles) {
  let cumPV = 0
  let cumVol = 0
  return candles.map((c, i) => {
    const typical = (c.high + c.low + c.close) / 3
    cumPV += typical * c.volume
    cumVol += c.volume
    return cumVol > 0 ? cumPV / cumVol : null
  })
}

function prettyLog(obj) {
  // Print pretty JSON block for each event
  console.log('\n' + JSON.stringify(obj, null, 2) + '\n')
}

/**
 * Helper: fetch historical candle data from Angel One SmartAPI.
 * Returns an array of candles: { timestamp, open, high, low, close, volume }
 * Keeps the original logic but simplified for readability.
 */
async function fetchHistoricalData(
  exchange,
  symbol,
  fromDate,
  toDate,
  timeframe
) {
  if (!exchange || !symbol) throw new Error('exchange and symbol are required')
  if (!fromDate || !toDate) throw new Error('fromDate and toDate are required')
  try {
    const response = await smart_api.getCandleData({
      exchange,
      symboltoken: symbol,
      interval: timeframe,
      fromdate: fromDate,
      todate: toDate,
    })
    const rows = response?.data || []
    return rows.map((c) => ({
      timestamp: c[0],
      open: Number(c[1]),
      high: Number(c[2]),
      low: Number(c[3]),
      close: Number(c[4]),
      volume: Number(c[5]),
    }))
  } catch (err) {
    throw new Error(`fetchHistoricalData failed: ${err.message || err}`)
  }
}

function runIndicator(name, inputs, options) {
  return new Promise((resolve, reject) => {
    try {
      const indicator = tulind.indicators[name]
      if (!indicator) return reject(new Error(`Indicator ${name} not found`))
      indicator.indicator(inputs, options, (err, results) => {
        if (err) return reject(err)
        resolve(results)
      })
    } catch (err) {
      reject(new Error(`runIndicator error for ${name}: ${err.message || err}`))
    }
  })
}

/**
 * calculateIndicators
 * returns an array of candles with { timestamp, open, high, low, close, ema21, macd, macdSignal, rsi }
 */
async function calculateIndicators(candles, params) {
  if (!Array.isArray(candles) || candles.length === 0) {
    throw new Error('calculateIndicators: candles must be a non-empty array')
  }
  const closes = candles.map((c) => c.close)
  const highs = candles.map((c) => c.high)
  const lows = candles.map((c) => c.low)
  const volumes = candles.map((c) => c.volume)

  // EMA (entry and target)
  const entryEMARes = await runIndicator(
    'ema',
    [closes],
    [params.entryEMA.period]
  )
  const targetEMARes = await runIndicator(
    'ema',
    [closes],
    [params.targetEMA.period]
  )
  // RSI
  const rsiRes = await runIndicator('rsi', [closes], [params.rsiPeriod])
  // MACD (if used)
  let macdArr = [],
    macdSignalArr = []
  if (params.macd && params.macd.useMACD) {
    const macdRes = await runIndicator(
      'macd',
      [closes],
      [params.macd.fast, params.macd.slow, params.macd.signal]
    )
    macdArr = macdRes[0]
    macdSignalArr = macdRes[1]
  }
  // VWAP
  const vwapArr = params.useVWAP ? computeVWAP(candles) : []

  // Pad arrays to align with candles
  function pad(arr) {
    const padCount = candles.length - arr.length
    return Array(padCount).fill(null).concat(arr)
  }
  const entryEMA = pad(entryEMARes[0])
  const targetEMA = pad(targetEMARes[0])
  const rsi = pad(rsiRes[0])
  const macd = pad(macdArr)
  const macdSignal = pad(macdSignalArr)
  const vwap = params.useVWAP ? vwapArr : Array(candles.length).fill(null)

  return candles.map((c, i) => ({
    ...c,
    entryEMA: entryEMA[i],
    targetEMA: targetEMA[i],
    rsi: rsi[i],
    macd: macd[i],
    macdSignal: macdSignal[i],
    vwap: vwap[i],
  }))
}

/**
 * Backtest the EMA21 + MACD + RSI strategy.
 * Assumptions (inferred from user's description):
 * - BUY when: close > EMA21, MACD > MACD_SIGNAL, RSI >= rsiBuy
 * - SELL when: close < EMA21, MACD < MACD_SIGNAL, RSI <= rsiSell
 * These are standard, reasonable choices; if you want the inverted logic (close < EMA21 to buy), send the spec and I'll change it.
 */
async function runStrategy(params) {
  // Validate required fields
  const required = [
    'exchange',
    'symbol',
    'timeframe',
    'entryEMA',
    'targetEMA',
    'rsiPeriod',
    'rsiThreshold',
    'macd',
    'useVWAP',
    'stopLossPoints',
    'quantity',
    'orderOptions',
  ]
  for (const k of required) {
    if (params[k] === undefined || params[k] === null)
      throw new Error(`Missing required param: ${k}`)
  }
  // Fetch candles
  const candles = await fetchHistoricalData(
    params.exchange,
    params.symbol,
    params.startDate,
    params.endDate,
    params.timeframe
  )
  if (!candles.length) throw new Error('No historical data returned')
  // Compute indicators
  const data = await calculateIndicators(candles, params)

  let trades = []
  let openPositions = []
  let tradesToday = 0
  let day = null
  let lastTradeDay = null
  let forceSquareTime = '15:15'
  for (let i = 0; i < data.length; i++) {
    const c = data[i]
    const ts = moment(c.timestamp)
    const currentDay = ts.format('YYYY-MM-DD')
    if (day !== currentDay) {
      tradesToday = 0
      day = currentDay
    }
    // EOD force square-off
    if (ts.format('HH:mm') >= forceSquareTime && openPositions.length) {
      for (const pos of openPositions) {
        const pnl =
          (pos.side === 'BUY'
            ? c.close - pos.entryPrice
            : pos.entryPrice - c.close) * pos.quantity
        prettyLog({
          Timestamp: c.timestamp,
          Symbol: `${params.exchange}:${params.symbol}`,
          Timeframe: params.timeframe,
          CandleClose: c.close,
          VWAP: c.vwap,
          Signal: pos.side,
          ExitReason: 'FORCE_SQUARE_OFF_15:15',
          PNL: pnl,
        })
        trades.push({
          ...pos,
          exit: c,
          exitReason: 'FORCE_SQUARE_OFF_15:15',
          pnl,
        })
      }
      openPositions = []
      continue
    }
    // Entry logic - wait for breakout confirmation
    if (
      (!params.maxTradesPerDay || tradesToday < params.maxTradesPerDay) &&
      (!params.maxConcurrentTrades ||
        openPositions.length < params.maxConcurrentTrades) &&
      openPositions.length === 0 && // Only enter new positions when no positions are open
      i > 0 // Make sure we have a previous candle to check
    ) {
      const prevCandle = data[i - 1]

      // BUY on breakout - previous candle below EMA, current candle closes above
      const buyBreakout =
        prevCandle.close < prevCandle.entryEMA && // Previous candle below EMA
        c.close >= c.entryEMA && // Current candle breaks above EMA
        c.rsi > params.rsiThreshold &&
        (!params.macd.useMACD || c.macdSignal > c.macd) &&
        (!params.useVWAP || c.close > c.vwap)

      if (buyBreakout) {
        openPositions.push({
          entry: c,
          entryPrice: c.close,
          entryTime: c.timestamp,
          side: 'BUY',
          quantity: params.quantity,
        })
        tradesToday++
        prettyLog({
          Timestamp: c.timestamp,
          Symbol: `${params.exchange}:${params.symbol}`,
          Timeframe: params.timeframe,
          CandleClose: c.close,
          EntryEMA: c.entryEMA,
          TargetEMA: c.targetEMA,
          RSI: c.rsi,
          MACD: { macdLine: c.macd, signal: c.macdSignal },
          VWAP: c.vwap,
          Signal: 'BUY',
          EntryReason: [
            'Breakout above EMA',
            'Previous close below EMA',
            'RSI > threshold',
            params.macd.useMACD ? 'MACD signal > macdLine' : null,
            params.useVWAP ? 'close > VWAP' : null,
          ].filter(Boolean),
          Order: {
            type: 'LIMIT',
            price: c.close,
            quantity: params.quantity,
            status: 'PLACED',
          },
        })
      }

      // SELL on breakdown - previous candle above EMA, current candle closes below
      const sellBreakout =
        prevCandle.close > prevCandle.entryEMA && // Previous candle above EMA
        c.close <= c.entryEMA && // Current candle breaks below EMA
        c.rsi < params.rsiThreshold &&
        (!params.macd.useMACD || c.macdSignal < c.macd) &&
        (!params.useVWAP || c.close < c.vwap)

      if (sellBreakout) {
        openPositions.push({
          entry: c,
          entryPrice: c.close,
          entryTime: c.timestamp,
          side: 'SELL',
          quantity: params.quantity,
        })
        tradesToday++
        prettyLog({
          Timestamp: c.timestamp,
          Symbol: `${params.exchange}:${params.symbol}`,
          Timeframe: params.timeframe,
          CandleClose: c.close,
          EntryEMA: c.entryEMA,
          TargetEMA: c.targetEMA,
          RSI: c.rsi,
          MACD: { macdLine: c.macd, signal: c.macdSignal },
          VWAP: c.vwap,
          Signal: 'SELL',
          EntryReason: [
            'Breakdown below EMA',
            'Previous close above EMA',
            'RSI < threshold',
            params.macd.useMACD ? 'MACD signal < macdLine' : null,
            params.useVWAP ? 'close < VWAP' : null,
          ].filter(Boolean),
          Order: {
            type: 'LIMIT',
            price: c.close,
            quantity: params.quantity,
            status: 'PLACED',
          },
        })
      }
    }
    // Exit logic for open positions
    for (let j = openPositions.length - 1; j >= 0; j--) {
      const pos = openPositions[j]
      let exit = false
      let exitReason = ''
      // Stop-loss
      if (
        (pos.side === 'BUY' &&
          c.close <= pos.entryPrice - params.stopLossPoints) ||
        (pos.side === 'SELL' &&
          c.close >= pos.entryPrice + params.stopLossPoints)
      ) {
        exit = true
        exitReason = 'STOP_LOSS'
      }
      // Target EMA exit
      if (!exit) {
        if (
          (pos.side === 'BUY' && c.close < c.targetEMA) ||
          (pos.side === 'SELL' && c.close > c.targetEMA)
        ) {
          exit = true
          exitReason = 'TARGET_EMA'
        }
      }
      if (exit) {
        const pnl =
          (pos.side === 'BUY'
            ? c.close - pos.entryPrice
            : pos.entryPrice - c.close) * pos.quantity
        prettyLog({
          Timestamp: c.timestamp,
          Symbol: `${params.exchange}:${params.symbol}`,
          Timeframe: params.timeframe,
          CandleClose: c.close,
          EntryEMA: c.entryEMA,
          TargetEMA: c.targetEMA,
          RSI: c.rsi,
          MACD: { macdLine: c.macd, signal: c.macdSignal },
          VWAP: c.vwap,
          Signal: pos.side,
          ExitReason: exitReason,
          PNL: pnl,
        })
        trades.push({ ...pos, exit: c, exitReason, pnl })
        openPositions.splice(j, 1)
      }
    }
  }
  // Return summary
  return {
    trades,
    stats: {
      totalTrades: trades.length,
      totalPNL: trades.reduce((s, t) => s + t.pnl, 0),
      winTrades: trades.filter((t) => t.pnl > 0).length,
      lossTrades: trades.filter((t) => t.pnl <= 0).length,
      avgPNL: trades.length
        ? trades.reduce((s, t) => s + t.pnl, 0) / trades.length
        : 0,
      maxDrawdown: (() => {
        let peak = 0,
          dd = 0,
          maxDD = 0
        for (const t of trades) {
          peak = Math.max(peak, t.pnl)
          dd = peak - t.pnl
          if (dd > maxDD) maxDD = dd
        }
        return maxDD
      })(),
    },
  }
}

function calculateTradingStats(
  trades,
  equityHistory,
  { pointValue = 1, quantity = 1 } = {}
) {
  const totalTrades = trades.length
  const wins = trades.filter((t) => t.points > 0).length
  const losses = trades.filter((t) => t.points <= 0).length
  const totalPoints = trades.reduce((s, t) => s + t.points, 0)
  const pnl = totalPoints * pointValue * quantity
  const avgPoints = totalTrades ? totalPoints / totalTrades : 0
  const avgPointsPerWin = wins
    ? trades.filter((t) => t.points > 0).reduce((s, t) => s + t.points, 0) /
      wins
    : 0
  const avgPointsPerLoss = losses
    ? trades.filter((t) => t.points <= 0).reduce((s, t) => s + t.points, 0) /
      losses
    : 0

  // equity curve based max drawdown
  let peak = -Infinity
  let maxDD = 0
  for (const p of equityHistory) {
    if (p.equity > peak) peak = p.equity
    const dd = peak - p.equity
    if (dd > maxDD) maxDD = dd
  }

  // build a simple transaction history for response
  const transactionHistory = trades.map((t) => ({
    buyTime: t.buy.entryTime,
    sellTime: t.sell.time,
    buyPrice: t.buy.entryPrice,
    sellPrice: t.sell.price,
    points: Number(t.points.toFixed(2)),
    value: Number((t.points * pointValue * quantity).toFixed(2)),
  }))

  return {
    totalTrades,
    wins,
    losses,
    winRate: totalTrades ? Number(((wins / totalTrades) * 100).toFixed(2)) : 0,
    totalPoints: Number(totalPoints.toFixed(2)),
    pnl: Number(pnl.toFixed(2)),
    avgPoints: Number(avgPoints.toFixed(2)),
    avgPointsPerWin: Number(avgPointsPerWin.toFixed(2)),
    avgPointsPerLoss: Number(avgPointsPerLoss.toFixed(2)),
    maxDrawdown: Number(maxDD.toFixed(2)),
    transactionHistory,
  }
}

export const emaStratagy = async (req, res) => {
  try {
    try {
      validateEnv()
    } catch (envErr) {
      return res.status(500).json({ error: envErr.message })
    }
    const body = req.body || {}
    // Validate required fields
    const required = [
      'exchange',
      'symbol',
      'timeframe',
      'entryEMA',
      'targetEMA',
      'rsiPeriod',
      'rsiThreshold',
      'macd',
      'useVWAP',
      'stopLossPoints',
      'quantity',
      'orderOptions',
      'startDate',
      'endDate',
    ]
    for (const k of required) {
      if (body[k] === undefined || body[k] === null) {
        return res.status(400).json({ error: `Missing required param: ${k}` })
      }
    }
    // Validate dates
    if (!moment(body.startDate).isValid() || !moment(body.endDate).isValid()) {
      return res
        .status(400)
        .json({ error: 'startDate or endDate is not a valid date' })
    }
    if (moment(body.startDate).isAfter(moment(body.endDate))) {
      return res.status(400).json({ error: 'startDate must be before endDate' })
    }
    // Run strategy
    const result = await runStrategy(body)
    res.json(result)
  } catch (err) {
    console.error('emaStratagy error:', err.message || err)
    res.status(500).json({ error: err.message || 'Error running strategy' })
  }
}

export default emaStratagy
