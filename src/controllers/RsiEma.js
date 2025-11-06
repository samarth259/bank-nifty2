import tulind from 'tulind'
// const { Parser } = require('json2csv')
// import fs from 'fs'
import { Sequelize, Op } from 'sequelize'
import moment from 'moment'
import HistoricalData from '../models/HistoricalData'
import { SmartAPI, WebSocket, WebSocketV2 } from 'smartapi-javascript'
// https://smartapi.angelbroking.com/publisher-login?api_key=HmfhgMkd
// Initialize Angel One SmartAPI client using environment variables
const smart_api = new SmartAPI({
  api_key: 'yqDz1tEX',
  access_token:
    'eyJhbGciOiJIUzUxMiJ9.eyJ1c2VybmFtZSI6IlZJQlUyNjAxIiwicm9sZXMiOjAsInVzZXJ0eXBlIjoiVVNFUiIsInRva2VuIjoiZXlKaGJHY2lPaUpTVXpJMU5pSXNJblI1Y0NJNklrcFhWQ0o5LmV5SjFjMlZ5WDNSNWNHVWlPaUpqYkdsbGJuUWlMQ0owYjJ0bGJsOTBlWEJsSWpvaWRISmhaR1ZmWVdOalpYTnpYM1J2YTJWdUlpd2laMjFmYVdRaU9qRXdNaXdpYzI5MWNtTmxJam9pTXlJc0ltUmxkbWxqWlY5cFpDSTZJakptWldFMU5HTTVMVGM0WVRFdE16WmpZUzFpTmpBMExUQm1PV0kxWmpOalpqWTJPU0lzSW10cFpDSTZJblJ5WVdSbFgydGxlVjkyTWlJc0ltOXRibVZ0WVc1aFoyVnlhV1FpT2pFd01pd2ljSEp2WkhWamRITWlPbnNpWkdWdFlYUWlPbnNpYzNSaGRIVnpJam9pWVdOMGFYWmxJbjBzSW0xbUlqcDdJbk4wWVhSMWN5STZJbUZqZEdsMlpTSjlmU3dpYVhOeklqb2lkSEpoWkdWZmJHOW5hVzVmYzJWeWRtbGpaU0lzSW5OMVlpSTZJbFpKUWxVeU5qQXhJaXdpWlhod0lqb3hOell5TkRrek56azFMQ0p1WW1ZaU9qRTNOakkwTURjeU1UVXNJbWxoZENJNk1UYzJNalF3TnpJeE5Td2lhblJwSWpvaVltTTRabVJpTkRndFpqWm1OUzAwT1RnM0xXSTRNamN0TlRFME4yTmlOVGc1WkRaa0lpd2lWRzlyWlc0aU9pSWlmUS5ITVhhVHRsZURKMHlfRHdxVVZ1QmhOdWdQV19OTEdUck9VQ3dPcW8tNnBNeGEwLVU2YmV1WjlDWmdTQnN0V1pid1NRdFdFYlgtWXMtLVJ5SkxZLWFEMm4yVjFtU0Q0SHZPWEt4dG9kVjczX21EeVpVY0o4aTFDZmlfR2JCT0Y0bHhmcGZBc0hjMGhCRFh3X1NfakVRcWpHLTZ5bjRSTG5DVk8zOXBUX2drTlUiLCJBUEktS0VZIjoieXFEejF0RVgiLCJYLU9MRC1BUEktS0VZIjp0cnVlLCJpYXQiOjE3NjI0MDczOTUsImV4cCI6MTc2MjQ1MzgwMH0.UuamGCMnNetI-2SuGoUycL_wD64HM0uChRIS5CEyQL8e247eb8B_5qHewkpMa4sE7FvpO2ExnTaa2pnK0U6mUw',
  refresh_token:
    'eyJhbGciOiJIUzUxMiJ9.eyJ0b2tlbiI6IlJFRlJFU0gtVE9LRU4iLCJSRUZSRVNILVRPS0VOIjoiZXlKaGJHY2lPaUpTVXpJMU5pSXNJblI1Y0NJNklrcFhWQ0o5LmV5SjFjMlZ5WDNSNWNHVWlPaUpqYkdsbGJuUWlMQ0owYjJ0bGJsOTBlWEJsSWpvaWRISmhaR1ZmY21WbWNtVnphRjkwYjJ0bGJpSXNJbWR0WDJsa0lqb3dMQ0p6YjNWeVkyVWlPaUl6SWl3aVpHVjJhV05sWDJsa0lqb2lNbVpsWVRVMFl6a3ROemhoTVMwek5tTmhMV0kyTURRdE1HWTVZalZtTTJObU5qWTVJaXdpYTJsa0lqb2lkSEpoWkdWZmEyVjVYM1l5SWl3aWIyMXVaVzFoYm1GblpYSnBaQ0k2TUN3aWFYTnpJam9pYkc5bmFXNWZjMlZ5ZG1salpTSXNJbk4xWWlJNklsWkpRbFV5TmpBeElpd2laWGh3SWpveE56WXlORGt6TnprMUxDSnVZbVlpT2pFM05qSTBNRGN5TVRVc0ltbGhkQ0k2TVRjMk1qUXdOekl4TlN3aWFuUnBJam9pWTJWbU9HUTJOV0l0T1RJeU55MDBaVGMzTFdGalpERXRObU5qTkRCaU5HUTJZbVV3SWl3aVZHOXJaVzRpT2lJaWZRLkdYMnBPWnRBRV8zME1Sdk5faTAweWk5ZzdYQ1lyME1ENE16a3owNURoenVQSEZIZG1mTFp2VzFtQ3FYelhrLUhGTXRpaGR3ajF4RlFBQ0ZmZ1RVUDRwZ3g0SEJsREF4bWZnVmNjMVc1LVN2czZWVnpZSXFiV1d2NHZ1a3pDLWZ4MXZnS1dkTW56YTdDcndHaVI4WHBoWXZuY0puQmdGVlVOQ0lwcE9GeVRpSSIsImlhdCI6MTc2MjQwNzM5NX0.vDYwdFqUM68nC_ofqs_3RqDWMB_ck_qsYeAvPbl2U0YxlP2WF5txmoinz6zCZX8xz-upPsGvEmb5WmpybmQe0Q',
})

