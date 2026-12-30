/**
 * Cliente da API aberta do Open Library (https://openlibrary.org/developers/api).
 *
 * - Busca:   GET https://openlibrary.org/search.json?q=…&fields=…&page=…&limit=…
 * - Obra:    GET https://openlibrary.org/works/{OLID}.json
 * - Autor:   GET https://openlibrary.org/authors/{OLID}.json
 * - Edições: GET https://openlibrary.org/works/{OLID}/editions.json?limit=…
 * - Capas:   https://covers.openlibrary.org/b/id/{cover_i}-{S|M|L}.jpg
 *
 * Boas práticas pedidas pelo Open Library e seguidas aqui: no máximo uma
 * requisição por segundo (fila com intervalo mínimo), pedir só os campos
 * necessários (`fields`) e guardar respostas em cache para não repetir
 * consultas. O navegador não permite definir o cabeçalho User-Agent pelo
 * fetch; por isso o ritmo das requisições é controlado pelo próprio app.
 */

export const OL_URL = 'https://openlibrary.org';
export const COVERS_URL = 'https://covers.openlibrary.org';
export const PAGE_SIZE = 20;

export const SEARCH_FIELDS = [
  'key',
  'title',
  'subtitle',
  'author_name',
  'author_key',
  'first_publish_year',
  'cover_i',
  'edition_count',
  'language',
  'subject',
  'ebook_access',
  'number_of_pages_median',
  'ratings_average',
  'ratings_count',
];

/** Onde procurar o texto digitado. "q" busca em tudo. */
export const SEARCH_MODES = { all: 'q', title: 'title', author: 'author', subject: 'subject' };
export const SORTS = { relevance: null, new: 'new', old: 'old', editions: 'editions' };

export class LibraryError extends Error {
  /** @param {'network'|'timeout'|'http'|'invalid'|'aborted'|'not-found'|'rate-limited'} kind */
  constructor(message, kind, details = {}) {
    super(message, { cause: details.cause });
    this.name = 'LibraryError';
    this.kind = kind;
    this.status = details.status;
  }
}

// ---------------------------------------------------------------- normalização

const str = (v) => (typeof v === 'string' ? v.trim() : '');
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const strings = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim()) : []);

/** "/works/OL45804W" → "OL45804W" (ou null se não for um id de obra). */
export function workId(key) {
  const m = /^(?:\/works\/)?(OL\d+W)$/.exec(String(key ?? ''));
  return m ? m[1] : null;
}

export function authorId(key) {
  const m = /^(?:\/authors\/)?(OL\d+A)$/.exec(String(key ?? ''));
  return m ? m[1] : null;
}

export function normalizeDoc(doc) {
  const id = workId(doc?.key);
  if (!id || !str(doc.title)) return null;
  return {
    id,
    title: str(doc.title),
    subtitle: str(doc.subtitle),
    authors: strings(doc.author_name).slice(0, 5),
    authorIds: strings(doc.author_key).map(authorId).filter(Boolean).slice(0, 5),
    year: Number.isInteger(doc.first_publish_year) ? doc.first_publish_year : null,
    coverId: Number.isInteger(doc.cover_i) && doc.cover_i > 0 ? doc.cover_i : null,
    editions: num(doc.edition_count) ?? 0,
    languages: strings(doc.language).filter((l) => /^[a-z]{3}$/.test(l)),
    subjects: strings(doc.subject).slice(0, 6),
    ebook: ['public', 'borrowable', 'printdisabled', 'no_ebook'].includes(doc.ebook_access) ? doc.ebook_access : 'no_ebook',
    pages: num(doc.number_of_pages_median),
    rating: num(doc.ratings_average),
    ratingCount: num(doc.ratings_count) ?? 0,
  };
}

/** Texto da descrição: pode vir como string ou como { type: "/type/text", value }. */
export function textValue(v) {
  if (typeof v === 'string') return v;
  if (v && typeof v.value === 'string') return v.value;
  return '';
}

/**
 * Limpa descrições do Open Library: remove links em Markdown, notas de
 * referência ("[1]: https://…") e o bloco de "contém/fontes" após "----------".
 */
export function cleanDescription(raw) {
  let text = textValue(raw).replace(/\r\n/g, '\n');
  text = text.split(/\n-{5,}\n?/)[0];
  text = text
    .replace(/^\s*\[\d+\]:\s*\S+.*$/gm, '')
    .replace(/\s*\(\[([^\]]+)\]\[\d+\]\)/g, '')
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|\/)[^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\[\d+\]/g, '$1')
    .replace(/\n{3,}/g, '\n\n');
  return text.trim();
}

