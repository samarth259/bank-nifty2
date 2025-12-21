import Sequelize from 'sequelize'
import pkg from 'pg'
import dotenv from 'dotenv'
import HistoricalData from './HistoricalData.js'
import NiftyData from './NiftyData.js'

const { Pool } = pkg

dotenv.config()

const sequelize = new Sequelize(
  process.env.DATABASE_NAME,
  process.env.DATABASE_USER,
  process.env.DATABASE_PASSWORD,
  {
    host: process.env.DATABASE_HOST,
    dialect: 'postgres',
    port: process.env.DATABASE_PORT,
    underscored: true,
    logging: false,
    // ensure Sequelize writes/reads timestamps in UTC to avoid timezone shifts
    timezone: '+00:00',
    dialectOptions: {
      useUTC: true,
    },
    pool: {
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
    define: {
      freezeTableName: true,
    },
  }
)

const pool = new Pool({
  user: process.env.DATABASE_USER,
  host: process.env.DATABASE_HOST,
  database: process.env.DATABASE_NAME,
  password: process.env.DATABASE_PASSWORD,
  port: 5432,
})

pool.query('SELECT NOW()', (err, res) => {
  pool.end()
})

const models = {
  HistoricalData: HistoricalData.init(sequelize, Sequelize),
  NiftyData: NiftyData.init(sequelize, Sequelize),
}

try {
  sequelize.authenticate()
  console.info('Connection has been established successfully.')
} catch (error) {
  console.log('Unable to connect to the database:', error)
}

Object.keys(models).forEach((modelName) => {
  if ('associate' in models[modelName]) {
    models[modelName].associate(models)
  }
})

models.sequelize = sequelize
models.Sequelize = Sequelize

export default models
