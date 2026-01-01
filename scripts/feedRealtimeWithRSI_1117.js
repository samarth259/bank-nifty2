#!/usr/bin/env node
import fs from 'fs/promises'
import path from 'path'
import dotenv from 'dotenv'
import { RSI, EMA, MACD } from 'technicalindicators'

dotenv.config()

const OHLC_FILE = path.resolve(process.cwd(), 'nifty-december.json')
const API_URL = process.env.REALTIME_API_URL || 'http://localhost:8080/api/realtime'

// RSI calculation using technicalindicators
function calculateRSI(closes, period = 14) {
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

// Filter data for 2025-12-11 to 2025-12-17 range
function isInRange(timestamp) {
  const date = new Date(timestamp.replace(' ', 'T'))
  const startDate = new Date('2025-12-11T00:00:00')
  const endDate = new Date('2025-12-17T23:59:59')
  return date >= startDate && date <= endDate
}

async function feedRealtimeWithRSI_1117() {
  console.info('Reading OHLC data from', OHLC_FILE)
  const ohlcRaw = await fs.readFile(OHLC_FILE, 'utf8')
  const ohlcData = JSON.parse(ohlcRaw)
  console.info(`Total OHLC records: ${ohlcData.length}`)

  // Group data by timeframe to maintain separate histories
  const timeframeData = {}

  // First pass: group data by timeframe
  ohlcData.forEach(record => {
    if (!isInRange(record.timestamp)) return

    const timeframe = record.timeframe || '3m'
    if (!timeframeData[timeframe]) {
      timeframeData[timeframe] = []
    }
    timeframeData[timeframe].push(record)
  })

  // Sort each timeframe data by timestamp
  Object.keys(timeframeData).forEach(timeframe => {
    timeframeData[timeframe].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
  })

  let totalProcessed = 0

  // Process each timeframe separately
  for (const [timeframe, records] of Object.entries(timeframeData)) {
    console.info(`Processing ${records.length} records for timeframe ${timeframe}`)

    const closesHistory = []
    let processed = 0

    for (const record of records) {
      closesHistory.push(record.close)

      // Calculate indicators using technicalindicators
      let rsi = null, ema9 = null, ema21 = null, macdData = null

      // Calculate RSI (needs at least 15 data points for period 14)
      if (closesHistory.length >= 15) {
        rsi = calculateRSI(closesHistory, 14)
      }

      // Calculate EMA9 (needs at least 9 data points)
      if (closesHistory.length >= 9) {
        ema9 = calculateEMA(closesHistory, 9)
      }

      // Calculate EMA21 (needs at least 21 data points)
      if (closesHistory.length >= 21) {
        ema21 = calculateEMA(closesHistory, 21)
      }

      // Calculate MACD (needs at least 13 data points)
      if (closesHistory.length >= 13) {
        macdData = calculateMACD(closesHistory)
      }

      const payload = {
        script: record.script || 'NIFTY 50',
        timeframe: timeframe,
        timestamp: record.timestamp,
        open: record.open,
        high: record.high,
        low: record.low,
        close: record.close,
        volume: record.volume || 0,
        rsi: rsi,
        ema9: ema9,
        ema21: ema21,
        macd: macdData
      }

      console.info(`Sending record ${processed + 1}/${records.length} for ${timeframe}: ${record.timestamp} - Close: ${record.close} - RSI: ${rsi}, EMA9: ${ema9}, EMA21: ${ema21}, MACD: ${macdData ? macdData.macd : null}`)

      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      const result = await response.json()
      console.info(`✓ Successfully processed: RSI = ${result.rsi}`)

      processed++
      totalProcessed++

      // Add delay between requests
      if (totalProcessed % 10 === 0) { // Log progress every 10 records
        console.info(`Progress: ${totalProcessed} records processed`)
      }
      await new Promise(resolve => setTimeout(resolve, 50)) // Small delay
    }
  }

  console.info(`\n🎉 Completed! Processed ${totalProcessed} records total for date range 2025-12-11 to 2025-12-17`)
  process.exit(0)
}

feedRealtimeWithRSI_1117().catch((err) => {
  console.error('Fatal error:', err)
  process.exit(1)
})
