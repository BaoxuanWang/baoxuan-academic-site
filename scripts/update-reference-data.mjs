import { readFile, writeFile } from 'node:fs/promises';

const target = 'dist/reference-data.js';
const source = await readFile('dist/works.js', 'utf8');
const works = JSON.parse(source.match(/window\.BAOXUAN_WORKS=(.*);/)[1]);
let records = {};
try {
  const cached = await readFile(target, 'utf8');
  records = JSON.parse(cached.slice(cached.indexOf('=') + 1, cached.lastIndexOf(';')));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

for (const work of works) {
  if (records[work.doi] || (work.source && work.pages)) continue;
  try {
    const response = await fetch('https://api.crossref.org/works/' + encodeURIComponent(work.doi), { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error(String(response.status));
    const { message } = await response.json();
    const authors = (message.author || []).map(a => [a.given || '', a.family || a.name || '']);
    records[work.doi] = { authors, volume: message.volume, issue: message.issue, pages: message.page,
      articleNumber: message['article-number'], venue: message['container-title']?.[0], event: message.event?.name };
  } catch (error) {
    console.warn(work.doi, error.message);
  }
}
await writeFile(target, 'window.BAOXUAN_REFERENCES=' + JSON.stringify(records) + ';\n');
