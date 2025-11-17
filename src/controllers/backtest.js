import tulind from 'tulind'
import moment from 'moment'
import { SmartAPI } from 'smartapi-javascript'

// Initialize Angel One SmartAPI client

const smart_api = new SmartAPI({
  api_key: process.env.BROKER_API_KEY,
  access_token: process.env.ANGEL_ACCESS_TOKEN,
  refresh_token: process.env.ANGEL_ACCESS_REFRESH_TOKEN,
})

function resampleCandles(candles, targetTimeframe) {
  const resampledCandles = []

  // Sort candles by timestamp first
  candles.sort(
    (a, b) => moment(a.timestamp).valueOf() - moment(b.timestamp).valueOf()
  )

  let currentGroup = []
  let currentTimestamp = null

  for (const candle of candles) {
    const candleTime = moment(candle.timestamp)
    const timeGroup = candleTime
      .clone()
      .startOf('day')
      .add(
        Math.floor(candleTime.minutes() / targetTimeframe) * targetTimeframe,
        'minutes'
      )
      .add(candleTime.hours(), 'hours')

    // If this is a new time group
    if (!currentTimestamp || !timeGroup.isSame(currentTimestamp)) {
      // Process previous group if exists
      if (currentGroup.length > 0) {
        resampledCandles.push({
          timestamp: currentTimestamp.format('YYYY-MM-DD HH:mm:ss'),
          open: currentGroup[0].open,
          high: Math.max(...currentGroup.map((c) => c.high)),
          low: Math.min(...currentGroup.map((c) => c.low)),
          close: currentGroup[currentGroup.length - 1].close,
          volume: currentGroup.reduce((sum, c) => sum + c.volume, 0),
        })
      }

      // Start new group
      currentGroup = [candle]
      currentTimestamp = timeGroup
    } else {
      // Add to current group
      currentGroup.push(candle)
    }
  }

  // Process the last group
  if (currentGroup.length > 0) {
    resampledCandles.push({
      timestamp: currentTimestamp.format('YYYY-MM-DD HH:mm:ss'),
      open: currentGroup[0].open,
      high: Math.max(...currentGroup.map((c) => c.high)),
      low: Math.min(...currentGroup.map((c) => c.low)),
      close: currentGroup[currentGroup.length - 1].close,
      volume: currentGroup.reduce((sum, c) => sum + c.volume, 0),
    })
  }

  return resampledCandles
}

function validatePayload(payload) {
  const required = [
    'instrument',
    'candle_timeframe',
    'rsi_length',
    'rsi_buy_level',
    'rsi_sell_level',
    'ema1_length',
    'ema2_length',
    'target_points',
    'stoploss_points',
    'from_date',
    'to_date',
  ]

  const missing = required.filter((field) => !payload[field])
  if (missing.length) {
    throw new Error(`Missing required fields: ${missing.join(', ')}`)
  }

  // Validate dates
  const fromDate = moment(payload.from_date)
  const toDate = moment(payload.to_date)

  if (!fromDate.isValid() || !toDate.isValid()) {
    throw new Error('Invalid date format. Use YYYY-MM-DD')
  }

  if (fromDate.isAfter(toDate)) {
    throw new Error('from_date must be before to_date')
  }

  // Validate numeric fields
  const numericFields = [
    'candle_timeframe',
    'rsi_length',
    'rsi_buy_level',
    'rsi_sell_level',
    'ema1_length',
    'ema2_length',
    'target_points',
    'stoploss_points',
  ]

  numericFields.forEach((field) => {
    if (
      field !== 'candle_timeframe' &&
      (typeof payload[field] !== 'number' || payload[field] <= 0)
    ) {
      throw new Error(`${field} must be a positive number`)
    }
  })

  // If MACD is enabled, validate MACD parameters
  if (payload.macd_enabled) {
    // Validate primary MACD parameters
    ;['macd_fast', 'macd_slow', 'macd_signal'].forEach((field) => {
      if (typeof payload[field] !== 'number' || payload[field] <= 0) {
        throw new Error(
          `${field} must be a positive number when MACD is enabled`
        )
      }
    })

    if (payload.macd_fast >= payload.macd_slow) {
      throw new Error('macd_fast period must be less than macd_slow period')
    }

    // If MACD_2 is enabled, validate its parameters
    if (payload.macd_2_timeframe) {
      // Validate MACD_2 timeframe

      // Validate MACD_2 specific parameters
      ;['macd_2_fast', 'macd_2_slow', 'macd_2_signal'].forEach((field) => {
        if (typeof payload[field] !== 'number' || payload[field] <= 0) {
          throw new Error(
            `${field} must be a positive number when MACD_2 is enabled`
          )
        }
      })

      if (payload.macd_2_fast >= payload.macd_2_slow) {
        throw new Error(
          'macd_2_fast period must be less than macd_2_slow period'
        )
      }
    }
  }

  return true
}

