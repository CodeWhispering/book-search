/** fetch falso que imita o Open Library a partir das fixtures (o ambiente de testes não tem internet). */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
export const load = (name) => readFileSync(join(dir, name), 'utf8');

export function createFakeOpenLibrary() {
  const calls = [];
  const state = { offline: false };
  async function fetchImpl(url) {
    const u = new URL(url);
    calls.push(u);
    if (state.offline) throw new TypeError('Failed to fetch');
    const json = (name, status = 200) => new Response(load(name), { status, headers: { 'Content-Type': 'application/json' } });
    if (u.pathname === '/search.json') {
      const q = `${u.searchParams.get('q') ?? ''} ${u.searchParams.get('title') ?? ''} ${u.searchParams.get('author') ?? ''} ${u.searchParams.get('subject') ?? ''}`.toLowerCase();
      if (q.includes('casmurro') || q.includes('machado')) return json('search-dom-casmurro.json');
      if (q.includes('science') || q.includes('ficção')) {
        const page = Number(u.searchParams.get('page') ?? 1);
        const body = JSON.parse(load('search-scifi-1.json'));
        body.docs = body.docs.map((d) => ({ ...d, key: d.key.replace(/W$/, `${page}W`).replace('OL', 'OL9'), title: `${d.title} (p. ${page})` }));
        return new Response(JSON.stringify(body));
      }
      return json('search-empty.json');
    }
    if (u.pathname === '/works/OL1001W.json') return json('work-OL1001W.json');
    if (u.pathname === '/works/OL1001W/editions.json') return json('editions-OL1001W.json');
    if (u.pathname === '/authors/OL501A.json') return json('author-OL501A.json');
    return new Response('{"error": "notfound"}', { status: 404 });
  }
  return { fetchImpl, calls, state };
}
