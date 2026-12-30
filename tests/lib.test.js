import { describe, expect, it, vi } from 'vitest';
import { languagesSummary, lifeSpan, plural } from '../src/lib/labels.js';
import {
  LibraryError,
  buildSearchParams,
  cleanDescription,
  coverUrl,
  createLibraryClient,
  createThrottle,
  normalizeDoc,
  normalizeEdition,
  workId,
  yearOf,
} from '../src/lib/openlibrary.js';
import { parseRoute, searchHash } from '../src/lib/route.js';
import { SHELF_KEY, addBook, exportShelf, importShelf, loadShelf, removeBook, saveShelf, setRating, setStatus, shelfCounts, shelfView } from '../src/lib/shelf.js';
import { createFakeOpenLibrary, load } from './fake-openlibrary.js';

const noThrottle = (task) => task();

describe('parâmetros de busca', () => {
  it('busca geral com filtro de idioma na consulta', () => {
    const p = buildSearchParams({ text: '  dom   casmurro ', language: 'por', sort: 'new', page: 2 });
    expect(p.get('q')).toBe('dom casmurro language:por');
    expect(p.get('sort')).toBe('new');
    expect(p.get('page')).toBe('2');
    expect(p.get('limit')).toBe('20');
    expect(p.get('fields')).toContain('cover_i');
    expect(p.get('fields')).not.toContain('*');
  });

  it('busca por campo específico', () => {
    const p = buildSearchParams({ text: 'Machado de Assis', mode: 'author', language: 'eng' });
    expect(p.get('author')).toBe('Machado de Assis');
    expect(p.get('q')).toBe('language:eng');
    expect(p.has('sort')).toBe(false);
    expect(buildSearchParams({ text: 'Jealousy', mode: 'subject' }).has('q')).toBe(false);
  });

  it('rejeita entradas inválidas', () => {
    expect(() => buildSearchParams({ text: 'a' })).toThrow(/2 caracteres/);
    expect(() => buildSearchParams({ text: 'x'.repeat(151) })).toThrow(/longa/);
    expect(() => buildSearchParams({ text: 'ok', mode: 'isbn' })).toThrow(/Tipo/);
    expect(() => buildSearchParams({ text: 'ok', sort: 'random' })).toThrow(/Ordenação/);
    expect(() => buildSearchParams({ text: 'ok', language: 'pt-BR' })).toThrow(/Idioma/);
    expect(() => buildSearchParams({ text: 'ok', page: 0 })).toThrow(/Página/);
  });
});

describe('normalização', () => {
  const docs = JSON.parse(load('search-dom-casmurro.json')).docs;

  it('converte resultados da busca', () => {
    expect(normalizeDoc(docs[0])).toEqual({
      id: 'OL1001W', title: 'Dom Casmurro', subtitle: '', authors: ['Machado de Assis'], authorIds: ['OL501A'], year: 1899, coverId: 9001,
      editions: 87, languages: ['por', 'eng', 'spa', 'fre', 'ger'], subjects: ['Brazilian fiction', 'Jealousy', 'Rio de Janeiro (Brazil)', 'Fiction'],
      ebook: 'public', pages: 256, rating: null, ratingCount: 0,
    });
    expect(normalizeDoc(docs[3])).toMatchObject({ coverId: null, subtitle: 'Com notas e ensaios', ebook: 'no_ebook' });
    expect(normalizeDoc({ key: '/books/OL1M', title: 'x' })).toBeNull();
    expect(workId('/works/OL1W')).toBe('OL1W');
    expect(workId('OL1A')).toBeNull();
  });

  it('limpa descrições com links e referências', () => {
    const work = JSON.parse(load('work-OL1001W.json'));
    const text = cleanDescription(work.description);
    expect(text).toBe(
      'Bento Santiago, o Bentinho, já velho, decide contar a própria história: a infância em Matacavalos, o amor por Capitu e o ciúme que transforma o casamento.\n\nNarrado em primeira pessoa, o romance deixa ao leitor a dúvida sobre a traição.',
    );
    expect(cleanDescription('Veja [o site](https://exemplo.org) e [isto][2].')).toBe('Veja o site e isto.');
    expect(cleanDescription(undefined)).toBe('');
  });

  it('edições: ano, ISBN, idioma e capa', () => {
    const [a, b, c, bad] = JSON.parse(load('editions-OL1001W.json')).entries.map(normalizeEdition);
    expect(a).toMatchObject({ id: 'OL11M', publisher: 'Editora Exemplo', year: 2019, pages: 256, isbn: '9780000000001', languages: ['por'], coverId: 9001 });
    expect(b).toMatchObject({ year: 1997, isbn: '0000000002', languages: ['eng'] });
    expect(c).toMatchObject({ pages: null, isbn: '' });
    expect(bad).toBeNull();
    expect(yearOf('c1990')).toBe(1990);
    expect(yearOf('s.d.')).toBeNull();
  });

  it('capas e rótulos', () => {
    expect(coverUrl(9001, 'L')).toBe('https://covers.openlibrary.org/b/id/9001-L.jpg');
    expect(coverUrl(-1)).toBeNull();
    expect(languagesSummary(['eng', 'spa', 'por', 'fre', 'ger'])).toBe('Português, Inglês, Espanhol +2');
    expect(plural(1, 'edição', 'edições')).toBe('1 edição');
    expect(plural(1200, 'edição', 'edições')).toBe('1.200 edições');
    expect(lifeSpan({ birth: '21 June 1839', death: '29 September 1908' })).toBe('1839–1908');
    expect(lifeSpan({ birth: '1947' })).toBe('1947–');
    expect(lifeSpan({})).toBe('');
  });
});