async function fetchHistoricalData(
  exchange,
  symboltoken,
  startDate,
  endDate,
  interval
) {
  // Define the number of days required based on the interval
  const intervalToDaysToDeduct = {
    ONE_MINUTE: 6,
    THREE_MINUTE: 6,
    FIVE_MINUTE: 7,
    TEN_MINUTE: 9,
    FIFTEEN_MINUTE: 12,
    THIRTY_MINUTE: 19,
    ONE_HOUR: 31,
    ONE_DAY: 200,
  }

  const intervalToDays = {
    ONE_MINUTE: 30,
    THREE_MINUTE: 60,
    FIVE_MINUTE: 100,
    TEN_MINUTE: 100,
    FIFTEEN_MINUTE: 200,
    THIRTY_MINUTE: 200,
    ONE_HOUR: 400,
    ONE_DAY: 2000,
  }

  // Define the number of candles per day for each interval
  const intervalToCandlesPerDay = {
    ONE_MINUTE: 375,
    THREE_MINUTE: 125,
    FIVE_MINUTE: 75,
    TEN_MINUTE: 38,
    FIFTEEN_MINUTE: 25,
    THIRTY_MINUTE: 12,
    ONE_HOUR: 7,
    ONE_DAY: 1,
  }

  // Calculate the number of days to look back
  const daysToLookBack = intervalToDays[interval] || 1
  const candlesPerDay = intervalToCandlesPerDay[interval] || 375 // Default to 1 minute if not found

  // Parse the start and end dates
  const start = new Date(startDate)
  const end = new Date(endDate)

  const results = []
  let currentStartDate = new Date(start)
  currentStartDate.setDate(
    currentStartDate.getDate() - intervalToDaysToDeduct[interval]
  )

  const endDateTime = new Date(end)

  while (currentStartDate <= endDateTime) {
    const currentEndDate = new Date(currentStartDate)
    currentEndDate.setDate(currentStartDate.getDate() + daysToLookBack)
    // Adjust the currentEndDate to not exceed the endDate
    if (currentEndDate > endDateTime) {
      currentEndDate.setTime(endDateTime.getTime())
    }
    const response = await smart_api.getCandleData({
      exchange,
      symboltoken,
      interval,
      fromdate: moment(currentStartDate).format('YYYY-MM-DD 09:00'),
      todate: moment(currentEndDate).format('YYYY-MM-DD 15:30'),
    })

    const dataToStore = []
    for (const candle of response?.data || []) {
      dataToStore.push({
        exchange, // Ensure 'exchange' is defined in your scope
        symboltoken, // Ensure 'symboltoken' is defined in your scope
        script: symboltoken,
        year: candle[0].split('-')[0],
        intervalMinutes: 1,
        timestamp: candle[0],
        open: candle[1],
        high: candle[2],
        low: candle[3],
        close: candle[4],
        volume: candle[5],
      })
    }

    if (Object.keys(dataToStore).length > 0) {
      results.push(...dataToStore)
    }

    currentStartDate.setDate(currentStartDate.getDate() + daysToLookBack + 1)
  }
  results.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))

  return results
}

