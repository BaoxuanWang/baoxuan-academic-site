import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const orcidId = '0000-0001-8802-6800';
const orcidUrl = `https://orcid.org/${orcidId}`;
const target = resolve('dist/works.js');
const targetNames = new Set(['baoxuanwang', 'wangbaoxuan']);
const authorNameCorrections = new Map([
  ['lianghuaxu', 'Xu Liang'],
  ['yuehuachen', 'Yue Chen'],
  ['haitaozhang', 'Hao Zhang']
]);

async function getJson(url, headers = {}) {
  const response = await fetch(url, { headers: { Accept: 'application/json', ...headers } });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

function doiKey(value = '') {
  return String(value).trim().toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, '').replace(/^doi:\s*/, '');
}

const isPublishedWork = (work) => work.type !== 'preprint' && !doiKey(work.doi).startsWith('10.2139/ssrn.');

function normalizeName(value = '') {
  return String(value).normalize('NFKD').toLowerCase().replace(/[^a-z]/g, '');
}

function canonicalAuthorName(value = '') {
  return authorNameCorrections.get(normalizeName(value)) || value;
}

function isTargetAuthor(entry = {}) {
  return entry.author?.orcid === orcidUrl || targetNames.has(normalizeName(entry.author?.display_name));
}

async function crossrefAuthors(doi) {
  try {
    const data = await getJson(`https://api.crossref.org/works/${encodeURIComponent(doi)}`);
    const authors = (data.message?.author || []).map((author) => canonicalAuthorName([author.given, author.family].filter(Boolean).join(' ').trim())).filter(Boolean);
    return { authors, firstAuthor: targetNames.has(normalizeName(authors[0])) };
  } catch (error) {
    console.warn(`Crossref author fallback failed for ${doi}: ${error.message}`);
    return { authors: [], firstAuthor: false };
  }
}

function fromOrcid(data) {
  if (!Array.isArray(data.group)) throw new Error('Invalid ORCID response');
  const unique = new Map();
  for (const group of data.group) {
    const entries = group['work-summary'] || [];
    const item = entries.find((entry) => entry.type === 'journal-article') || entries[0];
    const title = item?.title?.title?.value?.trim();
    const doi = item?.['external-ids']?.['external-id']?.find((id) => id['external-id-type']?.toLowerCase() === 'doi')?.['external-id-value'];
    if (!title || !doi || !isPublishedWork({ type: item.type, doi })) continue;
    const work = {
      title,
      year: item['publication-date']?.year?.value || '',
      type: item.type || '',
      doi: doiKey(doi),
      journal: item['journal-title']?.value || '',
      url: item.url?.value || `https://doi.org/${doiKey(doi)}`
    };
    const key = title.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!unique.has(key) || (unique.get(key).type === 'preprint' && work.type !== 'preprint')) unique.set(key, work);
  }
  return [...unique.values()].sort((a, b) => Number(b.year) - Number(a.year) || a.title.localeCompare(b.title));
}

