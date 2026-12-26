import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const { markdown, slugify, wordCount } = await import('../src/util.js');
const { parseFeed } = await import('../src/feeds.js');
const { publishErrors } = await import('../src/admin.js');
const { sign } = await import('../src/cloudinary.js');

test('markdown escapes HTML and unsafe links', () => {
  const out = markdown('<script>x</script> [a](javascript:alert(1))');
  assert.ok(!out.includes('<script>'));
  assert.ok(!out.includes('href="javascript'));
});

test('Hindi slugs and word counts keep vowel signs', () => {
  assert.equal(slugify('भारत की खबर!'), 'भारत-की-खबर');
  assert.equal(wordCount('भारत की खबर'), 3);
});

test('feed parsing strips the publisher suffix', () => {
  const [item] = parseFeed('<item><title>A &amp; B - Daily</title><link>https://x.test/1</link><source url="https://x.test">Daily</source></item>');
  assert.deepEqual(item, { title: 'A & B', link: 'https://x.test/1', publisher: 'Daily' });
});

test('thin or copied posts cannot be published', () => {
  const base = { title: 'Same headline', source_title: 'Same Headline', body: 'too short', summary: '', author: '', sources: '', image: '' };
  assert.equal(publishErrors(base, null).length, 6);
  const good = { ...base, title: 'My own', body: 'word '.repeat(300), summary: 's', author: 'a', sources: 'https://x.test' };
  assert.deepEqual(publishErrors(good, '1'), []);
  assert.equal(publishErrors({ ...good, sources: 'https://news.google.com/rss/articles/x' }, '1').length, 1);
});

test('Cloudinary requests are signed over sorted parameters', () => {
  // SHA-1 of "folder=a&timestamp=1secret"
  assert.equal(sign({ timestamp: 1, folder: 'a' }, 'secret'), createHash('sha1').update('folder=a&timestamp=1secret').digest('hex'));
});