async function calculateIndicators(
  data,
  rsiPeriod,
  emaLengthPeriod1,
  emaLengthPeriod2,
  rsiLength,
  startDate,
  endDate,
  emaLength,
  dayWiseData
) {
  const closePrices = data?.map((d) => d?.close)
  const dayWiseClosePrices = dayWiseData?.map((d) => d?.close)

  // console.info('-------------------------------')
  // console.info(
  //   'closePrices?.length,rsiLength => ',
  //   closePrices?.length,
  //   rsiLength,
  // )
  let rsi = await new Promise((resolve, reject) => {
    tulind.indicators.rsi.indicator(
      [closePrices],
      [rsiLength],
      (err, results) => {
        if (err) return reject(err)
        resolve(results)
      }
    )
  })

  // let rsi14 = await new Promise((resolve, reject) => {
  //   tulind.indicators.rsi.indicator([closePrices], [14], (err, results) => {
  //     if (err) return reject(err)
  //     resolve(results)
  //   })
  // })

  let { macd, macdSignal, macdHistogram } = await new Promise(
    (resolve, reject) => {
      tulind.indicators.macd.indicator(
        [closePrices],
        [12, 24, 9], // MACD periods: short, long, signal
        (err, results) => {
          if (err) return reject(err)

          resolve({
            macd: results[0],
            macdSignal: results[1],
            macdHistogram: results[2],
          })
        }
      )
    }
  )
  let { dayWiseMacd, dayWiseMacdSignal, dayWiseMacdHistogram } =
    await new Promise((resolve, reject) => {
      tulind.indicators.macd.indicator(
        [dayWiseClosePrices],
        [12, 24, 9], // MACD periods: short, long, signal
        (err, results) => {
          if (err) return reject(err)

          resolve({
            dayWiseMacd: results[0],
            dayWiseMacdSignal: results[1],
            dayWiseMacdHistogram: results[2],
          })
        }
      )
    })

  let { ema } = await new Promise((resolve, reject) => {
    tulind.indicators.ema.indicator(
      [closePrices],
      [emaLength],
      (err, results) => {
        if (err) return reject(err)

        resolve({
          ema: results,
        })
      }
    )
  })

  let { ema9 } = await new Promise((resolve, reject) => {
    tulind.indicators.ema.indicator(
      [closePrices],
      [emaLengthPeriod1],
      (err, results) => {
        if (err) return reject(err)

        resolve({
          ema9: results,
        })
      }
    )
  })

  let { ema21 } = await new Promise((resolve, reject) => {
    tulind.indicators.ema.indicator(
      [closePrices],
      [emaLengthPeriod2],
      (err, results) => {
        if (err) return reject(err)

        resolve({
          ema21: results,
        })
      }
    )
  })

  // console.info('-------------------------------')
  // console.info('data?.length => ', data?.length)
  // console.info('-------------------------------')
  // console.log('rsi[0]?.length => ', rsi[0]?.length)
  // console.log(dayWiseMacd?.length)
  const rsiPreviousLength = rsi[0]?.length
  const macdPreviousLength = macd?.length
  const dayWiseMacdPreviousLength = dayWiseMacd?.length
  const emaPreviousLength = ema[0]?.length
  const ema9PreviousLength = ema9[0]?.length
  const ema21PreviousLength = ema21[0]?.length
  data = data.filter((d) => moment(d.timestamp) > moment(startDate))

  // console.info(' => ', data)
  // console.info('---x--x--x--x--x--x--x--x--x--x--x--x--x--x--')
  // console.info('rsi?.length => ', rsi[0]?.length)
  // console.info('data?.length => ', data?.length)
  // console.info('rsiPreviousLength', rsiPreviousLength)

  rsi = rsi[0].slice(rsiPreviousLength - data?.length)
  // rsi14 = rsi14[0].slice(rsiPreviousLength - data?.length)
  ema = ema[0].slice(emaPreviousLength - data?.length)
  ema9 = ema9[0].slice(ema9PreviousLength - data?.length)
  ema21 = ema21[0].slice(ema21PreviousLength - data?.length)
  macd = macd.slice(macdPreviousLength - data?.length)
  macdSignal = macdSignal.slice(macdPreviousLength - data?.length)
  macdHistogram = macdHistogram.slice(macdPreviousLength - data?.length)

  // Function call
  const dateDifference = moment(endDate).diff(moment(startDate), 'days')
  // const lastDateDifferenceDayWiseMacd = dayWiseMacd.slice(dateDifference)
  const dayWiseMacdWithDate = []

  dayWiseMacd?.reverse()
  dayWiseMacdSignal?.reverse()
  dayWiseMacdHistogram?.reverse()

  dayWiseMacd?.map((key, index) => {
    dayWiseMacdWithDate.push({
      date: moment(
        dayWiseData[dayWiseData?.length - (index + 1)]?.timestamp
      ).format('YYYY-MM-DD'), // vadhare data?. length - index
      close: dayWiseData[dayWiseData?.length - (index + 1)]?.close,
      dayWiseMacd: dayWiseMacd[index],
      dayWiseMacdSignal: dayWiseMacdSignal[index],
      dayWiseMacdHistogram: dayWiseMacdHistogram[index],
    })
  })

  // console.info('data?.length,rsi?.length => ', data?.length, rsi?.length)
  let candleData = []
  data?.map((key, index) => {
    // console.log(
    //   data[index]?.close,
    //   '-->',
    //   moment(data[index]?.timestamp).format('YYYY-MM-DD hh:mm'),
    //   '-->',
    //   rsi[index]?.toFixed(2),
    //   // '--macd-->',
    //   // macd[index],
    //   // '--macdSignal-->',
    //   // macdSignal[index],
    //   // '--macdHistogram-->',
    //   // macdHistogram[index],
    // )
    // console.info('-------------------------------')
    // console.info('ema[index] =>', ema[index])

    candleData.push({
      ...data[index],
      rsi: rsi[index],
      macd_12_24_9: macd[index],
      macdSignal_12_24_9: macdSignal[index],
      macdHistogram_12_24_9: macdHistogram[index],
      ema: ema[index],
      macd: macd[index],
      macdSignal: macdSignal[index],
      macdHistogram: macdHistogram[index],
      ema9: ema9[index],
      ema21: ema21[index],
    })
  })
  for await (let iterator of candleData) {
    const { dayWiseMacd, dayWiseMacdSignal, dayWiseMacdHistogram } =
      await getObjectByDate(
        moment(iterator?.timestamp).format('YYYY-MM-DD'),
        dayWiseMacdWithDate
      )

    iterator['dayWiseMacd'] = dayWiseMacd
    iterator['dayWiseMacdSignal'] = dayWiseMacdSignal
    iterator['dayWiseMacdHistogram'] = dayWiseMacdHistogram
  }

  return {
    tradeDatas: candleData,
  }
}

