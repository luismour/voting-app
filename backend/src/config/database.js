const { Sequelize } = require('sequelize');

let databaseUrl = process.env.DATABASE_URL;
const isProduction = process.env.NODE_ENV === 'production';

let sequelize;

if (!databaseUrl) {
  if (isProduction) {
    // Never silently fall back to SQLite in production - that would mean
    // real votes could land in an ephemeral, unbacked-up local file.
    throw new Error(
      'DATABASE_URL is required in production. Refusing to start with an implicit SQLite fallback.'
    );
  }
  console.warn(
    '[dev] DATABASE_URL not set - using local SQLite file (./sql_app.db) for development only.'
  );
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: './sql_app.db',
    logging: false,
  });
} else {
  // Some providers (e.g. Render, Heroku) hand out "postgres://" URLs;
  // Sequelize's pg dialect expects "postgresql://".
  if (databaseUrl.startsWith('postgres://')) {
    databaseUrl = databaseUrl.replace('postgres://', 'postgresql://');
  }
  sequelize = new Sequelize(databaseUrl, {
    dialect: 'postgres',
    logging: false,
    dialectOptions:
      process.env.DB_SSL === 'true'
        ? { ssl: { require: true, rejectUnauthorized: true } }
        : {},
  });
}

module.exports = sequelize;
