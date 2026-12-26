// Saves your stories and images into seed/ so a new server can start with them.
import { writeFileSync, cpSync } from 'node:fs';
import { config } from '../src/config.js';
import { all } from '../src/db.js';

const posts = all('SELECT * FROM posts ORDER BY id').map((p) => ({ ...p, views: 0 }));
writeFileSync('seed/posts.json', `${JSON.stringify(posts, null, 1)}\n`);
cpSync(`${config.dataDir}/uploads`, 'seed/uploads', { recursive: true });
console.log(`Saved ${posts.length} posts to seed/`);