function calculateWarmupPeriod(params) {
  // RSI needs rsi_length periods
  let warmup = params.rsi_length

  // EMA needs roughly 2.5 times the period for proper convergence
  warmup = Math.max(warmup, Math.ceil(2.5 * params.ema1_length))
  warmup = Math.max(warmup, Math.ceil(2.5 * params.ema2_length))

  // MACD needs the longer of fast/slow periods plus signal
  if (params.macd_enabled) {
    warmup = Math.max(warmup, params.macd_slow + params.macd_signal)
  }

  // Add extra buffer and convert to days based on candle timeframe
  warmup = Math.ceil(warmup * 1.5) // 50% extra buffer for safety
  return warmup
}

function getDateChunks(fromDate, toDate, params) {
  const chunks = []
  const warmupCandles = calculateWarmupPeriod(params)
  const candlesPerDay = Math.floor((6 * 60) / params.candle_timeframe) // ~6 hours trading day
  const warmupDays = Math.ceil(warmupCandles / candlesPerDay)

  // Adjust start date to include warmup period
  // fromDate is expected to already include any warmup adjustment.
  // Do NOT subtract warmupDays here to avoid double-adjusting the range.
  let currentFrom = moment(fromDate)
  const end = moment(toDate)

  // Define limits based on timeframe
  let daysPerChunk = 100 // Default for 5-min
  if (params.candle_timeframe === 1) daysPerChunk = 30 // 1-min has stricter limits

  while (currentFrom.isBefore(end)) {
    const chunkEnd = moment.min(
      moment(currentFrom).add(daysPerChunk - 1, 'days'),
      end
    )

    chunks.push({
      fromDate: currentFrom.format('YYYY-MM-DD'),
      toDate: chunkEnd.format('YYYY-MM-DD'),
      // Mark as warmup if this chunk's start is before the original (unadjusted) fromDate
      isWarmup: currentFrom.isBefore(fromDate),
    })

    currentFrom = moment(chunkEnd).add(1, 'days')
  }

  return chunks
}

async function fetchHistoricalData(params) {
  // Ensure we get at least 50 candles plus indicator periods for proper warmup
  const minimumWarmupCandles = 50
  const extraCandlesNeeded = Math.max(
    minimumWarmupCandles + params.rsi_length, // Minimum 50 candles plus RSI period
    Math.ceil(2.5 * params.ema1_length) + minimumWarmupCandles,
    Math.ceil(2.5 * params.ema2_length) + minimumWarmupCandles,
    params.macd_enabled
      ? (params.macd_slow + params.macd_signal) * 2 + minimumWarmupCandles
      : 0
  )

  // Calculate days needed for warmup (6 hours per trading day)
  const candlesPerDay = Math.floor((6 * 60) / params.candle_timeframe_number) // ~6 hours trading day
  const extraDays = Math.ceil(extraCandlesNeeded / candlesPerDay) + 5 // Add 2 days for safety

  // Adjust start date to include warmup period
  const adjustedStartDate = moment(params.from_date)
    .subtract(extraDays, 'days')
    .format('YYYY-MM-DD')
  console.log(
    `Original start date: ${params.from_date}, Adjusted for warmup: ${adjustedStartDate}`
  )
  console.log(
    `Extra candles needed: ${extraCandlesNeeded}, Extra days: ${extraDays}`
  )

  const chunks = getDateChunks(adjustedStartDate, params.to_date, params)
  let allCandles = []

  for (const chunk of chunks) {
    try {
      console.log(
        `----------------Fetching chunk: ${chunk.fromDate} to ${chunk.toDate}`
      )
      const response = await smart_api.getCandleData({
        exchange: 'NSE',
        symboltoken: params.instrument,
        interval: `${params.candle_timeframe}`,
        fromdate: `${chunk.fromDate} 09:15`,
        todate: `${chunk.toDate} 15:30`,
      })

      if (response?.data) {
        const candles = response.data.map((c) => ({
          timestamp: moment(c[0]).format('YYYY-MM-DD HH:mm:ss'),
          open: Number(c[1]),
          high: Number(c[2]),
          low: Number(c[3]),
          close: Number(c[4]),
          volume: Number(c[5]),
        }))

        allCandles = [...allCandles, ...candles]
      }
    } catch (err) {
      console.error(
        `Error fetching data for chunk ${chunk.fromDate} to ${chunk.toDate}:`,
        err.message
      )
    }

    // Rate limiting - wait between chunks
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }

  // Log first/last timestamps fetched for verification
  if (allCandles.length) {
    // console.log(`First fetched candle: ${allCandles[0].timestamp}`)
    // console.log(
    //   `Last fetched candle: ${allCandles[allCandles.length - 1].timestamp}`
    // )
    // console.log(`Total fetched candles: ${allCandles.length}`)
  }
  return allCandles
}

