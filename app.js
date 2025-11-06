// const API = require('indian-stock-exchange');
import express from 'express'
import models from './src/models/index.js'
import fetchAndStoreData from './src/utils/fetchHistoricalData.js'
import bodyParser from 'body-parser'
import getRsiEma from './src/controllers/RsiEma.js'
import emaStrategy from './src/controllers/ema.js'
import runBacktestStrategy from './src/controllers/backtest.js'

const app = express()
app.use(bodyParser.urlencoded({ extended: false }))
app.use(bodyParser.json())

models.sequelize.sync({}).then(() => {
  // Listen on server with port
  app.listen(process.env.PORT || 3000, () => {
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
        fromdate: '2023-06-01 09:15', // Start date and time
        todate: '2023-06-30 15:30', // End date and time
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
        fromdate: '2023-06-01 09:15', // Start date and time
        todate: '2023-06-30 15:30', // End date and time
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

module.exports = app
