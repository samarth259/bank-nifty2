#!/usr/bin/env node
import models from '../src/models/index.js'

async function clearDatabase() {
  try {
    await models.sequelize.sync()
    await models.NiftyData.destroy({ where: {}, truncate: true })
    console.info('Database cleared successfully')
  } catch (error) {
    console.error('Error clearing database:', error)
  } finally {
    process.exit(0)
  }
}

clearDatabase()