async function calculateIndicators(candles, params) {
  if (!candles.length) return []

  // Sort candles by timestamp first to ensure correct order
  candles.sort(
    (a, b) => moment(a.timestamp).valueOf() - moment(b.timestamp).valueOf()
  )

  const closes = candles.map((c) => c.close)
  // console.log({ length: closes.length, closes })

  // Calculate RSI
  let rsi = await new Promise((resolve, reject) => {
    tulind.indicators.rsi.indicator(
      [closes],
      [params.rsi_length],
      (err, results) => {
        if (err) return reject(err)
        resolve(results)
      }
    )
  })

  // Calculate EMAs
  const [ema1Result, ema2Result] = await Promise.all([
    new Promise((resolve, reject) => {
      tulind.indicators.ema.indicator(
        [closes],
        [params.ema1_length],
        (err, results) => {
          if (err) return reject(err)
          resolve(results)
        }
      )
    }),
    new Promise((resolve, reject) => {
      tulind.indicators.ema.indicator(
        [closes],
        [params.ema2_length],
        (err, results) => {
          if (err) return reject(err)
          resolve(results)
        }
      )
    }),
  ])

  // Calculate MACD if enabled
  let macd = [],
    macdSignal = [],
    macdHistogram = []
  if (params.macd_enabled) {
    const macdRes = await new Promise((resolve, reject) => {
      tulind.indicators.macd.indicator(
        [closes],
        [params.macd_fast, params.macd_slow, params.macd_signal],
        (err, results) => {
          if (err) return reject(err)
          resolve(results)
        }
      )
    })
    macd = macdRes[0]
    macdSignal = macdRes[1]
    macdHistogram = macdRes[2]
  }

  // Now align and slice outputs to only return candles AFTER the requested start date
  const startDate = params.from_date

  // Keep a copy of original lengths
  const rsiPrevLen = rsi[0].length
  const ema1PrevLen = ema1Result[0].length
  const ema2PrevLen = ema2Result[0].length
  const macdPrevLen = macd.length

  // Filter candles to only those after the start date (use strict > like RsiEma.js)
  const postStartCandles = candles.filter((d) =>
    moment(d.timestamp).isAfter(moment(startDate))
  )

  // Slice indicator arrays to match postStartCandles length
  const startSliceRsi = Math.max(0, rsiPrevLen - postStartCandles.length)
  const startSliceEma1 = Math.max(0, ema1PrevLen - postStartCandles.length)
  const startSliceEma2 = Math.max(0, ema2PrevLen - postStartCandles.length)
  const startSliceMacd = Math.max(0, macdPrevLen - postStartCandles.length)

  const slicedRsi = rsi[0].slice(startSliceRsi)
  const slicedEma1 = ema1Result[0].slice(startSliceEma1)
  const slicedEma2 = ema2Result[0].slice(startSliceEma2)
  const slicedMacd = params.macd_enabled ? macd.slice(startSliceMacd) : []
  const slicedMacdSignal = params.macd_enabled
    ? macdSignal.slice(startSliceMacd)
    : []
  const slicedMacdHist = params.macd_enabled
    ? macdHistogram.slice(startSliceMacd)
    : []

  // Map sliced results onto the post-start candles
  const candleData = postStartCandles.map((c, idx) => ({
    ...c,
    rsi: slicedRsi[idx] || null,
    ema1: slicedEma1[idx] || null,
    ema2: slicedEma2[idx] || null,
    macd: params.macd_enabled ? slicedMacd[idx] || null : null,
    macdSignal: params.macd_enabled ? slicedMacdSignal[idx] || null : null,
    macdHistogram: params.macd_enabled ? slicedMacdHist[idx] || null : null,
  }))

  return candleData
}