/** Ano de um texto de data livre ("March 1899", "1899", "c1990"). */
export function yearOf(text) {
  const m = /(1[5-9]\d\d|20\d\d)/.exec(String(text ?? ''));
  return m ? Number(m[1]) : null;
}

export function normalizeEdition(e) {
  const key = /^\/books\/(OL\d+M)$/.exec(e?.key ?? '')?.[1];
  if (!key) return null;
  const isbn = strings(e.isbn_13)[0] ?? strings(e.isbn_10)[0] ?? '';
  return {
    id: key,
    title: str(e.title),
    publisher: strings(e.publishers)[0] ?? '',
    date: str(e.publish_date),
    year: yearOf(e.publish_date),
    pages: Number.isInteger(e.number_of_pages) && e.number_of_pages > 0 ? e.number_of_pages : null,
    isbn: /^[\dX-]{10,17}$/.test(isbn) ? isbn : '',
    languages: (Array.isArray(e.languages) ? e.languages : []).map((l) => /^\/languages\/([a-z]{3})$/.exec(l?.key ?? '')?.[1]).filter(Boolean),
    coverId: (Array.isArray(e.covers) ? e.covers : []).find((c) => Number.isInteger(c) && c > 0) ?? null,
  };
}

export function normalizeAuthor(raw) {
  const id = authorId(raw?.key);
  if (!id) return null;
  return {
    id,
    name: str(raw.name) || str(raw.personal_name) || 'Autor desconhecido',
    birth: str(raw.birth_date),
    death: str(raw.death_date),
  };
}

