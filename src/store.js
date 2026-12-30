import { reactive } from 'vue';
import { createLibraryClient } from './lib/openlibrary.js';
import { SHELF_KEY, addBook, loadShelf, removeBook, saveShelf, setRating, setStatus } from './lib/shelf.js';

/** Estado compartilhado: cliente da API e estante (persistida e sincronizada entre abas). */
export function createStore({ client = createLibraryClient(), storage = globalThis.localStorage, win = globalThis.window } = {}) {
  const state = reactive({ shelf: loadShelf(storage) });

  const commit = (next) => {
    state.shelf = next;
    saveShelf(next, storage);
  };

  win?.addEventListener?.('storage', (event) => {
    if (event.key === SHELF_KEY) state.shelf = loadShelf(storage);
  });

  return {
    client,
    state,
    find: (id) => state.shelf.find((b) => b.id === id) ?? null,
    add: (book, status) => commit(addBook(state.shelf, book, status)),
    remove: (id) => commit(removeBook(state.shelf, id)),
    status: (id, status) => commit(setStatus(state.shelf, id, status)),
    rate: (id, rating) => commit(setRating(state.shelf, id, rating)),
    replace: (books) => commit(books),
  };
}