function checkEntryConditions(currentCandle, prevCandle, params, side = 'BUY') {
  const time = moment(currentCandle.timestamp)
  // console.log(currentCandle)

  if (time.format('HH:mm') === '09:15' || time.format('HH:mm') >= '15:00') {
    return false
  }

  if (!prevCandle) return false

  // RSI_2 check
  const rsi2 = currentCandle.rsi2
  const rsi2Buy =
    typeof params.rsi2_buy_level === 'number' ? params.rsi2_buy_level : null
  const rsi2Sell =
    typeof params.rsi2_sell_level === 'number' ? params.rsi2_sell_level : null

  if (side === 'BUY') {
    return (
      currentCandle.rsi > params.rsi_buy_level &&
      prevCandle.rsi < params.rsi_buy_level &&
      currentCandle.close > currentCandle.ema1 &&
      currentCandle.close > currentCandle.ema2 &&
      (rsi2Buy === null || (rsi2 !== null && rsi2 >= rsi2Buy)) &&
      // (!params.vwap_timeframe || currentCandle.close > currentCandle.vwap) &&
      // Primary MACD check
      (!params.macd_enabled || currentCandle.macdSignal < currentCandle.macd) &&
      // MACD_2 check (independent of primary MACD)
      (!params.macd_2_timeframe ||
        (currentCandle.macd2 !== null &&
          currentCandle.macd2Signal !== null &&
          currentCandle.macd2Signal < currentCandle.macd2))
    )
  } else {
    // sell
    return (
      currentCandle.rsi < params.rsi_sell_level &&
      prevCandle.rsi > params.rsi_sell_level &&
      currentCandle.close < currentCandle.ema1 &&
      currentCandle.close < currentCandle.ema2 &&
      (rsi2Sell === null || (rsi2 !== null && rsi2 <= rsi2Sell)) &&
      // (!params.vwap_timeframe || currentCandle.close < currentCandle.vwap) &&
      // Primary MACD check
      (!params.macd_enabled || currentCandle.macdSignal > currentCandle.macd) &&
      // MACD_2 check (independent of primary MACD)
      (!params.macd_2_timeframe ||
        (currentCandle.macd2 !== null &&
          currentCandle.macd2Signal !== null &&
          currentCandle.macd2Signal > currentCandle.macd2))
    )
  }
}

/**
 * Runs the backtest simulation
 */
