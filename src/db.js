import { existsSync, readFileSync } from 'node:fs';
import { MongoClient } from 'mongodb';
import { config } from './config.js';

let client;
let database;

export const col = (name) => database.collection(name);
export const LIVE = { status: 'published' };
export const find = (name, filter = {}, sort = {}, limit = 0, skip = 0) =>
  col(name).find(filter).sort(sort).skip(skip).limit(limit).toArray();

// Posts, headlines and messages keep short numeric ids, which appear in admin addresses and forms.
export const nextId = async (name) =>
  (await col('counters').findOneAndUpdate({ _id: name }, { $inc: { n: 1 } }, { upsert: true, returnDocument: 'after' })).n;

export async function connect() {
  if (!config.mongoUri) throw new Error('Set MONGODB_URI to your MongoDB connection string.');
  client = new MongoClient(config.mongoUri, { serverSelectionTimeoutMS: 10000 });
  await client.connect();
  database = client.db(config.dbName);
  await Promise.all([
    col('posts').createIndex({ id: 1 }, { unique: true }),
    col('posts').createIndex({ lang: 1, slug: 1 }, { unique: true }),
    col('posts').createIndex({ status: 1, lang: 1, published_at: -1 }),
    col('leads').createIndex({ link: 1 }, { unique: true }),
    col('leads').createIndex({ id: 1 }, { unique: true }),
  ]);
  await seed();
}

export const disconnect = () => client?.close();

// An empty database starts with the stories saved by `npm run export`.
async function seed() {
  const file = new URL('../seed/posts.json', import.meta.url);
  if (!existsSync(file) || await col('posts').countDocuments({}, { limit: 1 })) return;
  const posts = JSON.parse(readFileSync(file, 'utf8'));
  if (!posts.length) return;
  await col('posts').insertMany(posts);
  await col('counters').updateOne({ _id: 'posts' }, { $max: { n: Math.max(...posts.map((p) => p.id)) } }, { upsert: true });
}
