import { SmartAPI, WebSocket, WebSocketV2 } from 'smartapi-javascript'
import moment from 'moment'
import models from '../models/index'

let smart_api = new SmartAPI({
  api_key: 'HmfhgMkd',
  access_token:
    'eyJhbGciOiJIUzUxMiJ9.eyJ1c2VybmFtZSI6IlZJQlUyNjAxIiwicm9sZXMiOjAsInVzZXJ0eXBlIjoiVVNFUiIsInRva2VuIjoiZXlKaGJHY2lPaUpTVXpJMU5pSXNJblI1Y0NJNklrcFhWQ0o5LmV5SjFjMlZ5WDNSNWNHVWlPaUpqYkdsbGJuUWlMQ0owYjJ0bGJsOTBlWEJsSWpvaWRISmhaR1ZmWVdOalpYTnpYM1J2YTJWdUlpd2laMjFmYVdRaU9qRXdNaXdpYzI5MWNtTmxJam9pTXlJc0ltUmxkbWxqWlY5cFpDSTZJalF5TVRBelptUmhMVFV3WXpNdE16bGtZeTA1TTJabUxUUXhNR1V4TnpjeE1tVmtNeUlzSW10cFpDSTZJblJ5WVdSbFgydGxlVjkyTVNJc0ltOXRibVZ0WVc1aFoyVnlhV1FpT2pFd01pd2ljSEp2WkhWamRITWlPbnNpWkdWdFlYUWlPbnNpYzNSaGRIVnpJam9pWVdOMGFYWmxJbjE5TENKcGMzTWlPaUowY21Ga1pWOXNiMmRwYmw5elpYSjJhV05sSWl3aWMzVmlJam9pVmtsQ1ZUSTJNREVpTENKbGVIQWlPakUzTWpFNU1USTVPRGtzSW01aVppSTZNVGN5TVRneE9UWTROeXdpYVdGMElqb3hOekl4T0RFNU5qZzNMQ0pxZEdraU9pSmhZbVZrT1RVeU1DMHdNVGs0TFRSak1EWXRZakE0WWkwM1pUZ3pPREptWVdJeU5ERWlmUS5YeG5uTmdSajY4YTJhNy1RcS1DS3F6R3lKWHFPOFgxRmFVc05NSzNrOHhtd2dQNlBMNlJKbXRCTG5hcjNCODhIc0YtX3RDTVRsQk9DS2x5d3k0b1FfNFVCNm5YTFdhb3RzQ1NwWXE5b0VsZWZBVnhHT3RyQ1FULVNXYW5VOWJBeV8ySU9rZ05RaFhQM2RVcVh2eGlsM2QyRnhkX3FOX1AxRk5aM3l5RTY4eVUiLCJBUEktS0VZIjoiSG1maGdNa2QiLCJpYXQiOjE3MjE4MTk3NDcsImV4cCI6MTcyMTkxMjk4OX0.4YqGkqKc0I1EMt_w5SemF4iJJePKQB539Ucb0Dy_JCQqFXppsQSkgEQJj_UHE7_6s8C8N1Ec9L8Akmn4loSgAw',
  refresh_token:
    'eyJhbGciOiJIUzUxMiJ9.eyJ0b2tlbiI6IlJFRlJFU0gtVE9LRU4iLCJSRUZSRVNILVRPS0VOIjoiZXlKaGJHY2lPaUpTVXpJMU5pSXNJblI1Y0NJNklrcFhWQ0o5LmV5SjFjMlZ5WDNSNWNHVWlPaUpqYkdsbGJuUWlMQ0owYjJ0bGJsOTBlWEJsSWpvaWRISmhaR1ZmY21WbWNtVnphRjkwYjJ0bGJpSXNJbWR0WDJsa0lqb3dMQ0prWlhacFkyVmZhV1FpT2lJME1qRXdNMlprWVMwMU1HTXpMVE01WkdNdE9UTm1aaTAwTVRCbE1UYzNNVEpsWkRNaUxDSnJhV1FpT2lKMGNtRmtaVjlyWlhsZmRqRWlMQ0p2Ylc1bGJXRnVZV2RsY21sa0lqb3dMQ0pwYzNNaU9pSnNiMmRwYmw5elpYSjJhV05sSWl3aWMzVmlJam9pVmtsQ1ZUSTJNREVpTENKbGVIQWlPakUzTWpFME5UTTVNekFzSW01aVppSTZNVGN5TVRJNE1UQTNNQ3dpYVdGMElqb3hOekl4TWpneE1EY3dMQ0pxZEdraU9pSTVZV0UzTnpjM055MHhOR1kwTFRReVlXVXRZVEE0TVMwMU5qWmxOMlJqTkdOa1lXRWlmUS5jMEhTVndzTGVBYXpNamo5UzJDTHNsc1NiM0FUbEtfQ2pSXzNrWk9lOVpISmQyYVJBcE9VMnVNazRSMUlqRDR5ZnZPNGlmdHREZHJiejU5enN3S2w5TEdyTGFxWTVNdVJkS2poX3hWOFdCQ0twN1Qxd201UHRxcVd0cC1VTHA3aHVTRXVXYUlWWlRTZkdwei1tb2VvZVBRSGdxNUd2QVZOUG80SlBBTkNHdWciLCJpYXQiOjE3MjEyODExMzB9.HGmk05RF054C_JOvM-JiJjd7bXRe85GtyowkY6W7HrlIgJgzgLyMOjCij7I1T9UnwnLXWGg29Qq2yIpk8pv4DQ',
})
async function fetchAndStoreData(
  symboltoken,
  symbol,
  startDate,
  endDate,
  exchange,
) {
  try {
    const { HistoricalData } = models
    while (moment(startDate).isSameOrBefore(endDate)) {
      console.log(
        startDate,
        '',
        moment(startDate).endOf('month').format('YYYY-MM-DD 15:30'),
      )

      const response = await smart_api.getCandleData({
        exchange,
        symboltoken,
        interval: 'ONE_MINUTE',
        fromdate: moment(startDate).format('YYYY-MM-DD 09:00'),
        // todate: moment(startDate).endOf('month').format('YYYY-MM-DD 15:30'),
        todate: moment(endDate).format('YYYY-MM-DD 15:30'),
      })

      console.info('-------------------------------')
      console.info('response => ', response)
      //   Store data in database using Sequelize
      const dataToStore = response?.data?.map((candle) => ({
        exchange,
        symboltoken, // Replace with actual symboltoken
        script: symbol,
        year: candle[0].split('-')[0],
        intervalMinutes: 1,
        timestamp: candle[0],
        open: candle[1],
        high: candle[2],
        low: candle[3],
        close: candle[4],
        volume: candle[5],
      }))
      console.info('-------------------------------')
      dataToStore?.map((data) => {
        console.log(data)
      })
      //   const bulkInsertResult = await HistoricalData.bulkCreate(dataToStore)
      //   allData = allData.concat(bulkInsertResult)
      // Move to the next 30-day period
      startDate = moment(startDate)
        .endOf('month')
        .add(1, 'day')
        .format('YYYY-MM-DD HH:mm')
    }
    return { status: 'Success' }
  } catch (error) {
    console.error('Error fetching and storing data:', error)
    throw error
  }
}

// Historical Methods
// 99926009 - bank nifty
// 99926000 - Nifty 50
// 99919000 - Sensex
// 500180 - HDFC Bank

// Example Response
// [
//   "2024-07-16T09:15:00+05:30",  - DateTIme
//   52466.70, - Open
//   52605.55, - High
//   52466.25, - Low
//   52586.95, - Close
//   0
//   ]

export default fetchAndStoreData