async function runBacktest(candles, params) {
  const trades = []
  let currentPosition = null
  let equity = []
  let currentEquity = 0

  for (let i = 1; i < candles.length; i++) {
    const currentCandle = candles[i]
    const prevCandle = candles[i - 1]
    const time = moment(currentCandle.timestamp)

    // Handle existing position
    if (currentPosition) {
      // Check for exits using intra-candle high/low
      let exitReason = null
      let exitPrice = null

      // Force exit at 15:10 uses close price
      if (time.format('HH:mm') === '15:10') {
        exitReason = 'FORCED_EXIT'
        exitPrice = currentCandle.close
      } else if (currentPosition.side === 'BUY') {
        const entry = currentPosition.entryPrice
        const targetLevel = entry + params.target_points
        const stopLevel = entry - params.stoploss_points

        const hitTarget = currentCandle.high >= targetLevel
        const hitStop = currentCandle.low <= stopLevel

        if (hitTarget && hitStop) {
          // If both hit, use open-price heuristic to decide which happened first
          if (currentCandle.open >= entry) {
            exitReason = 'TARGET'
            exitPrice = targetLevel
          } else {
            exitReason = 'STOPLOSS'
            exitPrice = stopLevel
          }
        } else if (hitTarget) {
          exitReason = 'TARGET'
          exitPrice = targetLevel
        } else if (hitStop) {
          exitReason = 'STOPLOSS'
          exitPrice = stopLevel
        }
      } else {
        // SELL position
        const entry = currentPosition.entryPrice
        const targetLevel = entry - params.target_points
        const stopLevel = entry + params.stoploss_points

        const hitTarget = currentCandle.low <= targetLevel
        const hitStop = currentCandle.high >= stopLevel

        if (hitTarget && hitStop) {
          // If both hit, use open-price heuristic
          if (currentCandle.open <= entry) {
            exitReason = 'TARGET'
            exitPrice = targetLevel
          } else {
            exitReason = 'STOPLOSS'
            exitPrice = stopLevel
          }
        } else if (hitTarget) {
          exitReason = 'TARGET'
          exitPrice = targetLevel
        } else if (hitStop) {
          exitReason = 'STOPLOSS'
          exitPrice = stopLevel
        }
      }

      if (exitReason) {
        // Calculate pnl based on exitPrice (if set) or close as fallback
        const finalExitPrice =
          exitPrice != null ? exitPrice : currentCandle.close
        const pnl =
          currentPosition.side === 'BUY'
            ? finalExitPrice - currentPosition.entryPrice
            : currentPosition.entryPrice - finalExitPrice

        trades.push({
          ...currentPosition,
          exitPrice: finalExitPrice,
          exitTime: currentCandle.timestamp,
          pnl,
          exitReason,
        })
        currentPosition = null
        currentEquity += pnl
      }
    }
    // Look for new entry if no position
    else {
      // Check buy conditions
      if (checkEntryConditions(currentCandle, prevCandle, params, 'BUY')) {
        currentPosition = {
          entryPrice: currentCandle.close,
          entryTime: currentCandle.timestamp,
          side: 'BUY',
          indicators: {
            rsi: currentCandle.rsi,
            rsi2: currentCandle.rsi2,
            ema1: currentCandle.ema1,
            ema2: currentCandle.ema2,
            vwap: currentCandle.vwap,
            // Primary MACD
            macd: currentCandle.macd,
            macdSignal: currentCandle.macdSignal,
            macdHistogram: currentCandle.macdHistogram,
            // Secondary MACD (MACD_2)
            macd2: currentCandle.macd2,
            macd2Signal: currentCandle.macd2Signal,
            macd2Histogram: currentCandle.macd2Histogram,
          },
        }
      }
      // Check sell conditions
      else if (
        checkEntryConditions(currentCandle, prevCandle, params, 'SELL')
      ) {
        currentPosition = {
          entryPrice: currentCandle.close,
          entryTime: currentCandle.timestamp,
          side: 'SELL',
          indicators: {
            rsi: currentCandle.rsi,
            rsi2: currentCandle.rsi2,
            ema1: currentCandle.ema1,
            ema2: currentCandle.ema2,
            vwap: currentCandle.vwap,
            // Primary MACD
            macd: currentCandle.macd,
            macdSignal: currentCandle.macdSignal,
            macdHistogram: currentCandle.macdHistogram,
            // Secondary MACD (MACD_2)
            macd2: currentCandle.macd2,
            macd2Signal: currentCandle.macd2Signal,
            macd2Histogram: currentCandle.macd2Histogram,
          },
        }
      }
    }

    // Track equity curve
    equity.push({
      timestamp: currentCandle.timestamp,
      equity: currentEquity,
    })
  }

  return generateBacktestSummary(trades, equity, params)
}

/**
 * Generates final backtest summary and statistics
 */
