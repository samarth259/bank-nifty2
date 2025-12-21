// const API = require('indian-stock-exchange');
import express from 'express'
import models from './src/models/index.js'
import fetchAndStoreData from './src/utils/fetchHistoricalData.js'
import bodyParser from 'body-parser'
import getRsiEma from './src/controllers/RsiEma.js'
import emaStrategy from './src/controllers/ema.js'
import runBacktestStrategy from './src/controllers/backtest.js'
import {
  fetchNiftyDataHandler,
  createNiftyDataHandler,
} from './src/controllers/niftyController.js'

const app = express()
app.use(bodyParser.urlencoded({ extended: false }))
app.use(bodyParser.json())

models.sequelize.sync({}).then(() => {
  // Listen on server with port
  app.listen(process.env.PORT || 8080, () => {
    console.info(`🚀 Server ready at http://localhost:${process.env.PORT}`)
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
app.post('/rsi-ema', function (req, res) {
  return getRsiEma(req, res)
})

app.post('/ema-strategy', function (req, res) {
  return emaStrategy(req, res)
})

app.post('/backtest', function (req, res) {
  return runBacktestStrategy(req, res)
})

// Insert single NIFTY data point (delegated to controller)
app.post('/api/nifty', createNiftyDataHandler)
// GET fetch with filters
app.get('/api/nifty', fetchNiftyDataHandler)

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
        const maybePromise = runBacktestStrategy(fakeReq, fakeRes)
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
module.exports = app
