#!/usr/bin/env node
import fs from 'fs/promises'
import path from 'path'
import dotenv from 'dotenv'
dotenv.config()

import { createNiftyData } from '../src/controllers/niftyController.js'

const FILE = path.resolve(process.cwd(), 'nifty-december.json')

async function load() {
  console.info('Reading', FILE)
  const raw = await fs.readFile(FILE, 'utf8')
  const arr = JSON.parse(raw)
  console.info('Total records:', arr.length)

  const batchSize = 20
  let inserted = 0
  for (let i = 0; i < arr.length; i += batchSize) {
    const chunk = arr.slice(i, i + batchSize)
    await Promise.all(
      chunk.map((row) =>
        createNiftyData({
          script: row.script || 'NIFTY 50',
          timeframe: '15m',
          open: row.open,
          high: row.high,
          low: row.low,
          close: row.close,
          timestamp: row.timestamp,
          indicators: row.indicators || null,
        }).catch((err) => {
          console.error('Insert error for', row.timestamp, err.message || err)
        })
      )
    )
    inserted += chunk.length
    console.info(`Inserted ${inserted}/${arr.length}`)
  }
  console.info('Done')
  process.exit(0)
}

load().catch((err) => {
  console.error(err)
  process.exit(1)
})