function generateBacktestSummary(trades, equity, params) {
  const winningTrades = trades.filter((t) => t.pnl > 0)
  const losingTrades = trades.filter((t) => t.pnl <= 0)

  // Calculate max drawdown
  let peak = -Infinity
  let maxDD = 0
  for (const point of equity) {
    if (point.equity > peak) peak = point.equity
    const dd = peak - point.equity
    if (dd > maxDD) maxDD = dd
  }

  // Calculate average trade duration
  const durations = trades.map((t) =>
    moment(t.exitTime).diff(moment(t.entryTime), 'minutes')
  )
  const avgDuration = durations.reduce((a, b) => a + b, 0) / trades.length

  return {
    summary: {
      totalTrades: trades.length,
      winningTrades: winningTrades.length,
      losingTrades: losingTrades.length,
      winRate: ((winningTrades.length / trades.length) * 100).toFixed(2) + '%',
      averagePnL: trades.reduce((a, b) => a + b.pnl, 0) / trades.length,
      averageWinningTrade:
        winningTrades.reduce((a, b) => a + b.pnl, 0) / winningTrades.length,
      averageLosingTrade:
        losingTrades.reduce((a, b) => a + b.pnl, 0) / losingTrades.length,
      largestWin: Math.max(...trades.map((t) => t.pnl)),
      largestLoss: Math.min(...trades.map((t) => t.pnl)),
      maxDrawdown: maxDD,
      averageDurationMinutes: avgDuration,
      profitFactor: Math.abs(
        winningTrades.reduce((a, b) => a + b.pnl, 0) /
          losingTrades.reduce((a, b) => a + b.pnl, 0)
      ).toFixed(2),
    },
    trades: trades.map((t) => ({
      ...t,
      pnlPercent: ((t.pnl / t.entryPrice) * 100).toFixed(2) + '%',
    })),
    // equity: equity,
    // parameters: params,
  }
}

/**
 * Main controller function for the backtesting endpoint
 */
