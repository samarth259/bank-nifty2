import models from '../models/index.js'
import { Op } from 'sequelize'

/**
 * Fetch nifty data with optional filters.
 * filters: { script, timeframe, timestamp_from, timestamp_to, limit=300, offset=0, order='DESC' }
 */
export async function fetchNiftyData(filters = {}) {
  const { NiftyData } = models
  const where = {}
  if (filters.script) where.script = filters.script
  if (filters.timeframe) where.timeframe = filters.timeframe
  // Helpers to parse IST input strings into UTC Date objects and format back to IST
  const IST_OFFSET_MINUTES = 5 * 60 + 30
  function parseIstToUtc(input) {
    if (!input) return null
    // If input already contains timezone info, let Date parse it
    if (typeof input !== 'string') return new Date(input)
    if (input.includes('Z') || /[+\-]\d\d:\d\d$/.test(input)) {
      return new Date(input)
    }
    // Expected formats: "YYYY-MM-DD HH:mm:ss" or "YYYY-MM-DDTHH:mm:ss"
    const clean = input.replace(' ', 'T')
    const m = clean.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/)
    if (!m) return new Date(input)
    const y = Number(m[1]),
      mo = Number(m[2]),
      d = Number(m[3]),
      hh = Number(m[4]),
      mm = Number(m[5]),
      ss = Number(m[6] || 0)
    // Treat parsed values as IST local -> convert to UTC by subtracting IST offset
    const utcMs = Date.UTC(y, mo - 1, d, hh, mm, ss) - IST_OFFSET_MINUTES * 60 * 1000
    return new Date(utcMs)
  }

  function formatUtcToIstString(date) {
    if (!date) return null
    const d = new Date(date.getTime() + IST_OFFSET_MINUTES * 60 * 1000)
    const pad = (n) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
      d.getHours(),
    )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  }

  // timestamp filter: exact timestamp or range (accept IST strings)
  if (filters.timestamp) {
    const dt = parseIstToUtc(filters.timestamp)
    if (dt) where.timestamp = dt
  } else if (filters.timestamp_from || filters.timestamp_to) {
    where.timestamp = {}
    if (filters.timestamp_from) where.timestamp[Op.gte] = parseIstToUtc(filters.timestamp_from)
    if (filters.timestamp_to) where.timestamp[Op.lte] = parseIstToUtc(filters.timestamp_to)
  }

  const limit = Number(filters.limit || 300)
  const offset = Number(filters.offset || 0)
  const order = filters.order || 'DESC'

  const rows = await NiftyData.findAll({
    where,
    limit,
    offset,
    order: [['timestamp', order]],
  })
  // convert rows to JSON and return timestamp as stored UTC ISO string
  const plain = rows.map((r) => {
    const obj = r.toJSON()
    obj.timestamp = obj.timestamp ? new Date(obj.timestamp).toISOString() : null
    return obj
  })
  return plain
}

// Express handler wrapper
export async function fetchNiftyDataHandler(req, res) {
  try {
    const { script, timeframe, timestamp, timestamp_from, timestamp_to, limit, offset, order } = req.query || {}
    const rows = await fetchNiftyData({ script, timeframe, timestamp, timestamp_from, timestamp_to, limit, offset, order })
    return res.json({ count: rows.length, rows })
  } catch (err) {
    console.error('Error fetching nifty data', err)
    return res.status(500).json({ error: err.message || 'internal error' })
  }
}

/**
 * Create a nifty data record.
 * data: { script, timeframe, open, high, low, close, indicators, timestamp }
 */
export async function createNiftyData(data = {}) {
  const { NiftyData } = models
  // Accept IST timestamp strings (e.g. "2025-12-19 15:27:00") and convert to UTC for storage
  const IST_OFFSET_MINUTES = 5 * 60 + 30
  function parseIstToUtc(input) {
    if (!input) return null
    if (typeof input !== 'string') return new Date(input)
    if (input.includes('Z') || /[+\-]\d\d:\d\d$/.test(input)) {
      return new Date(input)
    }
    const clean = input.replace(' ', 'T')
    const m = clean.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/)
    if (!m) return new Date(input)
    const y = Number(m[1]),
      mo = Number(m[2]),
      d = Number(m[3]),
      hh = Number(m[4]),
      mm = Number(m[5]),
      ss = Number(m[6] || 0)
    const utcMs = Date.UTC(y, mo - 1, d, hh, mm, ss) - IST_OFFSET_MINUTES * 60 * 1000
    return new Date(utcMs)
  }
  const ts = data.timestamp ? parseIstToUtc(data.timestamp) : new Date()
  const created = await NiftyData.create({
    script: data.script,
    timeframe: data.timeframe,
    open: data.open,
    high: data.high,
    low: data.low,
    close: data.close,
    timestamp: ts,
    indicators: data.indicators || null,
  })
  return created
}

export async function createNiftyDataHandler(req, res) {
  try {
    const { script, timeframe } = req.body || {}
    if (!script || typeof timeframe === 'undefined') {
      return res.status(400).json({ error: 'Missing required fields: script and timeframe' })
    }
    const created = await createNiftyData(req.body)
    const rsi = created.indicators?.rsi || null
    return res.json({ status: 'ok', rsi, data: created })
  } catch (err) {
    console.error('Error inserting nifty data', err)
    return res.status(500).json({ error: err.message || 'internal error' })
  }
}


