import tulind from 'tulind'
import { Sequelize, Op } from 'sequelize'
import moment from 'moment'
import HistoricalData from '../models/HistoricalData'
import { SmartAPI, WebSocket, WebSocketV2 } from 'smartapi-javascript'
// https://smartapi.angelbroking.com/publisher-login?api_key=HmfhgMkd
let smart_api = new SmartAPI({
  api_key: 'HmfhgMkd',
  access_token:
    'eyJhbGciOiJIUzUxMiJ9.eyJ1c2VybmFtZSI6IlZJQlUyNjAxIiwicm9sZXMiOjAsInVzZXJ0eXBlIjoiVVNFUiIsInRva2VuIjoiZXlKaGJHY2lPaUpTVXpJMU5pSXNJblI1Y0NJNklrcFhWQ0o5LmV5SjFjMlZ5WDNSNWNHVWlPaUpqYkdsbGJuUWlMQ0owYjJ0bGJsOTBlWEJsSWpvaWRISmhaR1ZmWVdOalpYTnpYM1J2YTJWdUlpd2laMjFmYVdRaU9qRXdNaXdpYzI5MWNtTmxJam9pTXlJc0ltUmxkbWxqWlY5cFpDSTZJalF5TVRBelptUmhMVFV3WXpNdE16bGtZeTA1TTJabUxUUXhNR1V4TnpjeE1tVmtNeUlzSW10cFpDSTZJblJ5WVdSbFgydGxlVjkyTVNJc0ltOXRibVZ0WVc1aFoyVnlhV1FpT2pFd01pd2ljSEp2WkhWamRITWlPbnNpWkdWdFlYUWlPbnNpYzNSaGRIVnpJam9pWVdOMGFYWmxJbjE5TENKcGMzTWlPaUowY21Ga1pWOXNiMmRwYmw5elpYSjJhV05sSWl3aWMzVmlJam9pVmtsQ1ZUSTJNREVpTENKbGVIQWlPakUzTWpJd09ESTFNeklzSW01aVppSTZNVGN5TVRrNE9UUXhPU3dpYVdGMElqb3hOekl4T1RnNU5ERTVMQ0pxZEdraU9pSTNZbU5rWVdabU15MWlOREppTFRSbVkyWXRPRGRsTXkxa1ltWXpNMlV5Tm1KaVlqSWlmUS5uRlVCd2lCQlh5UTNDbGU2WUdCSGJBeFczSlI0TnFHa1c5ZWt6alhrRWtiVnFiVnNjQnlsOXJlUjdORjFVZDRRcjJlcll0VUJiRXNWeUFvZkhNTkF6eTd0VDdtb1pVdmRVYTBfTnNZWjF1ejFPa3R5S3dUWjhyTzRJNGt0OW5MekZ1RTV1U0lFUW54ZDBSb2Uta3dmRWV3V2c5b1N0YkhEeG45dDg5d2FIUVUiLCJBUEktS0VZIjoiSG1maGdNa2QiLCJpYXQiOjE3MjE5ODk0NzksImV4cCI6MTcyMjA4MjUzMn0.te3qzk8MQwmPZfbmxgohWVhmuxVMb6A5WLt4v4OgByBBzpc2-gJ2vMWOOI8X1VN4OU6JGFFBy6P3Iz8KhiAaVQ',
  refresh_token:
    'eyJhbGciOiJIUzUxMiJ9.eyJ0b2tlbiI6IlJFRlJFU0gtVE9LRU4iLCJSRUZSRVNILVRPS0VOIjoiZXlKaGJHY2lPaUpTVXpJMU5pSXNJblI1Y0NJNklrcFhWQ0o5LmV5SjFjMlZ5WDNSNWNHVWlPaUpqYkdsbGJuUWlMQ0owYjJ0bGJsOTBlWEJsSWpvaWRISmhaR1ZmY21WbWNtVnphRjkwYjJ0bGJpSXNJbWR0WDJsa0lqb3dMQ0prWlhacFkyVmZhV1FpT2lJNE5UUmhZalkzWmkwNFpqWmhMVE5rTVdZdE9HVmpNaTFtWkdZNVpqZzNPREUwWkRVaUxDSnJhV1FpT2lKMGNtRmtaVjlyWlhsZmRqRWlMQ0p2Ylc1bGJXRnVZV2RsY21sa0lqb3dMQ0pwYzNNaU9pSnNiMmRwYmw5elpYSjJhV05sSWl3aWMzVmlJam9pVmtsQ1ZUSTJNREVpTENKbGVIQWlPakUzTWpJeE5qSXhPVE1zSW01aVppSTZNVGN5TVRrNE9UTXpNeXdpYVdGMElqb3hOekl4T1RnNU16TXpMQ0pxZEdraU9pSXlNVGhqT1RNNU5TMDJZVGRpTFRRNU56SXRPVGt3TUMxbU1UYzFZMlZrWVRJM05UVWlmUS5nUHZOb2dSYU9EUE1YaEl5dnFjT05XdXhFazZHUFhxMDBiYjl4VzRVelJfYlFMV2hwMXl4SEFwY0dHNGtYNkhBeWZReUpORWdkLXBJaHlsOXJNWmg3ZGhhWDdmSGlWZEgtWTlBTHdaMXB0cGpLdWRUM3FERGRpcGdTRzFJNURQVzRlOEROU3B6N1ZHYW9RUUZZU0E1OWNRYlNpaUxsS2xaVUJRYXBFWjE0czQiLCJpYXQiOjE3MjE5ODkzOTN9.fHX7rxakkoRyklDP3WprWiW2mRPTSvJ6LuBjiznLCyNwklF0riR9gN0Z_A92Mv4PoOVW39btdmTdXhdrvIn6sg',
})

