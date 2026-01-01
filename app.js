// const API = require('indian-stock-exchange');
import express from 'express'
import http from 'http'
import { Server as IOServer } from 'socket.io'
import cors from 'cors'
import models from './src/models/index.js'
import fetchAndStoreData from './src/utils/fetchHistoricalData.js'
import bodyParser from 'body-parser'
import { RSI, EMA, MACD } from 'technicalindicators'
import {
  fetchNiftyDataHandler,
  createNiftyDataHandler,
  fetchNiftyData,
  createNiftyData,
} from './src/controllers/niftyController.js'
// import calculateRSI from './src/utils/generateRSI.js'

// RSI calculation using technicalindicators
function calculateRSISimple(closes, period = 14) {
  if (closes.length < period + 1) {
    return null;
  }

  try {
    const rsiArray = RSI.calculate({ period, values: closes });
    return rsiArray[rsiArray.length - 1]; // Return the latest RSI value
  } catch (err) {
    console.error('Error calculating RSI:', err.message);
    return null;
  }
}

// EMA calculation using technicalindicators
function calculateEMA(closes, period) {
  if (closes.length < period) {
    return null;
  }

  try {
    const emaArray = EMA.calculate({ period, values: closes });
    return emaArray[emaArray.length - 1]; // Return the latest EMA value
  } catch (err) {
    console.error('Error calculating EMA:', err.message);
    return null;
  }
}

// MACD calculation using technicalindicators (6, 13, 5)
function calculateMACD(closes) {
  if (closes.length < 13) {
    return null;
  }

  try {
    const macdArray = MACD.calculate({
      values: closes,
      fastPeriod: 6,
      slowPeriod: 13,
      signalPeriod: 5
    });
    const latest = macdArray[macdArray.length - 1];
    return {
      macd: latest.MACD,
      signal: latest.signal,
      histogram: latest.histogram
    };
  } catch (err) {
    console.error('Error calculating MACD:', err.message);
    return null;
  }
}

const app = express()

// Enable CORS for all routes
app.use(cors({
  origin: true, // Allow all origins for development
  credentials: true
}))

app.use(bodyParser.urlencoded({ extended: false }))
app.use(bodyParser.json())

