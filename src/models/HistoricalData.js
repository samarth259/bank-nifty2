import { DataTypes, Model } from 'sequelize'

export default class HistoricalData extends Model {
  static init(sequelize) {
    return super.init(
      {
        script: {
          type: DataTypes.TEXT,
        },
        year: {
          type: DataTypes.INTEGER,
        },
        intervalMinutes: {
          type: DataTypes.INTEGER,
        },
        exchange: {
          type: DataTypes.TEXT,
        },
        symboltoken: {
          type: DataTypes.TEXT,
        },
        open: {
          type: DataTypes.FLOAT,
        },
        high: {
          type: DataTypes.FLOAT,
        },
        low: {
          type: DataTypes.FLOAT,
        },
        close: {
          type: DataTypes.FLOAT,
        },
        volume: {
          type: DataTypes.FLOAT,
        },
        timestamp: {
          type: DataTypes.DATE,
        },
      },
      { sequelize, underscored: true, paranoid: true },
    )
  }
}
