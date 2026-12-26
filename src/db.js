import { mkdirSync, existsSync, readFileSync, cpSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';

mkdirSync(`${config.dataDir}/uploads`, { recursive: true });
export const db = new DatabaseSync(`${config.dataDir}/newsbuddy.db`);

db.exec(`
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY,
  lang TEXT NOT NULL, category TEXT NOT NULL,
  title TEXT NOT NULL, slug TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '', image_alt TEXT NOT NULL DEFAULT '', image_credit TEXT NOT NULL DEFAULT '',
  sources TEXT NOT NULL DEFAULT '', author TEXT NOT NULL DEFAULT '',
  source_title TEXT NOT NULL DEFAULT '', translation_of INTEGER,
  status TEXT NOT NULL DEFAULT 'draft', published_at TEXT, updated_at TEXT NOT NULL,
  UNIQUE (lang, slug)
);
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY, lang TEXT NOT NULL, category TEXT NOT NULL,
  title TEXT NOT NULL, link TEXT NOT NULL UNIQUE, publisher TEXT NOT NULL DEFAULT '',
  seen_at TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'new'
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY, name TEXT, email TEXT, body TEXT, sent_at TEXT NOT NULL
);
`);

const columns = db.prepare('PRAGMA table_info(posts)').all().map((c) => c.name);
for (const name of ['featured', 'breaking', 'views']) {
  if (!columns.includes(name)) db.exec(`ALTER TABLE posts ADD COLUMN ${name} INTEGER NOT NULL DEFAULT 0`);
}

// A brand-new database starts with the stories saved by `npm run export`.
const seed = new URL('../seed/', import.meta.url);
if (existsSync(new URL('posts.json', seed)) && !db.prepare('SELECT 1 FROM posts LIMIT 1').get()) {
  for (const post of JSON.parse(readFileSync(new URL('posts.json', seed), 'utf8'))) {
    const keys = Object.keys(post);
    db.prepare(`INSERT INTO posts (${keys}) VALUES (${keys.map(() => '?')})`).run(...Object.values(post));
  }
  if (existsSync(new URL('uploads', seed))) cpSync(new URL('uploads', seed), `${config.dataDir}/uploads`, { recursive: true });
}

export const all = (sql, ...p) => db.prepare(sql).all(...p);
export const one = (sql, ...p) => db.prepare(sql).get(...p);
export const run = (sql, ...p) => db.prepare(sql).run(...p);
