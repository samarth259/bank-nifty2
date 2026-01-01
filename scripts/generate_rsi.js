import fs from 'fs'
import path from 'path'

// Updated script: try to use tulind if available; otherwise fallback to native RSI.
const INPUT_PATH = path.resolve(process.cwd(), 'nifty-december.json')
const OUTPUT_PATH = path.resolve(process.cwd(), 'nifty-december-rsi.json')
const RSI_PERIOD = 14

function calculateRSINative(closes, period) {
  const gains = []
  const losses = []

  for (let i = 1; i < closes.length; i++) {
    const change = closes[i] - closes[i - 1]
    gains.push(change > 0 ? change : 0)
    losses.push(change < 0 ? Math.abs(change) : 0)
  }

  const rsi = []
  if (gains.length < period) return rsi

  let avgGain =
    gains.slice(0, period).reduce((s, v) => s + v, 0) / period
  let avgLoss =
    losses.slice(0, period).reduce((s, v) => s + v, 0) / period

  let rs = avgLoss === 0 ? 100 : avgGain / avgLoss
  rsi[period] = 100 - 100 / (1 + rs)

  for (let i = period; i < gains.length; i++) {
    avgGain = (avgGain * (period - 1) + gains[i]) / period
    avgLoss = (avgLoss * (period - 1) + losses[i]) / period
    rs = avgLoss === 0 ? 100 : avgGain / avgLoss
    rsi[i + 1] = 100 - 100 / (1 + rs)
  }

  return rsi
}

async function main() {
  try {
    const raw = fs.readFileSync(INPUT_PATH, 'utf8')
    const data = JSON.parse(raw)

    const closes = data.map((d) => (typeof d.close === 'number' ? d.close : Number(d.close)))

    if (closes.length <= RSI_PERIOD) {
      throw new Error(`Not enough data points (${closes.length}) for RSI period ${RSI_PERIOD}`)
    }

    // Try to load tulind dynamically
    let tulind = null
    try {
      tulind = await import('tulind')
    } catch (e) {
      console.warn('tulind not available or failed to load — falling back to native RSI calculation')
    }

    if (tulind && tulind.indicators && tulind.indicators.rsi) {
      // Use tulind
      tulind.indicators.rsi.indicator([closes], [RSI_PERIOD], (err, results) => {
        if (err) {
          console.error('tulind error:', err)
          process.exit(1)
        }
        const rsiArray = results[0]
        const out = []
        for (let i = RSI_PERIOD; i < data.length; i++) {
          const rsiValue = rsiArray[i - RSI_PERIOD]
          out.push({
            timestamp: data[i].timestamp,
            close: data[i].close,
            rsi: Number(Number(rsiValue).toFixed(4)),
          })
        }
        fs.writeFileSync(OUTPUT_PATH, JSON.stringify(out, null, 2), 'utf8')
        console.info(`Wrote ${out.length} RSI entries to ${OUTPUT_PATH} using tulind`)
      })
    } else {
      // Native fallback
      const rsiArr = calculateRSINative(closes, RSI_PERIOD)
      const out = []
      for (let i = 0; i < data.length; i++) {
        if (typeof rsiArr[i] === 'number') {
          out.push({
            timestamp: data[i].timestamp,
            close: data[i].close,
            rsi: Number(rsiArr[i].toFixed(4)),
          })
        }
      }
      fs.writeFileSync(OUTPUT_PATH, JSON.stringify(out, null, 2), 'utf8')
      console.info(`Wrote ${out.length} RSI entries to ${OUTPUT_PATH} using native calculation`)
    }
  } catch (err) {
    console.error('Error:', err)
    process.exit(1)
  }
}

main()


