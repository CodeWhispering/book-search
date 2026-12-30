/** "Minha estante": livros guardados no navegador, com status de leitura e nota pessoal. */
import { workId } from './openlibrary.js';

export const SHELF_KEY = 'estante:livros:v1';
export const STATUSES = { want: 'Quero ler', reading: 'Lendo', read: 'Lido' };

const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export function sanitizeBook(raw) {
  const id = workId(raw?.id);
  if (!id) return null;
  return {
    id,
    title: text(raw.title, 300) || 'Sem título',
    authors: Array.isArray(raw.authors) ? raw.authors.filter((a) => typeof a === 'string').map((a) => a.slice(0, 120)).slice(0, 5) : [],
    year: Number.isInteger(raw.year) ? raw.year : null,
    coverId: Number.isInteger(raw.coverId) && raw.coverId > 0 ? raw.coverId : null,
    status: STATUSES[raw.status] ? raw.status : 'want',
    rating: Number.isInteger(raw.rating) && raw.rating >= 1 && raw.rating <= 5 ? raw.rating : 0,
    addedAt: Number.isFinite(raw.addedAt) ? raw.addedAt : 0,
    updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0,
  };
}

export function loadShelf(storage = globalThis.localStorage) {
  try {
    const list = JSON.parse(storage?.getItem(SHELF_KEY) ?? '[]');
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    return list.map(sanitizeBook).filter((b) => b && !seen.has(b.id) && seen.add(b.id)).slice(0, 1000);
  } catch {
    return [];
  }
}

export function saveShelf(list, storage = globalThis.localStorage) {
  try {
    storage?.setItem(SHELF_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function addBook(list, book, status = 'want', now = Date.now()) {
  const existing = list.find((b) => b.id === book.id);
  if (existing) return setStatus(list, book.id, status, now);
  const item = sanitizeBook({ ...book, status, addedAt: now, updatedAt: now });
  return item ? [item, ...list] : list;
}

export function removeBook(list, id) {
  return list.filter((b) => b.id !== id);
}

export function setStatus(list, id, status, now = Date.now()) {
  if (!STATUSES[status]) return list;
  return list.map((b) => (b.id === id ? { ...b, status, updatedAt: now } : b));
}

/** Nota de 1 a 5; repetir a mesma nota a remove. */
export function setRating(list, id, rating) {
  return list.map((b) => (b.id === id ? { ...b, rating: b.rating === rating ? 0 : Math.min(5, Math.max(1, rating)) } : b));
}

export function shelfCounts(list) {
  const counts = { all: list.length, want: 0, reading: 0, read: 0 };
  for (const b of list) counts[b.status] += 1;
  return counts;
}

/** Filtra por status e ordena pela última alteração. */
export function shelfView(list, status = 'all') {
  return list.filter((b) => status === 'all' || b.status === status).sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Exporta a estante em JSON (backup) e valida a importação. */
export function exportShelf(list, now = new Date()) {
  return JSON.stringify({ format: 'estante', version: 1, exportedAt: now.toISOString(), books: list }, null, 2);
}

export function importShelf(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('O arquivo não é um JSON válido.');
  }
  if (data?.format !== 'estante' || !Array.isArray(data.books)) throw new Error('Este arquivo não é um backup da Estante.');
  const seen = new Set();
  const books = data.books.map(sanitizeBook).filter((b) => b && !seen.has(b.id) && seen.add(b.id));
  return { books, ignored: data.books.length - books.length };
}
