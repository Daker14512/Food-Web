import fs from 'node:fs'
import path from 'node:path'
// SQLite có sẵn trong Node (>= 22.13), không cần build module native như better-sqlite3
import { DatabaseSync } from 'node:sqlite'
import bcrypt from 'bcryptjs'
import { config } from './config.js'
import { seedDishes, seedPromos } from './seed.js'

export function openDb(file = config.dbFile) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS dishes (
      id INTEGER PRIMARY KEY,
      category TEXT NOT NULL,
      emoji TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      price REAL NOT NULL CHECK (price >= 0),
      signature INTEGER NOT NULL DEFAULT 0,
      available INTEGER NOT NULL DEFAULT 1,
      sort INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS promos (
      code TEXT PRIMARY KEY COLLATE NOCASE,
      rate REAL NOT NULL CHECK (rate > 0 AND rate < 1),
      active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      user_id INTEGER REFERENCES users(id),
      items TEXT NOT NULL,
      promo TEXT,
      sub REAL NOT NULL,
      disc REAL NOT NULL,
      service REAL NOT NULL,
      total REAL NOT NULL,
      count INTEGER NOT NULL,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      pay TEXT NOT NULL CHECK (pay IN ('cod', 'vnpay')),
      status INTEGER NOT NULL DEFAULT 0 CHECK (status BETWEEN 0 AND 3),
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS orders_user ON orders(user_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS reservations (
      id TEXT PRIMARY KEY,
      user_id INTEGER REFERENCES users(id),
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      guests INTEGER NOT NULL CHECK (guests BETWEEN 1 AND 10),
      status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS reservations_user ON reservations(user_id, date);
  `)

  seed(db)
  return db
}

// Chỉ nạp dữ liệu mẫu khi bảng còn trống, không ghi đè dữ liệu đã có
function seed(db) {
  if (!db.prepare('SELECT 1 FROM dishes LIMIT 1').get()) {
    const ins = db.prepare(
      `INSERT INTO dishes (id, category, emoji, name, description, price, signature, sort)
       VALUES (@id, @category, @emoji, @name, @desc, @price, @signature, @id)`
    )
    db.exec('BEGIN')
    seedDishes.forEach((d) => ins.run({ ...d, signature: d.signature ? 1 : 0 }))
    db.exec('COMMIT')
  }
  if (!db.prepare('SELECT 1 FROM promos LIMIT 1').get()) {
    const ins = db.prepare('INSERT INTO promos (code, rate) VALUES (?, ?)')
    seedPromos.forEach(([c, r]) => ins.run(c, r))
  }
  if (!db.prepare("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1").get()) {
    db.prepare(
      "INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, 'admin', ?)"
    ).run('Aurelia Admin', 'admin@aurelia.vn', bcrypt.hashSync(config.adminPassword, 10), Date.now())
  }
}