models.sequelize.sync({}).then(() => {
  // create HTTP server and socket.io for realtime POC
  const server = http.createServer(app)
  const io = new IOServer(server, { cors: { origin: '*' } })

  // in-memory cache per script+timeframe to avoid heavy DB scans on each tick
  const cache = new Map()
  const DEFAULT_CACHE_LIMIT = 500

  async function ensureCacheLoaded(script, timeframe) {
    const key = `${script}_${timeframe}`
    if (cache.has(key)) return cache.get(key)
    // load most recent rows once (DESC) and reverse for chronological order
    const rows = await fetchNiftyData({ script, timeframe, limit: DEFAULT_CACHE_LIMIT, order: 'DESC' })
    const chronological = rows.slice().reverse()
    const arr = chronological.map((r) => ({
      timestamp: r.timestamp,
      close: r.close,
      open: r.open,
      high: r.high,
      low: r.low,
      indicators: r.indicators || null,
    }))
    const entry = { arr }
    cache.set(key, entry)
    return entry
  }

  io.on('connection', (socket) => {
    console.info('Realtime client connected', socket.id)
    socket.on('disconnect', () => {
      console.info('Realtime client disconnected', socket.id)
    })
  })

  // Start listening
  server.listen(process.env.PORT || 8080, () => {
    console.info(`🚀 Server ready at http://localhost:${process.env.PORT || 8080}`)
  })

  // Realtime REST endpoint for external data provider (POC)
  // Accepts payload:
  // { timestamp, script, timeframe, open, high, low, close, volume, rsi }
  app.post('/api/realtime', async (req, res) => {
    try {
      const payload = req.body || {}
      const { timestamp, script, timeframe, close, rsi: providedRsi, ema9: providedEma9, ema21: providedEma21, macd: providedMacd } = payload
      if (!script || !timeframe || typeof close === 'undefined') {
        return res.status(400).json({ error: 'Missing required fields: script, timeframe, close' })
      }

      const key = `${script}_${timeframe}`
      const entry = await ensureCacheLoaded(script, timeframe)

      // push new candle into in-memory cache
      const item = {
        timestamp: timestamp || new Date().toISOString(),
        close: close,
        open: payload.open,
        high: payload.high,
        low: payload.low,
        indicators: null,
      }
      entry.arr.push(item)
      if (entry.arr.length > DEFAULT_CACHE_LIMIT) entry.arr.shift()

      let lastRsi = providedRsi || null
      let ema9 = providedEma9 || null
      let ema21 = providedEma21 || null
      let macdData = providedMacd || null

      // Only compute indicators if not provided
      const needCalculation = (
        (typeof providedRsi === 'undefined' || providedRsi === null) ||
        (typeof providedEma9 === 'undefined' || providedEma9 === null) ||
        (typeof providedEma21 === 'undefined' || providedEma21 === null) ||
        (typeof providedMacd === 'undefined' || providedMacd === null)
      )

      if (needCalculation) {
        // compute RSI using existing util (uses tulind) with fallback
        const closesArray = entry.arr.map((c) => Number(c.close || 0))
        try {
          const period = 14
          // Allow RSI calculation with minimum data points, but use shorter period if needed
          const minDataPoints = Math.min(period + 1, closesArray.length)
          const effectivePeriod = Math.min(period, closesArray.length - 1)

          // Calculate RSI if not provided
          if (typeof providedRsi === 'undefined' || providedRsi === null) {
            if (closesArray.length >= 15) { // Need at least 15 data points for RSI period 14
              // Use technicalindicators RSI calculation with adaptive period
              lastRsi = calculateRSISimple(closesArray, effectivePeriod)
              console.log('Calculated RSI:', lastRsi, 'for', closesArray.length, 'data points, period:', effectivePeriod)
            } else {
              console.log('Insufficient data for RSI calculation:', closesArray.length, 'points (need 15+)')
            }
          }

          // Calculate EMA 9 if not provided
          if ((typeof providedEma9 === 'undefined' || providedEma9 === null) && closesArray.length >= 9) {
            ema9 = calculateEMA(closesArray, 9)
            console.log('Calculated EMA9:', ema9)
          }

          // Calculate EMA 21 if not provided
          if ((typeof providedEma21 === 'undefined' || providedEma21 === null) && closesArray.length >= 21) {
            ema21 = calculateEMA(closesArray, 21)
            console.log('Calculated EMA21:', ema21)
          }

          // Calculate MACD if not provided
          if ((typeof providedMacd === 'undefined' || providedMacd === null) && closesArray.length >= 13) {
            macdData = calculateMACD(closesArray)
            console.log('Calculated MACD:', macdData)
          }

        } catch (err) {
          console.error('Indicator calc failed', err)
          lastRsi = null
          ema9 = null
          ema21 = null
          macdData = null
        }
      }

      // Prepare indicators for storage
      const indicators = {}
      if (lastRsi !== null) indicators.rsi = lastRsi
      if (ema9 !== null) indicators.ema9 = ema9
      if (ema21 !== null) indicators.ema21 = ema21
      if (macdData !== null) {
        indicators.macd = macdData
      }

      // attach all indicators to last element in cache
      if (Object.keys(indicators).length > 0) {
        entry.arr[entry.arr.length - 1].indicators = indicators
      }

      // Build last-15 snapshot and emit to connected clients FIRST (before DB storage)
      const last15 = entry.arr.slice(-15)
      io.emit('nifty:update', { script, timeframe, last15 })

      // Return response immediately to frontend (don't wait for DB)
      res.json({ status: 'ok', rsi: lastRsi, ema9, ema21, macdData })

      // Store in DB asynchronously (fire-and-forget, no await)
      console.log('Storing candle in DB:', {
        script,
        timeframe,
        timestamp: payload.timestamp,
        close: payload.close,
        rsi: lastRsi
      })

      createNiftyData({
        script,
        timeframe,
        open: payload.open,
        high: payload.high,
        low: payload.low,
        close: payload.close,
        timestamp: payload.timestamp,
        indicators: indicators,
      }).then((created) => {
        console.log('Successfully stored candle in DB with id:', created.id)
      }).catch((dbErr) => {
        console.error('Failed to store candle in DB:', dbErr)
      })
    } catch (err) {
      console.error('Error in /api/realtime', err)
      return res.status(500).json({ error: err.message || 'internal error' })
    }
  })
})

app.get('/health-check', (req, res, next) => {
  res.json('Booked 32, 44,444 Rs/- Profit')
})

app.get('/login', (req, res) => {
  console.info('-------------------------------')
  console.info(' => ')
  const api = new SmartAPI({
    api_key: 'HmfhgMkd ', // Replace with your API key
  })

  // Login and fetch access token
  api
    .generateSession('VIBU2601', '3244', 542456)
    .then((response) => {
      console.info('-------------------------------')
      console.info('response => ', response)
      res.json(response)
      const accessToken = response.data.jwtToken

      // Set the access token
      api.setSessionToken(accessToken)

      // Define parameters for historical data
      const historicParams = {
        exchange: 'NSE', // Exchange
        symboltoken: '26009', // Token for Bank Nifty
        interval: 'FIVE_MINUTE', // Interval: ONE_MINUTE, THREE_MINUTE, etc.
        fromdate: '2020-06-01 09:15', // Start date and time
        todate: '2020-06-30 15:30', // End date and time
      }

      // Fetch historical data
      api
        .getCandleData(historicParams)
        .then((candleData) => {
          console.log(candleData)
        })
        .catch((err) => {
          console.error('Error fetching historical data: ', err)
        })
    })
    .catch((err) => {
      console.error('Login failed: ', err)
    })
})
app.get('/get-profile', (req, res) => {
  smart_api
    .getProfile()
    .then((response) => {
      console.info('-------------------------------')
      console.info('response => ', response)
      res.json(response)
      const accessToken = response.data.jwtToken

      // Set the access token
      api.setSessionToken(accessToken)

      // Define parameters for historical data
      const historicParams = {
        exchange: 'NSE', // Exchange
        symboltoken: '26009', // Token for Bank Nifty
        interval: 'FIVE_MINUTE', // Interval: ONE_MINUTE, THREE_MINUTE, etc.
        fromdate: '2020-06-01 09:15', // Start date and time
        todate: '2020-06-30 15:30', // End date and time
      }

      // Fetch historical data
      api
        .getCandleData(historicParams)
        .then((candleData) => {
          console.log(candleData)
        })
        .catch((err) => {
          console.error('Error fetching historical data: ', err)
        })
    })
    .catch((err) => {
      console.error('Login failed: ', err)
    })
})
app.post('/get-historical-data', async (req, res) => {
  const { symboltoken, startDate, endDate, symbol, exchange } = await req?.body
  if ((!symboltoken || !startDate || !endDate || !symbol, !exchange)) {
    res.json('Please provide all parameters')
  } else {
    const response = await fetchAndStoreData(
      symboltoken,
      symbol,
      startDate,
      endDate,
      exchange
    )
    res.json(response)
  }
})

