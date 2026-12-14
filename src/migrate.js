const fs = require('fs');
const path = require('path');
const db = require('./config/database');
const logger = require('./utils/logger');

const MIGRATIONS_DIR = path.join(__dirname, '..', 'migrations');

function getMigrationFiles() {
  const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.startsWith('up_') && f.endsWith('.sql'));
  return files.sort();
}

async function ensureTable() {
  await db.pool.query(`
    CREATE TABLE IF NOT EXISTS migrations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL UNIQUE,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function getApplied() {
  await ensureTable();
  const [rows] = await db.pool.query('SELECT name FROM migrations ORDER BY id');
  return new Set(rows.map((r) => r.name));
}

async function up() {
  const applied = await getApplied();
  const files = getMigrationFiles();

  const pending = files.filter((f) => !applied.has(f));
  if (pending.length === 0) {
    logger.info('No pending migrations.');
    return;
  }

  for (const file of pending) {
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    logger.info(`Applying ${file}...`);
    const conn = await db.pool.getConnection();
    try {
      const statements = sql.split(/;\s*\n/).filter((s) => s.trim());
      for (const stmt of statements) {
        await conn.query(stmt.trim());
      }
      await conn.query('INSERT INTO migrations (name) VALUES (?)', [file]);
      logger.info(`  Applied ${file}`);
    } catch (err) {
      await conn.query('DELETE FROM migrations WHERE name = ?', [file]);
      throw new Error(`Migration ${file} failed: ${err.message}`);
    } finally {
      conn.release();
    }
  }
}

async function down() {
  const applied = await getApplied();
  const last = [...applied].sort().pop();
  if (!last) {
    logger.info('Nothing to roll back.');
    return;
  }

  const file = `down_${last.replace('up_', '').replace('.sql', '.sql')}`;
  const downFile = path.join(MIGRATIONS_DIR, file);

  if (fs.existsSync(downFile)) {
    const sql = fs.readFileSync(downFile, 'utf8');
    const statements = sql.split(/;\s*\n/).filter((s) => s.trim());
    for (const stmt of statements) {
      await db.pool.query(stmt.trim());
    }
    await db.pool.query('DELETE FROM migrations WHERE name = ?', [last]);
    logger.info(`Rolled back ${last}`);
  } else {
    await db.pool.query('DELETE FROM migrations WHERE name = ?', [last]);
    logger.warn(`No down migration for ${last}, removed from log only.`);
  }
}

async function status() {
  const applied = await getApplied();
  const files = getMigrationFiles();
  logger.info('Migration status:');
  for (const file of files) {
    const mark = applied.has(file) ? '  [applied]' : '  [pending]';
    logger.info(` ${file} ${mark}`);
  }
}

const [, , action] = process.argv;
const cmd = action || 'up';

switch (cmd) {
  case 'up':
    up().then(() => process.exit(0)).catch((e) => { logger.error(e.message); process.exit(1); });
    break;
  case 'down':
    down().then(() => process.exit(0)).catch((e) => { logger.error(e.message); process.exit(1); });
    break;
  case 'status':
    status().then(() => process.exit(0)).catch((e) => { logger.error(e.message); process.exit(1); });
    break;
  default:
    console.error(`Unknown command: ${cmd}. Usage: node migrate.js [up|down|status]`);
    process.exit(1);
}
