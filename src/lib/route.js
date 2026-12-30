/**
 * Rotas por hash:
 *   #/                                         início
 *   #/busca?q=machado&campo=author&idioma=por&ordem=new&pagina=2
 *   #/livro/OL45804W                           detalhes da obra
 *   #/estante?status=read                      minha estante
 */
import { SEARCH_MODES, SORTS, workId } from './openlibrary.js';
import { STATUSES } from './shelf.js';

export function parseRoute(hash) {
  const raw = String(hash ?? '').replace(/^#/, '') || '/';
  const [path, qs = ''] = raw.split('?');
  const p = new URLSearchParams(qs);
  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 'busca') {
    const page = Number(p.get('pagina'));
    return {
      name: 'search',
      text: (p.get('q') ?? '').trim(),
      mode: SEARCH_MODES[p.get('campo')] ? p.get('campo') : 'all',
      language: /^[a-z]{3}$/.test(p.get('idioma') ?? '') ? p.get('idioma') : '',
      sort: p.get('ordem') in SORTS ? p.get('ordem') : 'relevance',
      page: Number.isInteger(page) && page >= 1 && page <= 500 ? page : 1,
    };
  }
  if (parts[0] === 'livro' && workId(parts[1])) return { name: 'book', id: workId(parts[1]) };
  if (parts[0] === 'estante') return { name: 'shelf', status: STATUSES[p.get('status')] ? p.get('status') : 'all' };
  if (parts.length === 0) return { name: 'home' };
  return { name: 'not-found' };
}

export function searchHash({ text, mode = 'all', language = '', sort = 'relevance', page = 1 }) {
  const p = new URLSearchParams({ q: text });
  if (mode !== 'all') p.set('campo', mode);
  if (language) p.set('idioma', language);
  if (sort !== 'relevance') p.set('ordem', sort);
  if (page > 1) p.set('pagina', String(page));
  return `#/busca?${p}`;
}