function getObjectByDate(dateString, array) {
  const result = array.find((item) => item.date === dateString)
  return result || null
}

async function runStrategy(
  symbolToken,
  startDate,
  endDate,
  interval,
  rsiBuy,
  rsiSell,
  emaLengthLength1,
  emaLengthLength2,
  sellOnSameDay,
  rsiLength,
  emaLength,
  stoploss
) {
  // const data = await fetchData(symbolToken, startDate, endDate, interval)
  const data = await fetchHistoricalData(
    'NSE',
    symbolToken,
    startDate,
    endDate,
    interval
  )

  const dayWiseData = await fetchHistoricalData(
    'NSE',
    symbolToken,
    moment(startDate).subtract(60, 'days'),
    endDate,
    'ONE_DAY'
  )

  if (!data?.length) {
    return new Error(data)
  }
  const { tradeDatas, emaLength1, emaLength2 } = await calculateIndicators(
    data,
    rsiBuy,
    emaLengthLength1,
    emaLengthLength2,
    rsiLength,
    startDate,
    endDate,
    emaLength,
    dayWiseData
  )
  let trades = []
  let position = []
  const intervalToNumeric = {
    ONE_MINUTE: 1,
    THREE_MINUTE: 3,
    FIVE_MINUTE: 5,
    TEN_MINUTE: 10,
    FIFTEEN_MINUTE: 15,
    THIRTY_MINUTE: 30,
    ONE_HOUR: 60,
    ONE_DAY: 375,
  }
  // console.log(tradeDatas?.length)
  // jsonToCsv(tradeDatas)
  // function jsonToCsv(jsonArray, filePath = './data-2024.csv') {
  //   try {
  //     const json2csvParser = new Parser()
  //     const csv = json2csvParser.parse(jsonArray)

  //     fs.writeFile(filePath, csv, function (err) {
  //       if (err) throw err
  //       console.log('CSV file successfully saved to ' + filePath)
  //     })
  //   } catch (err) {
  //     console.error('Error while converting JSON to CSV:', err)
  //   }
  // }

  tradeDatas.map((tradeData, index) => {
    // Looking for Buy Signal
    // buy karia tyare previous RSI current RSI karta ochi hovi joia
    // console.info('Current RSI =====> ', tradeData?.rsi)
    // console.log('1111111111111111111')
    console.log(
      tradeData?.timestamp,
      'rsi: ',
      tradeData?.rsi?.toFixed(2),
      'close:',
      tradeData?.close,
      'position',
      position?.length
      // tradeData?.ema9,
      // tradeData?.ema21,
    )
    // if (-stoploss > tradeData?.close - position[0]?.close) {
    //   console.log(
    //     tradeData?.close,
    //     position[0]?.close,
    //     tradeData?.close - position[0]?.close,
    //   )
    // }
    console.log(
      position.length,
      tradeData?.rsi,
      rsiBuy,
      tradeDatas[index - 1]?.rsi,
      tradeData?.rsi,
      tradeDatas[index - 1]?.rsi,
      rsiBuy,
      tradeData?.ema,
      tradeData?.close,
      tradeData?.macd,
      tradeData?.macdSignal, // MACD is above the signal line
      tradeData?.ema9,
      tradeData?.ema21
    )
    console.log()
    console.log()

    if (
      !position.length &&
      tradeData?.rsi > rsiBuy &&
      tradeDatas[index - 1]?.rsi < tradeData?.rsi &&
      tradeDatas[index - 1]?.rsi < rsiBuy &&
      tradeData?.ema < tradeData?.close &&
      tradeData?.macd > tradeData?.macdSignal && // MACD is above the signal line
      tradeData?.ema9 > tradeData?.ema21 // Short-term EMA is above long-term EMA
      // tradeData?.dayWiseMacd > tradeData?.dayWiseMacdSignal // MACD is above the signal line
    ) {
      console.info('-------------------------------')
      console.info('innnnn => ')
      const lastFiveMinuteStart = moment(tradeData?.timestamp).set({
        hour: 15,
        minute: 29 - intervalToNumeric[interval],
        second: 0,
      })
      const lastFiveMinutEnd = moment(tradeData?.timestamp).set({
        hour: 15,
        minute: 59,
        second: 0,
      })
      const firstcandleMinuteStart = moment(tradeData?.timestamp).set({
        hour: 9,
        minute: 14,
        second: 0,
      })

      const firstcandleMinutEnd = moment(tradeData?.timestamp).set({
        hour: 9,
        minute: 15 + intervalToNumeric[interval],
        second: 0,
      })
      // console.info('-------------------------------')

      // console.log(
      //   '2nd condition',
      //   firstcandleMinuteStart?.format(),
      //   firstcandleMinutEnd?.format(),
      //   !moment(tradeData?.timestamp).isBetween(
      //     firstcandleMinuteStart,
      //     firstcandleMinutEnd,
      //   ),
      // )

      if (
        !moment(tradeData?.timestamp).isBetween(
          lastFiveMinuteStart,
          lastFiveMinutEnd
        ) &&
        !moment(tradeData?.timestamp).isBetween(
          firstcandleMinuteStart,
          firstcandleMinutEnd
        )
        // tradeData?.macdSignal > tradeData?.macdHistogram &&
        // tradeData?.macdSignal > -30 &&
        // tradeData?.ema < tradeData?.close
      ) {
        // console.info(
        //   moment(tradeData?.timestamp).format('DD-MM-YYYY hh:mm'),
        //   '---> BUY --->',
        //   tradeData?.close,
        // )
        position.push(tradeData)
      }
    } else if (position?.length > 0) {
      // last 2 minutes baki hoy and active position hoy to sell it
      // closing 3 minutes
      const start = moment(tradeData?.timestamp).set({
        hour: 15,
        minute: 9,
        second: 0,
      })
      const end = moment(tradeData?.timestamp).set({
        hour: 15,
        minute: 30,
        second: 0,
      })
      // console.info(
      //   'else if => ',
      //   tradeData?.timestamp,
      //   start?.format(),
      //   end?.format(),
      //   position?.length,
      // )

      // console.info('holiding => ', position?.length, tradeData?.timestamp)
      // console.log()
      // console.info('holiding => ', start, end)
      // console.info('-------------------------------')
      // console.info('tradeData?.rsi => ', tradeData?.rsi)
      // console.info('tradeData?.rsi => ', tradeData?.rsi)
      // console.info('tradeDatas[index - 1]?.rsi ', tradeDatas[index - 1]?.rsi)
      // console.info(
      //   'tradeDatas[index - 2]?.rsi > tradeData?.rsi ',
      //   tradeDatas[index - 2]?.rsi > tradeData?.rsi,
      // )
      // console.info('-------------------------------')
      // console.info(
      //   'rsi,tradeData?.rsi,rsiBuy => ',
      //   position[0]?.rsi,
      //   tradeData?.rsi,
      //   tradeData?.timestamp,
      // )
      if (moment(tradeData?.timestamp).isBetween(start, end)) {
        // console.log('The current time is between 15:25 and 15:30.')
        // console.log('Close----->', tradeData?.close)
        // console.log('tradeData?.rsi----->', tradeData?.rsi)
        // console.log(
        //   'tradeDatas[index - 1]?.rsi----->',
        //   tradeDatas[index - 1]?.rsi,
        // )
        // console.info('----')

        // Looking for Sell Signal
        // console.info(
        //   moment(tradeData?.timestamp).format('DD-MM-YYYY hh:mm'),
        //   '---> Sell --->',
        //   tradeData?.close,
        // )
        trades.push({
          points: tradeData?.close - position[0]?.close,
          buyTrade: position[0],
          sellTrade: tradeData,
        })
        position = []
      } else if (
        // Check if there's an open position and RSI condition is met for selling
        // -stoploss < tradeData?.close - position[0]?.close ||

        position.length &&
        // RSI was above 75 and now is dropping below 75
        // (tradeDatas[index - 1]?.rsi > rsiSell && tradeData?.rsi < rsiSell) ||
        // RSI is between 65 and 75 and it starts to decrease
        // position[0]?.rsi > tradeData?.rsi &&
        // tradeData?.rsi <= rsiBuy) ||
        tradeData?.rsi >= rsiBuy &&
        tradeData?.rsi <= rsiSell &&
        tradeDatas[index - 1]?.rsi > tradeData?.rsi &&
        tradeDatas[index - 2]?.rsi > tradeData?.rsi
        // tradeData?.rsi < rsiBuy)
      ) {
        // console.log('SOLD')
        // } else if (
        //   (position.length && tradeData?.rsi <= rsiSell) ||
        //   //  && tradeDatas[index - 1]?.rsi < tradeData?.rsi)   ||
        //   (tradeDatas[index - 1]?.rsi > tradeData?.rsi &&
        //     tradeData?.rsi < rsiSell) ||
        //   !tradeData?.rsi > rsiBuy
        // ) {
        // console.log('Close-111---->', tradeData?.close)
        // console.log('tradeData?.rsi----->', tradeData?.rsi)
        // console.log(
        //   'tradeDatas[index - 1]?.rsi----->',
        //   tradeDatas[index - 1]?.rsi,
        // )
        // console.info('----')

        // Looking for Sell Signal
        // console.info(
        //   moment(tradeData?.timestamp).format('DD-MM-YYYY hh:mm'),
        //   '---> Sell --->',
        //   tradeData?.close,
        // )
        trades.push({
          points: tradeData?.close - position[0]?.close,
          buyTrade: position[0],
          sellTrade: tradeData,
        })
        position = []
      }
    }
    // console.log('4444444444444444')
  })
  console.log(trades?.length, 'tradestradestradestrades')

  // return tradeDatas
  return calculateTradingStats(trades, stoploss)
}

