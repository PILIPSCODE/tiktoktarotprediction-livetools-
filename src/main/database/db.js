const path = require('path');
const { app } = require('electron');
const { runMigrations } = require('./migrations.js');

const Database = require('better-sqlite3');

let db = null;

function initDatabase(dataDir) {
  const dbPath = path.join(dataDir, 'tarot.db');
  db = new Database(dbPath);

  // Enable WAL mode for better performance
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  // Run migrations
  runMigrations(db);

  console.log('[DB] Database initialized at:', dbPath);
  return db;
}

function getDb() {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase first.');
  }
  return db;
}

module.exports = { initDatabase, getDb };
