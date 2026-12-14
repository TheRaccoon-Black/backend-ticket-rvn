const mysql = require('mysql2/promise');
const config = require('./index');

const pool = mysql.createPool(config.db);

pool.getConnection().then(() => {
  console.log('[DB] MySQL pool connection ready');
}).catch((err) => {
  console.error('[DB] MySQL connection failed:', err.message);
});

module.exports = {
  pool,
  query: (sql, params = []) => pool.query(sql, params),
  execute: (sql, params = []) => pool.execute(sql, params),
};
