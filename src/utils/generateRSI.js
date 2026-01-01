import tulind from 'tulind'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const closesData = JSON.parse(readFileSync(join(__dirname, '../../nifty-december.json'), 'utf8'))

const defaultCloses = closesData.map((d) => d.close)

export async function calculateRSI(period = 14, closesInput = null) {
  const closes = Array.isArray(closesInput) ? closesInput : defaultCloses

  return new Promise((resolve, reject) => {
    tulind.indicators.rsi.indicator([closes], [period], (err, results) => {
      if (err) return reject(err)
      const rsiArray = results[0] // length = closes.length - period
      return resolve(rsiArray)
    })
  })
}

export default calculateRSI