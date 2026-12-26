// Saves your stories into seed/ so an empty database can start with them.
import { writeFileSync } from 'node:fs';
import { connect, disconnect, find } from '../src/db.js';

await connect();
const posts = (await find('posts', {}, { id: 1 })).map(({ _id, ...p }) => ({ ...p, views: 0 }));
writeFileSync('seed/posts.json', `${JSON.stringify(posts, null, 1)}\n`);
console.log(`Saved ${posts.length} posts to seed/`);
await disconnect();
