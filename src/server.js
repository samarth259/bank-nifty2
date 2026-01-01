import express from 'express'
import calculateRSI from './utils/generateRSI.js'

const app = express()
const PORT = process.env.PORT || 3000

app.use(express.json())

app.get('/rsi', async (req, res) => {
  try {
    const period = req.query.period ? parseInt(req.query.period, 10) : 14
    const rsiArray = await calculateRSI(period)
    return res.json({ rsi: rsiArray })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ error: err.message || 'Internal server error' })
  }
})

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Server listening on port ${PORT}`)
})