export const runBacktestStrategy = async (req, res) => {
  try {
    // Validate input payload
    validatePayload(req.body)

    // Store original date range
    const originalStartDate = req.body.from_date

    // Fetch historical data (includes warmup period)
    const allCandles = await fetchHistoricalData(req.body)
    if (!allCandles.length) {
      throw new Error('Token Error or No historical data available')
    }

    // Fetch RSI_2 timeframe candles and calculate RSI_2
    const rsi2Params = {
      ...req.body,
      candle_timeframe: req.body.rsi2_timeframe,
      rsi_length: req.body.rsi2_length,
    }
    const rsi2Candles = await fetchHistoricalData(rsi2Params)
    let rsi2Values = []
    let rsi2Timestamps = []
    if (rsi2Candles.length) {
      // Calculate RSI_2
      const rsi2Closes = rsi2Candles.map((c) => c.close)
      const rsi2Res = await new Promise((resolve, reject) => {
        tulind.indicators.rsi.indicator(
          [rsi2Closes],
          [req.body.rsi2_length],
          (err, results) => {
            if (err) return reject(err)
            resolve(results)
          }
        )
      })
      // Slice to match post-start candles
      const rsi2StartDate = req.body.from_date
      const rsi2PostCandles = rsi2Candles.filter((d) =>
        moment(d.timestamp).isAfter(moment(rsi2StartDate))
      )
      const rsi2PrevLen = rsi2Res[0].length
      const rsi2PostLen = rsi2PostCandles.length
      const rsi2SliceIdx = Math.max(0, rsi2PrevLen - rsi2PostLen)
      rsi2Values = rsi2Res[0].slice(rsi2SliceIdx)
      rsi2Timestamps = rsi2PostCandles.map((c) => c.timestamp)
    }

    // Fetch MACD_2 timeframe candles and calculate MACD_2 if enabled
    let macd2Values = []
    let macd2Signal = []
    let macd2Histogram = []
    let macd2Timestamps = []

    if (req.body.macd_enabled && req.body.macd_2_timeframe) {
      const macd2Params = {
        ...req.body,
        candle_timeframe: req.body.macd_2_timeframe,
      }
      const macd2Candles = await fetchHistoricalData(macd2Params)

      if (macd2Candles.length) {
        // Calculate MACD_2 with its own parameters
        const macd2Closes = macd2Candles.map((c) => c.close)
        const macd2Res = await new Promise((resolve, reject) => {
          tulind.indicators.macd.indicator(
            [macd2Closes],
            [
              req.body.macd_2_fast,
              req.body.macd_2_slow,
              req.body.macd_2_signal,
            ],
            (err, results) => {
              if (err) return reject(err)
              resolve(results)
            }
          )
        })

        // Slice to match post-start candles
        const macd2StartDate = req.body.from_date
        const macd2PostCandles = macd2Candles.filter((d) =>
          moment(d.timestamp).isAfter(moment(macd2StartDate))
        )
        const macd2PrevLen = macd2Res[0].length
        const macd2PostLen = macd2PostCandles.length
        const macd2SliceIdx = Math.max(0, macd2PrevLen - macd2PostLen)

        macd2Values = macd2Res[0].slice(macd2SliceIdx)
        macd2Signal = macd2Res[1].slice(macd2SliceIdx)
        macd2Histogram = macd2Res[2].slice(macd2SliceIdx)
        macd2Timestamps = macd2PostCandles.map((c) => c.timestamp)
      }
    }

    // Calculate indicators using full fetched data; function returns only candles after start date (post-start)
    const processedCandles = await calculateIndicators(allCandles, req.body)
    const backtestCandles = processedCandles

    // Map each main candle to the latest available rsi2 and macd2 values (bucket mapping)
    function getIndicatorForCandle(ts, timestamps, values) {
      if (!timestamps.length) return null
      // Find the latest candle at or before ts
      let idx = -1
      for (let i = timestamps.length - 1; i >= 0; i--) {
        if (moment(timestamps[i]).isSameOrBefore(moment(ts))) {
          idx = i
          break
        }
      }
      return idx >= 0 ? values[idx] : null
    }

    // Attach RSI_2 and MACD_2 to each backtest candle
    backtestCandles.forEach((c) => {
      // Attach RSI_2
      c.rsi2 = getIndicatorForCandle(c.timestamp, rsi2Timestamps, rsi2Values)

      // Attach MACD_2 if enabled
      if (req.body.macd_enabled && req.body.macd_2_timeframe) {
        c.macd2 = getIndicatorForCandle(
          c.timestamp,
          macd2Timestamps,
          macd2Values
        )
        c.macd2Signal = getIndicatorForCandle(
          c.timestamp,
          macd2Timestamps,
          macd2Signal
        )
        c.macd2Histogram = getIndicatorForCandle(
          c.timestamp,
          macd2Timestamps,
          macd2Histogram
        )
      }
    })

    // Count how many warmup candles we fetched before the start date
    const warmupCount = allCandles.filter((c) =>
      moment(c.timestamp).isBefore(originalStartDate, 'day')
    ).length

    if (warmupCount < 50) {
      console.warn(
        `Warning: Only ${warmupCount} warmup candles available, recommended minimum is 50`
      )
    }

    // Verify RSI and EMA values
    if (backtestCandles.length > 0) {
      console.log(`\n=== Indicator Verification ===`)
      console.log(`First 5 candles in backtest period:`)
      backtestCandles.slice(0, 5).forEach((candle) => {
        console.log(
          `${candle.timestamp}: Close = ${candle.close}` +
            `, RSI = ${candle.rsi?.toFixed(2) || 'N/A'}` +
            `, EMA-9 = ${candle.ema1?.toFixed(2) || 'N/A'}` +
            `, EMA-21 = ${candle.ema2?.toFixed(2) || 'N/A'}` +
            `, RSI_2 = ${candle.rsi2?.toFixed(2) || 'N/A'}` +
            (req.body.macd_enabled
              ? `, MACD_2 = ${candle.macd2?.toFixed(2) || 'N/A'}` +
                `, MACD_2_Signal = ${candle.macd2Signal?.toFixed(2) || 'N/A'}` +
                `, MACD_2_Hist = ${candle.macd2Histogram?.toFixed(2) || 'N/A'}`
              : '')
        )
      })
    }

    // Run backtest on the filtered data
    const results = await runBacktest(backtestCandles, req.body)

    res.json(results)
  } catch (error) {
    console.error('Backtest error:', error)
    res.status(400).json({
      error: error.message || 'Error running backtest',
    })
  }
}

export default runBacktestStrategy