async function citationSnapshot(works) {
  const dois = [...new Set(works.map((work) => doiKey(work.doi)).filter(Boolean))];
  const indexedUrl = new URL('https://api.openalex.org/works');
  indexedUrl.searchParams.set('filter', `doi:${dois.join('|')}`);
  indexedUrl.searchParams.set('per_page', '200');
  indexedUrl.searchParams.set('select', 'id,doi,cited_by_count,authorships');
  const indexed = await getJson(indexedUrl);
  const doiSet = new Set(dois);
  const matched = (indexed.results || []).filter((work) => doiSet.has(doiKey(work.doi)));
  if (!matched.length) throw new Error('No OpenAlex matches');
  const citations = matched.reduce((sum, work) => sum + (Number(work.cited_by_count) || 0), 0);
  const ids = new Set(matched.map((work) => work.id));
  const cited = matched.map((work) => work.id.split('/').pop());
  const selfUrl = new URL('https://api.openalex.org/works');
  selfUrl.searchParams.set('filter', `cites:${cited.join('|')},author.orcid:${orcidUrl}`);
  selfUrl.searchParams.set('per_page', '200');
  selfUrl.searchParams.set('select', 'id,authorships,referenced_works');
  const selfByTarget = new Map(matched.map((work) => [work.id, 0]));
  let selfCitations = 0, page = 1, count = 0;
  do {
    selfUrl.searchParams.set('page', String(page));
    const citing = await getJson(selfUrl);
    count = Number(citing.meta?.count) || 0;
    for (const work of citing.results || []) {
      if (!(work.authorships || []).some((entry) => entry.author?.orcid === orcidUrl)) continue;
      for (const reference of work.referenced_works || []) if (ids.has(reference)) {
        selfCitations += 1;
        selfByTarget.set(reference, (selfByTarget.get(reference) || 0) + 1);
      }
    }
    page += 1;
  } while ((page - 1) * 200 < count && page <= 10);
  const workCitations = {};
  for (const work of matched) {
    const doi = doiKey(work.doi);
    const total = Number(work.cited_by_count) || 0;
    const self = selfByTarget.get(work.id) || 0;
    const authorships = work.authorships || [];
    const first = authorships.find((entry) => entry.author_position === 'first') || authorships[0];
    workCitations[doi] = {
      id: work.id.split('/').pop(),
      total,
      external: Math.max(0, total - self),
      firstAuthor: isTargetAuthor(first),
      authors: authorships.map((entry) => canonicalAuthorName(entry.author?.display_name)).filter(Boolean)
    };
  }
  for (const work of works) {
    const doi = doiKey(work.doi);
    if (workCitations[doi]?.authors?.length) continue;
    const fallback = await crossrefAuthors(doi);
    workCitations[doi] = { ...(workCitations[doi] || {}), ...fallback };
  }
  return { citations, externalCitations: Math.max(0, citations - selfCitations), coverage: `${matched.length}/${dois.length}`, works: workCitations };
}

const orcidData = await getJson(`https://pub.orcid.org/v3.0/${orcidId}/works`, { Accept: 'application/vnd.orcid+json' });
const works = fromOrcid(orcidData);
const additionsText = await readFile(resolve('dist/publication-additions.js'), 'utf8');
const confirmedWorks = JSON.parse(additionsText.match(/window\.BAOXUAN_CONFIRMED_WORKS\s*=\s*(\[[\s\S]*\]);?\s*$/)[1]);
for (const confirmed of confirmedWorks.filter(isPublishedWork)) {
  const existing = works.findIndex(work => doiKey(work.doi) === doiKey(confirmed.doi));
  if (existing < 0) works.push(confirmed);
  else works[existing] = { ...works[existing], ...confirmed };
}
works.sort((a, b) => Number(b.year) - Number(a.year) || a.title.localeCompare(b.title));
if (!works.length) throw new Error('ORCID returned no DOI works');
const citations = await citationSnapshot(works);
for (const confirmed of confirmedWorks) {
  const metadata = citations.works[doiKey(confirmed.doi)];
  if (metadata) Object.assign(metadata, { authors: confirmed.authors, firstAuthor: confirmed.firstAuthor });
}
for (const work of works) {
  const metadata = citations.works[doiKey(work.doi)];
  work.authors = metadata?.authors || work.authors || [];
  work.firstAuthor = metadata ? Boolean(metadata.firstAuthor) : Boolean(work.firstAuthor);
}
const snapshot = { generatedAt: new Date().toISOString(), source: 'ORCID + Crossref + OpenAlex', ...citations };
const output = `window.BAOXUAN_WORKS=${JSON.stringify(works)};\nwindow.BAOXUAN_ACADEMIC_SNAPSHOT=${JSON.stringify(snapshot)};\n`;
await writeFile(target, output, 'utf8');
console.log(`Wrote ${works.length} works and ${citations.coverage} OpenAlex coverage to ${target}`);