export function normalizeWork(work, { authors = [], editions = [] } = {}) {
  const id = workId(work?.key);
  if (!id || !str(work.title)) throw new LibraryError('Obra em formato inesperado.', 'invalid');
  return {
    id,
    title: str(work.title),
    subtitle: str(work.subtitle),
    description: cleanDescription(work.description),
    firstPublished: str(work.first_publish_date),
    subjects: strings(work.subjects).slice(0, 16),
    places: strings(work.subject_places).slice(0, 6),
    times: strings(work.subject_times).slice(0, 6),
    coverId: (Array.isArray(work.covers) ? work.covers : []).find((c) => Number.isInteger(c) && c > 0) ?? null,
    authors,
    editions: editions.map(normalizeEdition).filter(Boolean),
    editionCount: null,
    links: (Array.isArray(work.links) ? work.links : [])
      .filter((l) => /^https?:\/\//.test(l?.url ?? '') && str(l.title))
      .slice(0, 5)
      .map((l) => ({ title: str(l.title), url: l.url })),
  };
}

// ---------------------------------------------------------------- parâmetros

/**
 * Monta os parâmetros de busca.
 * @param {{ text: string, mode?: string, language?: string, sort?: string, page?: number }} query
 */
export function buildSearchParams({ text, mode = 'all', language = '', sort = 'relevance', page = 1 }) {
  const value = String(text ?? '').trim().replace(/\s+/g, ' ');
  if (value.length < 2) throw new LibraryError('Digite pelo menos 2 caracteres.', 'invalid');
  if (value.length > 150) throw new LibraryError('Busca longa demais.', 'invalid');
  const field = SEARCH_MODES[mode];
  if (!field) throw new LibraryError('Tipo de busca inválido.', 'invalid');
  if (!(sort in SORTS)) throw new LibraryError('Ordenação inválida.', 'invalid');
  if (language && !/^[a-z]{3}$/.test(language)) throw new LibraryError('Idioma inválido.', 'invalid');
  if (!Number.isInteger(page) || page < 1 || page > 500) throw new LibraryError('Página inválida.', 'invalid');

  const params = new URLSearchParams();
  // O filtro de idioma entra na consulta Solr ("language:por"); "lang" só dá preferência às edições.
  if (field === 'q') params.set('q', language ? `${value} language:${language}` : value);
  else {
    params.set(field, value);
    if (language) params.set('q', `language:${language}`);
  }
  params.set('fields', SEARCH_FIELDS.join(','));
  params.set('limit', String(PAGE_SIZE));
  params.set('page', String(page));
  if (SORTS[sort]) params.set('sort', SORTS[sort]);
  params.set('lang', 'pt');
  return params;
}

// ---------------------------------------------------------------- cliente

/** Fila que garante um intervalo mínimo entre requisições. */
export function createThrottle(minIntervalMs, { now = () => Date.now(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  let last = -Infinity;
  let chain = Promise.resolve();
  return function schedule(task) {
    const run = chain.then(async () => {
      const wait = last + minIntervalMs - now();
      if (wait > 0) await sleep(wait);
      last = now();
    });
    chain = run.catch(() => {});
    return run.then(task);
  };
}

export function createLibraryClient({
  fetchImpl = (...args) => globalThis.fetch(...args),
  baseUrl = OL_URL,
  timeoutMs = 12000,
  minIntervalMs = 1000,
  cacheTtlMs = 60 * 60 * 1000,
  now = () => Date.now(),
  throttle = createThrottle(minIntervalMs),
} = {}) {
  const cache = new Map();

  async function getJson(path, { signal } = {}) {
    const url = baseUrl + path;
    const hit = cache.get(url);
    if (hit && hit.expires > now()) return hit.value;

    const value = await throttle(async () => {
      if (signal?.aborted) throw new LibraryError('Consulta cancelada.', 'aborted');
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);
      const onAbort = () => controller.abort();
      signal?.addEventListener('abort', onAbort, { once: true });
      try {
        let response;
        try {
          response = await fetchImpl(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
        } catch (error) {
          if (timedOut) throw new LibraryError('O Open Library demorou demais para responder. Ele às vezes fica lento; tente de novo.', 'timeout', { cause: error });
          if (controller.signal.aborted) throw new LibraryError('Consulta cancelada.', 'aborted', { cause: error });
          throw new LibraryError('Sem conexão com o Open Library.', 'network', { cause: error });
        }
        if (response.status === 404) throw new LibraryError('Não encontrado no Open Library.', 'not-found', { status: 404 });
        if (response.status === 429) throw new LibraryError('Muitas consultas seguidas. Aguarde alguns segundos.', 'rate-limited', { status: 429 });
        if (!response.ok) throw new LibraryError(`O Open Library respondeu com erro ${response.status}.`, 'http', { status: response.status });
        try {
          return await response.json();
        } catch (error) {
          throw new LibraryError('Resposta inesperada do Open Library.', 'invalid', { cause: error });
        }
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener('abort', onAbort);
      }
    });

    cache.set(url, { value, expires: now() + cacheTtlMs });
    if (cache.size > 200) cache.delete(cache.keys().next().value);
    return value;
  }

  return {
    /** @returns {Promise<{ total: number, page: number, pages: number, results: object[] }>} */
    async search(query, { signal } = {}) {
      const params = buildSearchParams(query);
      const body = await getJson(`/search.json?${params}`, { signal });
      if (!body || !Array.isArray(body.docs)) throw new LibraryError('Resposta de busca em formato inesperado.', 'invalid');
      const total = num(body.numFound) ?? num(body.num_found) ?? body.docs.length;
      const page = Number(params.get('page'));
      return {
        total,
        page,
        // A API não devolve resultados além de ~10.000 itens; limitamos a paginação.
        pages: Math.max(1, Math.min(Math.ceil(total / PAGE_SIZE), 500)),
        results: body.docs.map(normalizeDoc).filter(Boolean),
      };
    },

    /** Obra + autores + primeiras edições. Autores e edições são opcionais: se falharem, a obra ainda aparece. */
    async work(id, { signal } = {}) {
      const wid = workId(id);
      if (!wid) throw new LibraryError('Identificador de obra inválido.', 'invalid');
      const work = await getJson(`/works/${wid}.json`, { signal });
      // Obras mescladas viram redirecionamentos: { type: { key: "/type/redirect" }, location: "/works/OL…W" }
      if (work?.type?.key === '/type/redirect' && workId(work.location)) return this.work(workId(work.location), { signal });

      const authorIds = (Array.isArray(work?.authors) ? work.authors : [])
        .map((a) => authorId(a?.author?.key ?? a?.key))
        .filter(Boolean)
        .slice(0, 3);
      const authors = [];
      for (const aid of authorIds) {
        try {
          const a = normalizeAuthor(await getJson(`/authors/${aid}.json`, { signal }));
          if (a) authors.push(a);
        } catch (error) {
          if (error.kind === 'aborted') throw error;
        }
      }
      let editions = [];
      let editionCount = null;
      try {
        const e = await getJson(`/works/${wid}/editions.json?limit=8`, { signal });
        editions = Array.isArray(e?.entries) ? e.entries : [];
        editionCount = num(e?.size);
      } catch (error) {
        if (error.kind === 'aborted') throw error;
      }
      return { ...normalizeWork(work, { authors, editions }), editionCount };
    },
  };
}

/** URL da capa pelo id (S = pequena, M = média, L = grande). */
export function coverUrl(coverId, size = 'M') {
  return Number.isInteger(coverId) && coverId > 0 ? `${COVERS_URL}/b/id/${coverId}-${size}.jpg` : null;
}

export function workUrl(id) {
  return `${OL_URL}/works/${id}`;
}