export const getRsiemaLength = async (req, res) => {
  const {
    candleInterval,
    startDate,
    endDate,
    symbolToken,
    symbol,
    rsiBuy,
    rsiSell,
    emaLengthLine1Length,
    emaLengthLine2Length,
    sellOnSameDay,
    rsiLength,
    emaLength,
    stoploss,
  } = req.body

  try {
    const result = await runStrategy(
      symbolToken,
      startDate,
      endDate,
      candleInterval,
      rsiBuy,
      rsiSell,
      emaLengthLine1Length,
      emaLengthLine2Length,
      sellOnSameDay,
      rsiLength,
      emaLength,
      stoploss
    )
    res.json(result)
  } catch (error) {
    console.error(error)
    res
      .status(500)
      .json({ error: 'An error occurred while running the strategy' })
  }
}

function calculateTradingStats(trades, stoploss) {
  const transactionHistory = []
  let totalTradingDays = 0
  let totalTrades = trades.length
  let winDays = 0
  let winTrades = 0
  let lossDays = 0
  let lossTrades = 0
  let maxProfit = 0
  let maxLoss = 0
  let totalProfit = 0
  let totalTimetake = 0
  let daysSet = new Set()

  // console.log(trades?.length)
  trades.forEach((trade) => {
    const buyTime = moment(trade?.buyTrade?.timestamp)
    const sellTime = moment(trade?.sellTrade?.timestamp)

    const timeTaken = Math.abs(sellTime - buyTime) / (1000 * 60) // time in minutes

    const buyPrice = trade?.buyTrade?.close
    const sellPrice = trade?.sellTrade?.close
    const points =
      sellPrice - buyPrice > -stoploss ? sellPrice - buyPrice : -stoploss
    // const points = sellPrice - buyPrice
    // console.log(
    //   '',
    //   moment(trade?.buyTrade?.timestamp).utcOffset('+05:30').format(),
    //   points,
    // )
    transactionHistory.push({
      buyTime: moment(trade?.buyTrade?.timestamp).utcOffset('+05:30').format(),
      sellTime: moment(trade?.sellTrade?.timestamp)
        .utcOffset('+05:30')
        .format(),
      buyPrice,
      sellPrice,
      points: points.toFixed(2),
      timeTaken,
    })

    const buyDate = moment(buyTime).format('DD-MM-YYYY')
    const sellDate = moment(sellTime).format('DD-MM-YYYY')
    daysSet.add(buyDate)
    daysSet.add(sellDate)

    if (points > 0) {
      winTrades++
      maxProfit = Math.max(maxProfit, points)
    } else {
      lossTrades++
      maxLoss = Math.min(maxLoss, points)
    }

    totalTimetake += timeTaken
    totalProfit += points
    // console.info('totalProfit => ', points, totalProfit)
  })

  totalTradingDays = daysSet.size
  winDays = winTrades > 0 ? 1 : 0 // assuming each trade day is either win or loss
  lossDays = lossTrades > 0 ? 1 : 0

  const averageProfitPerDay = totalProfit / totalTrades
  transactionHistory.sort((a, b) => parseFloat(a.points) - parseFloat(b.points))
  const profitAmount = winTrades * averageProfitPerDay.toFixed(2) * 15
  return {
    profit: `${profitAmount.toLocaleString('en-IN')} Rs/-`,
    totalTrades: totalTrades,
    winTrades: winTrades,
    lossTrades: lossTrades,
    winRatio: `${((winTrades * 100) / totalTrades).toFixed(2)} %`,
    lossRatio: `${((lossTrades * 100) / totalTrades).toFixed(2)} %`,
    totalTradingDays: totalTradingDays,
    averageTradeTime: `${(totalTimetake / totalTrades).toFixed(2)} Minutes`,
    maxProfit: `${maxProfit.toFixed(2)} Points`,
    maxLoss: `${maxLoss.toFixed(2)} Points`,
    averageProfitPerDay: `${averageProfitPerDay.toFixed(2)} Points`,
    transactionHistory: transactionHistory,
  }
}

export default getRsiemaLength