// app.post('/backtest', function (req, res) {
//   return runBacktestStrategy(req, res)
// }) // Temporarily disabled

app.get('/calculate-rsi', async (req, res) => {
  try {
    const period = req.query.period ? parseInt(req.query.period, 10) : 14
    const rsiArray = await calculateRSI(period)
    return res.json({ rsi: rsiArray })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ error: err.message || 'Internal server error' })
  }
})

// Insert single NIFTY data point (delegated to controller)
app.post('/api/nifty', createNiftyDataHandler)
// GET fetch with filters
app.get('/api/nifty', (req, res) => {
  console.log('API /api/nifty called with query:', req.query)
  console.log('Request headers:', {
    origin: req.headers.origin,
    'user-agent': req.headers['user-agent'],
    referer: req.headers.referer
  })
  return fetchNiftyDataHandler(req, res)
})

app.get('/backtest-batch', async (req, res) => {
  const payloads = [
    {
      from_date: '2020-01-01',
      to_date: '2020-01-31',
      instrument: '99926000',
      candle_timeframe: 'THREE_MINUTE',
      candle_timeframe_number: '3',
      target_points: 25,
      stoploss_points: 25,
      vwap_timeframe: 0,

      rsi_length: 14,
      rsi_buy_level: 60,
      rsi_sell_level: 40,

      rsi2_timeframe: 'FIFTEEN_MINUTE',
      rsi2_length: 14,
      rsi2_buy_level: 60,
      rsi2_sell_level: 40,

      ema1_length: 9,
      ema2_length: 21,

      macd_enabled: true,
      macd_fast: 6,
      macd_slow: 13,
      macd_signal: 5,

      macd_2_timeframe: 'FIFTEEN_MINUTE',
      macd_2_fast: 6,
      macd_2_slow: 13,
      macd_2_signal: 5,
    },
    {
      from_date: '2020-02-01',
      to_date: '2020-02-28',
      instrument: '99926000',
      candle_timeframe: 'THREE_MINUTE',
      candle_timeframe_number: '3',
      target_points: 25,
      stoploss_points: 25,
      vwap_timeframe: 0,

      rsi_length: 14,
      rsi_buy_level: 60,
      rsi_sell_level: 40,

      rsi2_timeframe: 'FIFTEEN_MINUTE',
      rsi2_length: 14,
      rsi2_buy_level: 60,
      rsi2_sell_level: 40,

      ema1_length: 9,
      ema2_length: 21,

      macd_enabled: true,
      macd_fast: 6,
      macd_slow: 13,
      macd_signal: 5,

      macd_2_timeframe: 'FIFTEEN_MINUTE',
      macd_2_fast: 6,
      macd_2_slow: 13,
      macd_2_signal: 5,
    },
    {
      from_date: '2020-03-01',
      to_date: '2020-03-31',
      instrument: '99926000',
      candle_timeframe: 'THREE_MINUTE',
      candle_timeframe_number: '3',
      target_points: 25,
      stoploss_points: 25,
      vwap_timeframe: 0,

      rsi_length: 14,
      rsi_buy_level: 60,
      rsi_sell_level: 40,

      rsi2_timeframe: 'FIFTEEN_MINUTE',
      rsi2_length: 14,
      rsi2_buy_level: 60,
      rsi2_sell_level: 40,

      ema1_length: 9,
      ema2_length: 21,

      macd_enabled: true,
      macd_fast: 6,
      macd_slow: 13,
      macd_signal: 5,

      macd_2_timeframe: 'FIFTEEN_MINUTE',
      macd_2_fast: 6,
      macd_2_slow: 13,
      macd_2_signal: 5,
    },
    {
      from_date: '2020-04-01',
      to_date: '2020-04-30',
      instrument: '99926000',
      candle_timeframe: 'THREE_MINUTE',
      candle_timeframe_number: '3',
      target_points: 25,
      stoploss_points: 25,
      vwap_timeframe: 0,

      rsi_length: 14,
      rsi_buy_level: 60,
      rsi_sell_level: 40,

      rsi2_timeframe: 'FIFTEEN_MINUTE',
      rsi2_length: 14,
      rsi2_buy_level: 60,
      rsi2_sell_level: 40,

      ema1_length: 9,
      ema2_length: 21,

      macd_enabled: true,
      macd_fast: 6,
      macd_slow: 13,
      macd_signal: 5,

      macd_2_timeframe: 'FIFTEEN_MINUTE',
      macd_2_fast: 6,
      macd_2_slow: 13,
      macd_2_signal: 5,
    },
    {
      from_date: '2020-05-01',
      to_date: '2020-05-31',
      instrument: '99926000',
      candle_timeframe: 'THREE_MINUTE',
      candle_timeframe_number: '3',
      target_points: 25,
      stoploss_points: 25,
      vwap_timeframe: 0,

      rsi_length: 14,
      rsi_buy_level: 60,
      rsi_sell_level: 40,

      rsi2_timeframe: 'FIFTEEN_MINUTE',
      rsi2_length: 14,
      rsi2_buy_level: 60,
      rsi2_sell_level: 40,

      ema1_length: 9,
      ema2_length: 21,

      macd_enabled: true,
      macd_fast: 6,
      macd_slow: 13,
      macd_signal: 5,

      macd_2_timeframe: 'FIFTEEN_MINUTE',
      macd_2_fast: 6,
      macd_2_slow: 13,
      macd_2_signal: 5,
    },
    {
      from_date: '2020-06-01',
      to_date: '2020-06-30',
      instrument: '99926000',
      candle_timeframe: 'THREE_MINUTE',
      candle_timeframe_number: '3',
      target_points: 25,
      stoploss_points: 25,
      vwap_timeframe: 0,

      rsi_length: 14,
      rsi_buy_level: 60,
      rsi_sell_level: 40,

      rsi2_timeframe: 'FIFTEEN_MINUTE',
      rsi2_length: 14,
      rsi2_buy_level: 60,
      rsi2_sell_level: 40,

      ema1_length: 9,
      ema2_length: 21,

      macd_enabled: true,
      macd_fast: 6,
      macd_slow: 13,
      macd_signal: 5,

      macd_2_timeframe: 'FIFTEEN_MINUTE',
      macd_2_fast: 6,
      macd_2_slow: 13,
      macd_2_signal: 5,
    },
    {
      from_date: '2020-07-01',
      to_date: '2020-07-31',
      instrument: '99926000',
      candle_timeframe: 'THREE_MINUTE',
      candle_timeframe_number: '3',
      target_points: 25,
      stoploss_points: 25,
      vwap_timeframe: 0,

      rsi_length: 14,
      rsi_buy_level: 60,
      rsi_sell_level: 40,

      rsi2_timeframe: 'FIFTEEN_MINUTE',
      rsi2_length: 14,
      rsi2_buy_level: 60,
      rsi2_sell_level: 40,

      ema1_length: 9,
      ema2_length: 21,

      macd_enabled: true,
      macd_fast: 6,
      macd_slow: 13,
      macd_signal: 5,

      macd_2_timeframe: 'FIFTEEN_MINUTE',
      macd_2_fast: 6,
      macd_2_slow: 13,
      macd_2_signal: 5,
    },
    {
      from_date: '2020-08-01',
      to_date: '2020-08-31',
      instrument: '99926000',
      candle_timeframe: 'THREE_MINUTE',
      candle_timeframe_number: '3',
      target_points: 25,
      stoploss_points: 25,
      vwap_timeframe: 0,

      rsi_length: 14,
      rsi_buy_level: 60,
      rsi_sell_level: 40,

      rsi2_timeframe: 'FIFTEEN_MINUTE',
      rsi2_length: 14,
      rsi2_buy_level: 60,
      rsi2_sell_level: 40,

      ema1_length: 9,
      ema2_length: 21,

      macd_enabled: true,
      macd_fast: 6,
      macd_slow: 13,
      macd_signal: 5,

      macd_2_timeframe: 'FIFTEEN_MINUTE',
      macd_2_fast: 6,
      macd_2_slow: 13,
      macd_2_signal: 5,
    },
    {
      from_date: '2020-09-01',
      to_date: '2020-09-30',
      instrument: '99926000',
      candle_timeframe: 'THREE_MINUTE',
      candle_timeframe_number: '3',
      target_points: 25,
      stoploss_points: 25,
      vwap_timeframe: 0,

      rsi_length: 14,
      rsi_buy_level: 60,
      rsi_sell_level: 40,

      rsi2_timeframe: 'FIFTEEN_MINUTE',
      rsi2_length: 14,
      rsi2_buy_level: 60,
      rsi2_sell_level: 40,

      ema1_length: 9,
      ema2_length: 21,

      macd_enabled: true,
      macd_fast: 6,
      macd_slow: 13,
      macd_signal: 5,

      macd_2_timeframe: 'FIFTEEN_MINUTE',
      macd_2_fast: 6,
      macd_2_slow: 13,
      macd_2_signal: 5,
    },
    {
      from_date: '2020-10-01',
      to_date: '2020-10-31',
      instrument: '99926000',
      candle_timeframe: 'THREE_MINUTE',
      candle_timeframe_number: '3',
      target_points: 25,
      stoploss_points: 25,
      vwap_timeframe: 0,

      rsi_length: 14,
      rsi_buy_level: 60,
      rsi_sell_level: 40,

      rsi2_timeframe: 'FIFTEEN_MINUTE',
      rsi2_length: 14,
      rsi2_buy_level: 60,
      rsi2_sell_level: 40,

      ema1_length: 9,
      ema2_length: 21,

      macd_enabled: true,
      macd_fast: 6,
      macd_slow: 13,
      macd_signal: 5,

      macd_2_timeframe: 'FIFTEEN_MINUTE',
      macd_2_fast: 6,
      macd_2_slow: 13,
      macd_2_signal: 5,
    },
    {
      from_date: '2020-11-01',
      to_date: '2020-11-30',
      instrument: '99926000',
      candle_timeframe: 'THREE_MINUTE',
      candle_timeframe_number: '3',
      target_points: 25,
      stoploss_points: 25,
      vwap_timeframe: 0,

      rsi_length: 14,
      rsi_buy_level: 60,
      rsi_sell_level: 40,

      rsi2_timeframe: 'FIFTEEN_MINUTE',
      rsi2_length: 14,
      rsi2_buy_level: 60,
      rsi2_sell_level: 40,

      ema1_length: 9,
      ema2_length: 21,

      macd_enabled: true,
      macd_fast: 6,
      macd_slow: 13,
      macd_signal: 5,

      macd_2_timeframe: 'FIFTEEN_MINUTE',
      macd_2_fast: 6,
      macd_2_slow: 13,
      macd_2_signal: 5,
    },
    {
      from_date: '2020-12-01',
      to_date: '2020-12-31',
      instrument: '99926000',
      candle_timeframe: 'THREE_MINUTE',
      candle_timeframe_number: '3',
      target_points: 25,
      stoploss_points: 25,
      vwap_timeframe: 0,

      rsi_length: 14,
      rsi_buy_level: 60,
      rsi_sell_level: 40,

      rsi2_timeframe: 'FIFTEEN_MINUTE',
      rsi2_length: 14,
      rsi2_buy_level: 60,
      rsi2_sell_level: 40,

      ema1_length: 9,
      ema2_length: 21,

      macd_enabled: true,
      macd_fast: 6,
      macd_slow: 13,
      macd_signal: 5,

      macd_2_timeframe: 'FIFTEEN_MINUTE',
      macd_2_fast: 6,
      macd_2_slow: 13,
      macd_2_signal: 5,
    },
  ]

  // const payloads = [
  //   {
  //     from_date: '2025-11-01',
  //     to_date: '2025-11-30',
  //     instrument: '99926000',
  //     candle_timeframe: 'THREE_MINUTE',
  //     candle_timeframe_number: '3',
  //     target_points: 25,
  //     stoploss_points: 25,
  //     vwap_timeframe: 0,

  //     rsi_length: 14,
  //     rsi_buy_level: 60,
  //     rsi_sell_level: 40,

  //     rsi2_timeframe: 'FIFTEEN_MINUTE',
  //     rsi2_length: 14,
  //     rsi2_buy_level: 60,
  //     rsi2_sell_level: 40,

  //     ema1_length: 9,
  //     ema2_length: 21,

  //     macd_enabled: true,
  //     macd_fast: 6,
  //     macd_slow: 13,
  //     macd_signal: 5,

  //     macd_2_timeframe: 'FIFTEEN_MINUTE',
  //     macd_2_fast: 6,
  //     macd_2_slow: 13,
  //     macd_2_signal: 5,
  //   },
  //   {
  //     from_date: '2025-11-01',
  //     to_date: '2025-11-30',
  //     instrument: '99926000',
  //     candle_timeframe: 'THREE_MINUTE',
  //     candle_timeframe_number: '3',
  //     target_points: 25,
  //     stoploss_points: 25,
  //     vwap_timeframe: 0,

  //     rsi_length: 14,
  //     rsi_buy_level: 60,
  //     rsi_sell_level: 40,

  //     rsi2_timeframe: 'FIFTEEN_MINUTE',
  //     rsi2_length: 14,
  //     rsi2_buy_level: 60,
  //     rsi2_sell_level: 40,

  //     ema1_length: 9,
  //     ema2_length: 21,

  //     macd_enabled: true,
  //     macd_fast: 6,
  //     macd_slow: 13,
  //     macd_signal: 5,

  //     macd_2_timeframe: 'FIFTEEN_MINUTE',
  //     macd_2_fast: 6,
  //     macd_2_slow: 13,
  //     macd_2_signal: 5,
  //   },
  //   {
  //     from_date: '2025-11-01',
  //     to_date: '2025-11-30',
  //     instrument: '99926000',
  //     candle_timeframe: 'THREE_MINUTE',
  //     candle_timeframe_number: '3',
  //     target_points: 25,
  //     stoploss_points: 25,
  //     vwap_timeframe: 0,

  //     rsi_length: 14,
  //     rsi_buy_level: 60,
  //     rsi_sell_level: 40,

  //     rsi2_timeframe: 'FIFTEEN_MINUTE',
  //     rsi2_length: 14,
  //     rsi2_buy_level: 60,
  //     rsi2_sell_level: 40,

  //     ema1_length: 9,
  //     ema2_length: 21,

  //     macd_enabled: true,
  //     macd_fast: 6,
  //     macd_slow: 13,
  //     macd_signal: 5,

  //     macd_2_timeframe: 'FIFTEEN_MINUTE',
  //     macd_2_fast: 6,
  //     macd_2_slow: 13,
  //     macd_2_signal: 5,
  //   },
  //   {
  //     from_date: '2025-11-01',
  //     to_date: '2025-11-30',
  //     instrument: '99926000',
  //     candle_timeframe: 'THREE_MINUTE',
  //     candle_timeframe_number: '3',
  //     target_points: 25,
  //     stoploss_points: 25,
  //     vwap_timeframe: 0,

  //     rsi_length: 14,
  //     rsi_buy_level: 60,
  //     rsi_sell_level: 40,

  //     rsi2_timeframe: 'FIFTEEN_MINUTE',
  //     rsi2_length: 14,
  //     rsi2_buy_level: 60,
  //     rsi2_sell_level: 40,

  //     ema1_length: 9,
  //     ema2_length: 21,

  //     macd_enabled: true,
  //     macd_fast: 6,
  //     macd_slow: 13,
  //     macd_signal: 5,

  //     macd_2_timeframe: 'FIFTEEN_MINUTE',
  //     macd_2_fast: 6,
  //     macd_2_slow: 13,
  //     macd_2_signal: 5,
  //   },
  //   {
  //     from_date: '2025-11-01',
  //     to_date: '2025-11-30',
  //     instrument: '99926000',
  //     candle_timeframe: 'THREE_MINUTE',
  //     candle_timeframe_number: '3',
  //     target_points: 25,
  //     stoploss_points: 25,
  //     vwap_timeframe: 0,

  //     rsi_length: 14,
  //     rsi_buy_level: 60,
  //     rsi_sell_level: 40,

  //     rsi2_timeframe: 'FIFTEEN_MINUTE',
  //     rsi2_length: 14,
  //     rsi2_buy_level: 60,
  //     rsi2_sell_level: 40,

  //     ema1_length: 9,
  //     ema2_length: 21,

  //     macd_enabled: true,
  //     macd_fast: 6,
  //     macd_slow: 13,
  //     macd_signal: 5,

  //     macd_2_timeframe: 'FIFTEEN_MINUTE',
  //     macd_2_fast: 6,
  //     macd_2_slow: 13,
  //     macd_2_signal: 5,
  //   },
  //   {
  //     from_date: '2025-11-01',
  //     to_date: '2025-11-30',
  //     instrument: '99926000',
  //     candle_timeframe: 'THREE_MINUTE',
  //     candle_timeframe_number: '3',
  //     target_points: 25,
  //     stoploss_points: 25,
  //     vwap_timeframe: 0,

  //     rsi_length: 14,
  //     rsi_buy_level: 60,
  //     rsi_sell_level: 40,

  //     rsi2_timeframe: 'FIFTEEN_MINUTE',
  //     rsi2_length: 14,
  //     rsi2_buy_level: 60,
  //     rsi2_sell_level: 40,

  //     ema1_length: 9,
  //     ema2_length: 21,

  //     macd_enabled: true,
  //     macd_fast: 6,
  //     macd_slow: 13,
  //     macd_signal: 5,

  //     macd_2_timeframe: 'FIFTEEN_MINUTE',
  //     macd_2_fast: 6,
  //     macd_2_slow: 13,
  //     macd_2_signal: 5,
  //   },
  //   {
  //     from_date: '2025-11-01',
  //     to_date: '2025-11-30',
  //     instrument: '99926000',
  //     candle_timeframe: 'THREE_MINUTE',
  //     candle_timeframe_number: '3',
  //     target_points: 25,
  //     stoploss_points: 25,
  //     vwap_timeframe: 0,

  //     rsi_length: 14,
  //     rsi_buy_level: 60,
  //     rsi_sell_level: 40,

  //     rsi2_timeframe: 'FIFTEEN_MINUTE',
  //     rsi2_length: 14,
  //     rsi2_buy_level: 60,
  //     rsi2_sell_level: 40,

  //     ema1_length: 9,
  //     ema2_length: 21,

  //     macd_enabled: true,
  //     macd_fast: 6,
  //     macd_slow: 13,
  //     macd_signal: 5,

  //     macd_2_timeframe: 'FIFTEEN_MINUTE',
  //     macd_2_fast: 6,
  //     macd_2_slow: 13,
  //     macd_2_signal: 5,
  //   },
  //   {
  //     from_date: '2025-11-01',
  //     to_date: '2025-11-30',
  //     instrument: '99926000',
  //     candle_timeframe: 'THREE_MINUTE',
  //     candle_timeframe_number: '3',
  //     target_points: 25,
  //     stoploss_points: 25,
  //     vwap_timeframe: 0,

  //     rsi_length: 14,
  //     rsi_buy_level: 60,
  //     rsi_sell_level: 40,

  //     rsi2_timeframe: 'FIFTEEN_MINUTE',
  //     rsi2_length: 14,
  //     rsi2_buy_level: 60,
  //     rsi2_sell_level: 40,

  //     ema1_length: 9,
  //     ema2_length: 21,

  //     macd_enabled: true,
  //     macd_fast: 6,
  //     macd_slow: 13,
  //     macd_signal: 5,

  //     macd_2_timeframe: 'FIFTEEN_MINUTE',
  //     macd_2_fast: 6,
  //     macd_2_slow: 13,
  //     macd_2_signal: 5,
  //   },
  //   {
  //     from_date: '2025-11-01',
  //     to_date: '2025-11-30',
  //     instrument: '99926000',
  //     candle_timeframe: 'THREE_MINUTE',
  //     candle_timeframe_number: '3',
  //     target_points: 25,
  //     stoploss_points: 25,
  //     vwap_timeframe: 0,

  //     rsi_length: 14,
  //     rsi_buy_level: 60,
  //     rsi_sell_level: 40,

  //     rsi2_timeframe: 'FIFTEEN_MINUTE',
  //     rsi2_length: 14,
  //     rsi2_buy_level: 60,
  //     rsi2_sell_level: 40,

  //     ema1_length: 9,
  //     ema2_length: 21,

  //     macd_enabled: true,
  //     macd_fast: 6,
  //     macd_slow: 13,
  //     macd_signal: 5,

  //     macd_2_timeframe: 'FIFTEEN_MINUTE',
  //     macd_2_fast: 6,
  //     macd_2_slow: 13,
  //     macd_2_signal: 5,
  //   },
  //   {
  //     from_date: '2025-11-01',
  //     to_date: '2025-11-30',
  //     instrument: '99926000',
  //     candle_timeframe: 'THREE_MINUTE',
  //     candle_timeframe_number: '3',
  //     target_points: 25,
  //     stoploss_points: 25,
  //     vwap_timeframe: 0,

  //     rsi_length: 14,
  //     rsi_buy_level: 60,
  //     rsi_sell_level: 40,

  //     rsi2_timeframe: 'FIFTEEN_MINUTE',
  //     rsi2_length: 14,
  //     rsi2_buy_level: 60,
  //     rsi2_sell_level: 40,

  //     ema1_length: 9,
  //     ema2_length: 21,

  //     macd_enabled: true,
  //     macd_fast: 6,
  //     macd_slow: 13,
  //     macd_signal: 5,

  //     macd_2_timeframe: 'FIFTEEN_MINUTE',
  //     macd_2_fast: 6,
  //     macd_2_slow: 13,
  //     macd_2_signal: 5,
  //   },
  //   {
  //     from_date: '2025-11-01',
  //     to_date: '2025-11-30',
  //     instrument: '99926000',
  //     candle_timeframe: 'THREE_MINUTE',
  //     candle_timeframe_number: '3',
  //     target_points: 25,
  //     stoploss_points: 25,
  //     vwap_timeframe: 0,

  //     rsi_length: 14,
  //     rsi_buy_level: 60,
  //     rsi_sell_level: 40,

  //     rsi2_timeframe: 'FIFTEEN_MINUTE',
  //     rsi2_length: 14,
  //     rsi2_buy_level: 60,
  //     rsi2_sell_level: 40,

  //     ema1_length: 9,
  //     ema2_length: 21,

  //     macd_enabled: true,
  //     macd_fast: 6,
  //     macd_slow: 13,
  //     macd_signal: 5,

  //     macd_2_timeframe: 'FIFTEEN_MINUTE',
  //     macd_2_fast: 6,
  //     macd_2_slow: 13,
  //     macd_2_signal: 5,
  //   },
  //   {
  //     from_date: '2025-11-01',
  //     to_date: '2025-11-30',
  //     instrument: '99926000',
  //     candle_timeframe: 'THREE_MINUTE',
  //     candle_timeframe_number: '3',
  //     target_points: 25,
  //     stoploss_points: 25,
  //     vwap_timeframe: 0,

  //     rsi_length: 14,
  //     rsi_buy_level: 60,
  //     rsi_sell_level: 40,

  //     rsi2_timeframe: 'FIFTEEN_MINUTE',
  //     rsi2_length: 14,
  //     rsi2_buy_level: 60,
  //     rsi2_sell_level: 40,

  //     ema1_length: 9,
  //     ema2_length: 21,

  //     macd_enabled: true,
  //     macd_fast: 6,
  //     macd_slow: 13,
  //     macd_signal: 5,

  //     macd_2_timeframe: 'FIFTEEN_MINUTE',
  //     macd_2_fast: 6,
  //     macd_2_slow: 13,
  //     macd_2_signal: 5,
  //   },
  //   {
  //     from_date: '2025-11-01',
  //     to_date: '2025-11-30',
  //     instrument: '99926000',
  //     candle_timeframe: 'THREE_MINUTE',
  //     candle_timeframe_number: '3',
  //     target_points: 25,
  //     stoploss_points: 25,
  //     vwap_timeframe: 0,

  //     rsi_length: 14,
  //     rsi_buy_level: 60,
  //     rsi_sell_level: 40,

  //     rsi2_timeframe: 'FIFTEEN_MINUTE',
  //     rsi2_length: 14,
  //     rsi2_buy_level: 60,
  //     rsi2_sell_level: 40,

  //     ema1_length: 9,
  //     ema2_length: 21,

  //     macd_enabled: true,
  //     macd_fast: 6,
  //     macd_slow: 13,
  //     macd_signal: 5,

  //     macd_2_timeframe: 'FIFTEEN_MINUTE',
  //     macd_2_fast: 6,
  //     macd_2_slow: 13,
  //     macd_2_signal: 5,
  //   },
  //   {
  //     from_date: '2025-11-01',
  //     to_date: '2025-11-30',
  //     instrument: '99926000',
  //     candle_timeframe: 'THREE_MINUTE',
  //     candle_timeframe_number: '3',
  //     target_points: 25,
  //     stoploss_points: 25,
  //     vwap_timeframe: 0,

  //     rsi_length: 14,
  //     rsi_buy_level: 60,
  //     rsi_sell_level: 40,

  //     rsi2_timeframe: 'FIFTEEN_MINUTE',
  //     rsi2_length: 14,
  //     rsi2_buy_level: 60,
  //     rsi2_sell_level: 40,

  //     ema1_length: 9,
  //     ema2_length: 21,

  //     macd_enabled: true,
  //     macd_fast: 6,
  //     macd_slow: 13,
  //     macd_signal: 5,

  //     macd_2_timeframe: 'FIFTEEN_MINUTE',
  //     macd_2_fast: 6,
  //     macd_2_slow: 13,
  //     macd_2_signal: 5,
  //   },
  //   {
  //     from_date: '2025-11-01',
  //     to_date: '2025-11-30',
  //     instrument: '99926000',
  //     candle_timeframe: 'THREE_MINUTE',
  //     candle_timeframe_number: '3',
  //     target_points: 25,
  //     stoploss_points: 25,
  //     vwap_timeframe: 0,

  //     rsi_length: 14,
  //     rsi_buy_level: 60,
  //     rsi_sell_level: 40,

  //     rsi2_timeframe: 'FIFTEEN_MINUTE',
  //     rsi2_length: 14,
  //     rsi2_buy_level: 60,
  //     rsi2_sell_level: 40,

  //     ema1_length: 9,
  //     ema2_length: 21,

  //     macd_enabled: true,
  //     macd_fast: 6,
  //     macd_slow: 13,
  //     macd_signal: 5,

  //     macd_2_timeframe: 'FIFTEEN_MINUTE',
  //     macd_2_fast: 6,
  //     macd_2_slow: 13,
  //     macd_2_signal: 5,
  //   },
  //   {
  //     from_date: '2025-11-01',
  //     to_date: '2025-11-30',
  //     instrument: '99926000',
  //     candle_timeframe: 'THREE_MINUTE',
  //     candle_timeframe_number: '3',
  //     target_points: 25,
  //     stoploss_points: 25,
  //     vwap_timeframe: 0,

  //     rsi_length: 14,
  //     rsi_buy_level: 60,
  //     rsi_sell_level: 40,

  //     rsi2_timeframe: 'FIFTEEN_MINUTE',
  //     rsi2_length: 14,
  //     rsi2_buy_level: 60,
  //     rsi2_sell_level: 40,

  //     ema1_length: 9,
  //     ema2_length: 21,

  //     macd_enabled: true,
  //     macd_fast: 6,
  //     macd_slow: 13,
  //     macd_signal: 5,

  //     macd_2_timeframe: 'FIFTEEN_MINUTE',
  //     macd_2_fast: 6,
  //     macd_2_slow: 13,
  //     macd_2_signal: 5,
  //   },
  // ]

  const results = []
  for await (const body of payloads) {
    const fakeReq = { body }

    // Create a promise that resolves when the handler calls res.json / res.send / res.end
    const responsePromise = new Promise((resolve) => {
      let resolved = false

      const fakeRes = {
        _status: 200,
        status(code) {
          this._status = code
          return this
        },
        json(data) {
          if (!resolved) {
            resolved = true
            resolve(data)
          }
          return data
        },
        send(data) {
          if (!resolved) {
            resolved = true
            resolve(data)
          }
          return data
        },
        end() {
          if (!resolved) {
            resolved = true
            resolve({})
          }
        },
        // fallback noop headers methods to avoid real header operations
        setHeader() {},
        getHeader() {},
      }

      // Call the existing handler but do not await it directly; wait on the promise instead
      try {
        // const maybePromise = runBacktestStrategy(fakeReq, fakeRes) // Temporarily disabled
        // If handler returns a promise and it rejects, capture the error
        if (maybePromise && typeof maybePromise.then === 'function') {
          maybePromise.catch((err) => {
            if (!resolved) {
              resolved = true
              resolve({ error: err.message })
            }
          })
        }
      } catch (err) {
        if (!resolved) {
          resolved = true
          resolve({ error: err.message })
        }
      }
    })

    const timeoutMs = 120000 // 2 minutes
    const timeoutPromise = new Promise((resolve) =>
      setTimeout(() => resolve({ error: 'timeout' }), timeoutMs)
    )

    const captured = await Promise.race([responsePromise, timeoutPromise])

    const out = captured || { error: 'No response' }
    const outObj = {
      summary: out.summary || null,
      // trades: out.trades || null,
    }
    console.log(out.summary)

    console.log(
      'MACD-1',
      body?.candle_timeframe,
      ':',
      body?.macd_fast,
      body?.macd_slow,
      body?.macd_signal
    )

    // Print 12e result as requested
    console.log(
      'MACD_2:',
      body?.macd_2_timeframe,
      ':',
      body?.macd_2_fast,
      body?.macd_2_slow,
      body?.macd_2_signal
    )

    console.log(body?.from_date, '-', body?.to_date, ':', out?.summary?.winRate)

    results.push(outObj)
  }
  console.log('ended')

  return res.json(results)
})
export default app