describe('cliente', () => {
  it('busca, pagina e usa cache', async () => {
    const fake = createFakeOpenLibrary();
    const client = createLibraryClient({ fetchImpl: fake.fetchImpl, throttle: noThrottle });
    const r = await client.search({ text: 'science fiction', mode: 'subject' });
    expect(r).toMatchObject({ total: 45, page: 1, pages: 3 });
    expect(r.results).toHaveLength(20);
    await client.search({ text: 'science fiction', mode: 'subject' });
    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0].origin).toBe('https://openlibrary.org');
  });

  it('monta a obra com autores e edições', async () => {
    const fake = createFakeOpenLibrary();
    const work = await createLibraryClient({ fetchImpl: fake.fetchImpl, throttle: noThrottle }).work('OL1001W');
    expect(work).toMatchObject({
      id: 'OL1001W', title: 'Dom Casmurro', firstPublished: '1899', coverId: 9001, editionCount: 87,
      authors: [{ id: 'OL501A', name: 'Machado de Assis', birth: '21 June 1839', death: '29 September 1908' }],
      places: ['Rio de Janeiro (Brazil)'],
    });
    expect(work.editions).toHaveLength(3);
    expect(work.links).toEqual([{ title: 'Dom Casmurro na Wikipédia', url: 'https://pt.wikipedia.org/wiki/Dom_Casmurro' }]);
  });

  it('segue redirecionamento de obras mescladas', async () => {
    const fetchImpl = vi.fn(async (url) =>
      url.endsWith('/works/OL5W.json')
        ? new Response(JSON.stringify({ key: '/works/OL5W', type: { key: '/type/redirect' }, location: '/works/OL1001W' }))
        : createFakeOpenLibrary().fetchImpl(url),
    );
    const work = await createLibraryClient({ fetchImpl, throttle: noThrottle }).work('OL5W');
    expect(work.id).toBe('OL1001W');
  });

  it('obra sem autores/edições acessíveis ainda abre', async () => {
    const fetchImpl = async (url) =>
      url.includes('/works/OL1001W.json') ? new Response(load('work-OL1001W.json')) : new Response('erro', { status: 500 });
    const work = await createLibraryClient({ fetchImpl, throttle: noThrottle }).work('OL1001W');
    expect(work.authors).toEqual([]);
    expect(work.editions).toEqual([]);
  });

  it('classifica erros', async () => {
    const make = (fetchImpl, extra = {}) => createLibraryClient({ fetchImpl, throttle: noThrottle, ...extra });
    await expect(make(createFakeOpenLibrary().fetchImpl).work('OL404W')).rejects.toMatchObject({ kind: 'not-found' });
    await expect(make(async () => new Response('', { status: 429 })).search({ text: 'abc' })).rejects.toMatchObject({ kind: 'rate-limited' });
    await expect(make(async () => new Response('', { status: 503 })).search({ text: 'abc' })).rejects.toMatchObject({ kind: 'http', status: 503 });
    await expect(make(async () => { throw new TypeError('x'); }).search({ text: 'abc' })).rejects.toMatchObject({ kind: 'network' });
    await expect(make(async () => new Response('<html>')).search({ text: 'abc' })).rejects.toMatchObject({ kind: 'invalid' });
    await expect(make(async () => new Response('{"x":1}')).search({ text: 'abc' })).rejects.toMatchObject({ kind: 'invalid' });
    const slow = make((u, { signal }) => new Promise((_, r) => signal.addEventListener('abort', () => r(new Error('a')))), { timeoutMs: 10 });
    await expect(slow.search({ text: 'abc' })).rejects.toMatchObject({ kind: 'timeout' });
    await expect(make(vi.fn()).work('livro')).rejects.toBeInstanceOf(LibraryError);
  });

  it('respeita o intervalo mínimo entre requisições', async () => {
    let t = 0;
    const waits = [];
    const throttle = createThrottle(1000, { now: () => t, sleep: async (ms) => { waits.push(ms); t += ms; } });
    const starts = [];
    await Promise.all([1, 2, 3].map(() => throttle(async () => starts.push(t))));
    expect(starts).toEqual([0, 1000, 2000]);
    expect(waits).toEqual([1000, 1000]);
  });
});