// https://secretmindtech.com/?auth_token=eyJhbGciOiJIUzUxMiJ9.eyJ1c2VybmFtZSI6IlZJQlUyNjAxIiwicm9sZXMiOjAsInVzZXJ0eXBlIjoiVVNFUiIsInRva2VuIjoiZXlKaGJHY2lPaUpTVXpJMU5pSXNJblI1Y0NJNklrcFhWQ0o5LmV5SjFjMlZ5WDNSNWNHVWlPaUpqYkdsbGJuUWlMQ0owYjJ0bGJsOTBlWEJsSWpvaWRISmhaR1ZmWVdOalpYTnpYM1J2YTJWdUlpd2laMjFmYVdRaU9qRXdNaXdpYzI5MWNtTmxJam9pTXlJc0ltUmxkbWxqWlY5cFpDSTZJamcxTkdGaU5qZG1MVGhtTm1FdE0yUXhaaTA0WldNeUxXWmtaamxtT0RjNE1UUmtOU0lzSW10cFpDSTZJblJ5WVdSbFgydGxlVjkyTVNJc0ltOXRibVZ0WVc1aFoyVnlhV1FpT2pFd01pd2ljSEp2WkhWamRITWlPbnNpWkdWdFlYUWlPbnNpYzNSaGRIVnpJam9pWVdOMGFYWmxJbjE5TENKcGMzTWlPaUowY21Ga1pWOXNiMmRwYmw5elpYSjJhV05sSWl3aWMzVmlJam9pVmtsQ1ZUSTJNREVpTENKbGVIQWlPakUzTWpJd09ETTRPVE1zSW01aVppSTZNVGN5TVRrNE56STFNQ3dpYVdGMElqb3hOekl4T1RnM01qVXdMQ0pxZEdraU9pSmlPVFJtTWpRNU5pMWxPVFpqTFRRd05EQXRPREEwTkMxbE1qVm1OVGMxWm1VMFl6SWlmUS5wX1V2b1JKSWEtX1JJMWZ2RWdSbjI5OExuYmVKVjBSclpZNWxOc1phMWFYc2FQTjBLYVVDUEJWVDBGVXFUemg0bFdwTWU1Y3lEaVF5NFNHaFVlaVp1TktRd0tTNzRfS1ExSWc1QkZjbklIUUR1Sk5SWjFWNTZXSlJqcmh3eFR3Nmd3eHVmTmo4ckRLTm16VWliU0lIUnZvYkoxU2RMQ2dXelpGWFBfWFRJWkUiLCJBUEktS0VZIjoiWVRNQmpQeW4iLCJpYXQiOjE3MjE5ODczMTAsImV4cCI6MTcyMjA4Mzg5M30.XicgZmiSjrBhVDvDrC2WNioYpOha_YEruvZ6jyYNTkxm5Pz3n7VxNBEpw2ekQAi32dLeSHwa5KzSx47f6p1XPA&feed_token=eyJhbGciOiJIUzUxMiJ9.eyJ1c2VybmFtZSI6IlZJQlUyNjAxIiwiaWF0IjoxNzIxOTg3MzEwLCJleHAiOjE3MjIwNzM3MTB9.AYsChexYLT6s-iOqE3MCl4vJnfQbo2fZhhRYOvcf0cZDLr_HBtlYk4KKLZyLXffl-dkaYDtcZPYzElq79M3jPg&refresh_token=eyJhbGciOiJIUzUxMiJ9.eyJ0b2tlbiI6IlJFRlJFU0gtVE9LRU4iLCJSRUZSRVNILVRPS0VOIjoiZXlKaGJHY2lPaUpTVXpJMU5pSXNJblI1Y0NJNklrcFhWQ0o5LmV5SjFjMlZ5WDNSNWNHVWlPaUpqYkdsbGJuUWlMQ0owYjJ0bGJsOTBlWEJsSWpvaWRISmhaR1ZmY21WbWNtVnphRjkwYjJ0bGJpSXNJbWR0WDJsa0lqb3dMQ0prWlhacFkyVmZhV1FpT2lJNE5UUmhZalkzWmkwNFpqWmhMVE5rTVdZdE9HVmpNaTFtWkdZNVpqZzNPREUwWkRVaUxDSnJhV1FpT2lKMGNtRmtaVjlyWlhsZmRqRWlMQ0p2Ylc1bGJXRnVZV2RsY21sa0lqb3dMQ0pwYzNNaU9pSnNiMmRwYmw5elpYSjJhV05sSWl3aWMzVmlJam9pVmtsQ1ZUSTJNREVpTENKbGVIQWlPakUzTWpJeE5qQXhNVEFzSW01aVppSTZNVGN5TVRrNE56STFNQ3dpYVdGMElqb3hOekl4T1RnM01qVXdMQ0pxZEdraU9pSXhaV00zTjJVM1lTMWtZVFEyTFRRMllXTXRPVGhqTWkwNFpUbGpaamM0TkdSaE5qUWlmUS5ZYWIxY3BFMVZLZFhCYnMwajM5dko0ZjRiYXdnMmJ1b3BacFBCdENfTFNVU2dMY1FWd2NNbklkejlteWd6VGM0RmZQRlRJYnZwTl9lamlzbnlrZGxMSVYwV1ktWldLTlBUV3Q4c0FUSEZRbG9ydUltbHJEa1Y2aGxkWHNDWU4xT3VaOGZrUWtST3BGWFQ3WGFxOTIwX2c4Ni0zeTJXNUJWWDQ4SEhvNi10SUEiLCJpYXQiOjE3MjE5ODczMTB9.PUn7f2Wk6GZqPhsq2BUcW3J4CqD_aOQ0Sa0K2hUbTsdBAkcZ8x0kZo5RrHxtkZVgXD4_A3k8yABfSLxFpm9xGA
async function fetchHistoricalData(
  exchange,
  symboltoken,
  startDate,
  endDate,
  interval,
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
    currentStartDate.getDate() - intervalToDaysToDeduct[interval],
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

// async function fetchData(symbolToken, startDate, endDate, timeframe) {
//   try {
//     const now = new Date()
//     const marketOpen = new Date()
//     marketOpen.setHours(9, 15, 0, 0)
//     const marketClose = new Date()
//     marketClose.setHours(15, 30, 0, 0)

//     // if (now < marketOpen || now > marketClose) {
//     //   throw new Error(
//     //     'Market is closed. Please fetch data during market hours (9:15 to 15:30).',
//     //   )
//     // }

//     // const dateDifference = moment(endDate).diff(moment(startDate), 'days') || 1 // 1
//     const dateDifference = 10
//     // console.log({ dateDifference })
//     // console.info('-------------------------------')
//     // console.info('timeframe => ', timeframe)
//     let deductIntervalTogetExtraPreviousCandles
//     switch (timeframe) {
//       case '1':
//         deductIntervalTogetExtraPreviousCandles = 1 * dateDifference
//         break
//       case '5':
//         deductIntervalTogetExtraPreviousCandles = 2 * dateDifference
//         break
//       case '10':
//         deductIntervalTogetExtraPreviousCandles = 4 * dateDifference
//         break
//       case '15':
//         deductIntervalTogetExtraPreviousCandles = 6 * dateDifference
//         break
//       case '30':
//         deductIntervalTogetExtraPreviousCandles = 13 * dateDifference
//         break
//       case '60':
//         deductIntervalTogetExtraPreviousCandles = 20 * dateDifference
//         break
//       case '375':
//         deductIntervalTogetExtraPreviousCandles = 200 * dateDifference // Daily candles require special handling
//         break
//       default:
//         throw new Error(
//           "Invalid timeframe. Use '1m', '5m', '10m', '15m', '60m', or '1d'.",
//         )
//     }

//     // Calculate how many candles to fetch for aggregation
//     const aggregatedCandles = []
//     // const candlesToFetch = intervalMinutes === 1 ? 150 : 150 * intervalMinutes
//     // console.info('-------------------------------')
//     // console.info('candlesToFetch => ', candlesToFetch)
//     if (endDate < startDate) {
//       console.error('End date must be after start date.')
//       return []
//     }

//     const dateArray = []
//     let currentDate = new Date(
//       moment(startDate).subtract(
//         deductIntervalTogetExtraPreviousCandles,
//         'day',
//       ),
//     )
//     endDate = new Date(endDate)
//     while (currentDate <= endDate) {
//       dateArray.push(new Date(currentDate)) // Add the current date to the array
//       currentDate.setDate(currentDate.getDate() + 1) // Increment the current date by one day
//     }

//     for (const date of dateArray) {
//       // console.info('date => ', date)
//       // const rawCandles = await HistoricalData.findAll({
//       //   where: {
//       //     intervalMinutes: 1,
//       //     symboltoken: symbolToken,
//       //     timestamp: {
//       //       [Op.and]: {
//       //         [Op.gte]: moment(date).startOf('day').format(),
//       //         [Op.lte]: moment(date).endOf('day').format(),
//       //       },
//       //     },
//       //   },
//       //   order: [['timestamp', 'ASC']],
//       // })
//       // for (let i = 0; i < rawCandles.length; i++) {
//       //   if (
//       //     (timeframe !== '375' && i % timeframe == 0) ||
//       //     i == rawCandles?.length - 1
//       //   ) {
//       //     // console.info('-------------------------------')
//       //     // console.info('timeframe,i => ', timeframe, i)
//       //     // if timeframe != 1 and i=0 then ignore the first candle
//       //     if (timeframe != 1 && i != 0) {
//       //       if (timeframe != 1 && i != 0 && i != rawCandles?.length - 1) {
//       //         moment(rawCandles[i]?.timestamp).format(),
//       //           '--->',
//       //           rawCandles[i]?.close,
//       //           // )
//       //           aggregatedCandles.push(rawCandles[i - 1])
//       //       } else {
//       //         aggregatedCandles.push(rawCandles[i])
//       //       }
//       //     }
//       //   }
//       // }
//     }

//     return aggregatedCandles
//   } catch (err) {
//     console.error('Unable to connect to the database:', err)
//   }
// }

async function calculateIndicators(
  data,
  rsiPeriod,
  emaLengthPeriod1,
  emaLengthPeriod2,
  rsiLength,
  startDate,
  endDate,
  emaLength,
) {
  const closePrices = data?.map((d) => d?.close)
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
      },
    )
  })

  let { macd, macdSignal, macdHistogram } = await new Promise(
    (resolve, reject) => {
      tulind.indicators.macd.indicator(
        [closePrices],
        [12, 26, 9], // MACD periods: short, long, signal
        (err, results) => {
          if (err) return reject(err)

          resolve({
            macd: results[0],
            macdSignal: results[1],
            macdHistogram: results[2],
          })
        },
      )
    },
  )

  let { ema } = await new Promise((resolve, reject) => {
    tulind.indicators.ema.indicator(
      [closePrices],
      [emaLength],
      (err, results) => {
        if (err) return reject(err)

        resolve({
          ema: results,
        })
      },
    )
  })

  let { ema9 } = await new Promise((resolve, reject) => {
    tulind.indicators.ema.indicator([closePrices], [9], (err, results) => {
      if (err) return reject(err)

      resolve({
        ema9: results,
      })
    })
  })

  let { ema21 } = await new Promise((resolve, reject) => {
    tulind.indicators.ema.indicator([closePrices], [21], (err, results) => {
      if (err) return reject(err)

      resolve({
        ema21: results,
      })
    })
  })

  // console.info('-------------------------------')
  // console.info('data?.length => ', data?.length)
  // console.info('-------------------------------')
  // console.log('rsi[0]?.length => ', rsi[0]?.length)
  const rsiPreviousLength = rsi[0]?.length
  const macdPreviousLength = macd?.length
  const emaPreviousLength = ema[0]?.length
  const ema9PreviousLength = ema9[0]?.length
  const ema21PreviousLength = ema21[0]?.length
  data = data.filter((d) => moment(d.timestamp) > moment(startDate))

  // console.info(' => ', data)
  // console.info('---x--x--x--x--x--x--x--x--x--x--x--x--x--x--')
  // console.info('rsi?.length => ', rsi[0]?.length)
  rsi = rsi[0].slice(rsiPreviousLength - data?.length)
  macd = macd.slice(macdPreviousLength - data?.length)
  ema = ema[0].slice(emaPreviousLength - data?.length)
  ema9 = ema9[0].slice(ema9PreviousLength - data?.length)
  ema21 = ema21[0].slice(ema21PreviousLength - data?.length)
  macdSignal = macdSignal.slice(macdPreviousLength - data?.length)
  macdHistogram = macdHistogram.slice(macdPreviousLength - data?.length)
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
    // console.info('ema[index] => ', ema[index])
    candleData.push({
      ...data[index],
      rsi: rsi[index],
      macd: macd[index],
      macdSignal: macdSignal[index],
      macdHistogram: macdHistogram[index],
      ema: ema[index],
      ema9: ema9[index],
      ema21: ema21[index],
    })
  })

  return {
    tradeDatas: candleData,
  }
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
  stoploss,
) {
  // const data = await fetchData(symbolToken, startDate, endDate, interval)
  const data = await fetchHistoricalData(
    'NSE',
    symbolToken,
    startDate,
    endDate,
    interval,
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
      position?.length,
      // tradeData?.ema9,
      // tradeData?.ema21,
    )
    if (
      !position.length &&
      tradeData?.rsi > rsiBuy &&
      tradeDatas[index - 1]?.rsi < tradeData?.rsi &&
      tradeDatas[index - 1]?.rsi < rsiBuy &&
      tradeData?.ema < tradeData?.close
      // tradeData?.macd > tradeData?.macdSignal // MACD is above the signal line
      // tradeData?.ema9 > tradeData?.ema21 // Short-term EMA is above long-term EMA
      // tradeData?.volume > tradeDatas[index - 1]?.volume // Volume is increasing
    ) {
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
          lastFiveMinutEnd,
        ) &&
        !moment(tradeData?.timestamp).isBetween(
          firstcandleMinuteStart,
          firstcandleMinutEnd,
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

      console.info('holiding => ', position?.length, tradeData?.timestamp)
      // console.log()
      // console.info('holiding => ', start, end)
      if (moment(tradeData?.timestamp).isBetween(start, end)) {
        console.log('The current time is between 15:25 and 15:30.')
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
        position.length &&
        // RSI was above 75 and now is dropping below 75
        // (tradeDatas[index - 1]?.rsi > rsiSell && tradeData?.rsi < rsiSell) ||
        // RSI is between 65 and 75 and it starts to decrease
        tradeData?.rsi >= rsiBuy &&
        tradeData?.rsi <= rsiSell &&
        tradeDatas[index - 1]?.rsi > tradeData?.rsi &&
        tradeDatas[index - 2]?.rsi > tradeData?.rsi
        // tradeData?.rsi < rsiBuy)
      ) {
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
      stoploss,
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
  let daysSet = new Set()

  trades.forEach((trade) => {
    const buyTime = moment(trade?.buyTrade?.timestamp)
    const sellTime = moment(trade?.sellTrade?.timestamp)

    const timeTaken = Math.abs(sellTime - buyTime) / (1000 * 60) // time in minutes

    const buyPrice = trade?.buyTrade?.close
    const sellPrice = trade?.sellTrade?.close
    const points =
      sellPrice - buyPrice > -stoploss ? sellPrice - buyPrice : -stoploss
    // const points = sellPrice - buyPrice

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

    totalProfit += points
  })

  totalTradingDays = daysSet.size
  winDays = winTrades > 0 ? 1 : 0 // assuming each trade day is either win or loss
  lossDays = lossTrades > 0 ? 1 : 0

  const averageProfitPerDay = totalProfit / totalTradingDays
  transactionHistory.sort((a, b) => parseFloat(a.points) - parseFloat(b.points))
  const profitAmount =
    winTrades * averageProfitPerDay.toFixed(2) * 15 - totalTrades * 70
  return {
    profit: `${profitAmount.toLocaleString('en-IN')} Rs/-`,
    totalTrades: totalTrades,
    winTrades: winTrades,
    lossTrades: lossTrades,
    winRatio: (winTrades * 100) / totalTrades,
    lossRatio: (lossTrades * 100) / totalTrades,
    totalTradingDays: totalTradingDays,
    maxProfit: maxProfit.toFixed(2),
    maxLoss: maxLoss.toFixed(2),
    averageProfitPerDay: averageProfitPerDay.toFixed(2),
    transactionHistory: transactionHistory,
  }
}

export default getRsiemaLength