describe('rotas', () => {
  it('interpreta e monta', () => {
    const hash = searchHash({ text: 'machado', mode: 'author', language: 'por', sort: 'old', page: 3 });
    expect(hash).toBe('#/busca?q=machado&campo=author&idioma=por&ordem=old&pagina=3');
    expect(parseRoute(hash)).toEqual({ name: 'search', text: 'machado', mode: 'author', language: 'por', sort: 'old', page: 3 });
    expect(parseRoute('#/busca?q=x&campo=hack&ordem=zz&pagina=-1')).toMatchObject({ mode: 'all', sort: 'relevance', page: 1 });
    expect(parseRoute('#/livro/OL1001W')).toEqual({ name: 'book', id: 'OL1001W' });
    expect(parseRoute('#/livro/abc')).toEqual({ name: 'not-found' });
    expect(parseRoute('#/estante?status=read')).toEqual({ name: 'shelf', status: 'read' });
    expect(parseRoute('#/estante?status=x').status).toBe('all');
    expect(parseRoute('')).toEqual({ name: 'home' });
  });
});

describe('estante', () => {
  const book = { id: 'OL1001W', title: 'Dom Casmurro', authors: ['Machado de Assis'], year: 1899, coverId: 9001 };

  it('adiciona, muda status, dá nota e remove', () => {
    let list = addBook([], book, 'want', 1);
    expect(list[0]).toMatchObject({ status: 'want', rating: 0, addedAt: 1 });
    list = addBook(list, book, 'reading', 2);
    expect(list).toHaveLength(1);
    expect(list[0].status).toBe('reading');
    list = setStatus(list, 'OL1001W', 'read', 3);
    list = setStatus(list, 'OL1001W', 'xx', 4);
    expect(list[0]).toMatchObject({ status: 'read', updatedAt: 3 });
    list = setRating(list, 'OL1001W', 4);
    expect(list[0].rating).toBe(4);
    expect(setRating(list, 'OL1001W', 4)[0].rating).toBe(0);
    list = addBook(list, { ...book, id: 'OL1002W', title: 'Brás Cubas' }, 'want', 5);
    expect(shelfCounts(list)).toEqual({ all: 2, want: 1, reading: 0, read: 1 });
    expect(shelfView(list, 'read').map((b) => b.id)).toEqual(['OL1001W']);
    expect(shelfView(list).map((b) => b.id)).toEqual(['OL1002W', 'OL1001W']);
    expect(removeBook(list, 'OL1001W')).toHaveLength(1);
  });

  it('salva, carrega e valida', () => {
    const data = new Map();
    const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
    saveShelf(addBook([], book, 'want', 1), storage);
    expect(loadShelf(storage)).toHaveLength(1);
    data.set(SHELF_KEY, JSON.stringify([{ id: '/works/OL1W', title: 'A', status: 'hack', rating: 9 }, { id: 'x' }, { id: 'OL1W' }]));
    expect(loadShelf(storage)).toEqual([{ id: 'OL1W', title: 'A', authors: [], year: null, coverId: null, status: 'want', rating: 0, addedAt: 0, updatedAt: 0 }]);
  });

  it('exporta e importa backup', () => {
    const list = addBook([], book, 'read', 1);
    const { books, ignored } = importShelf(exportShelf(list));
    expect(books).toEqual(list);
    expect(ignored).toBe(0);
    expect(() => importShelf('{')).toThrow(/JSON/);
    expect(() => importShelf('{"format":"outro"}')).toThrow(/backup/);
    expect(importShelf(JSON.stringify({ format: 'estante', books: [{ id: 'x' }, ...list] })).ignored).toBe(1);
  });
});
