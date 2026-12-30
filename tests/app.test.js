// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp, nextTick } from 'vue';
import App from '../src/App.vue';
import { createLibraryClient } from '../src/lib/openlibrary.js';
import { SHELF_KEY } from '../src/lib/shelf.js';
import { createStore } from '../src/store.js';
import { createFakeOpenLibrary } from './fake-openlibrary.js';

let app;
let root;
let fake;
const $ = (s) => root.querySelector(s);
const $$ = (s) => [...root.querySelectorAll(s)];
const text = (s) => $(s)?.textContent.trim();
const flush = async () => {
  for (let i = 0; i < 4; i += 1) {
    await nextTick();
    await new Promise((r) => setTimeout(r, 0));
  }
};
async function waitFor(check, tries = 50) {
  for (let i = 0; i < tries; i += 1) {
    await flush();
    try {
      check();
      return;
    } catch (error) {
      if (i === tries - 1) throw error;
    }
  }
}
async function go(hash) {
  window.location.hash = hash;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  await flush();
}

function mount() {
  fake = createFakeOpenLibrary();
  const store = createStore({ client: createLibraryClient({ fetchImpl: fake.fetchImpl, throttle: (task) => task() }), storage: localStorage, win: window });
  root = document.createElement('div');
  document.body.append(root);
  app = createApp(App, { store });
  app.mount(root);
  return store;
}

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '#/');
  window.scrollTo = () => {};
});
afterEach(() => {
  app.unmount();
  root.remove();
});

describe('Estante', () => {
  it('abre com a busca e sugestões', () => {
    mount();
    expect(text('.intro__title')).toBe('Encontre o próximo livro da sua estante.');
    expect($$('.ideas .chip').map((c) => c.textContent)).toContain('Machado de Assis');
  });

  it('valida a busca antes de chamar a API', async () => {
    mount();
    $('#search-text').value = 'a';
    $('#search-text').dispatchEvent(new Event('input'));
    $('form.search').dispatchEvent(new Event('submit', { cancelable: true }));
    await flush();
    expect(text('#search-error')).toBe('Digite pelo menos 2 caracteres.');
    expect(fake.calls).toHaveLength(0);
  });

  it('busca e mostra resultados com capa, autores e e-book', async () => {
    mount();
    $('#search-text').value = 'dom casmurro';
    $('#search-text').dispatchEvent(new Event('input'));
    $('form.search').dispatchEvent(new Event('submit', { cancelable: true }));
    expect(window.location.hash).toBe('#/busca?q=dom+casmurro');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitFor(() => expect($$('.row')).toHaveLength(4));
    expect(text('.results__count')).toBe('4 resultados para “dom casmurro”');
    const first = $('.row');
    expect(first.querySelector('.row__title').textContent.trim()).toBe('Dom Casmurro');
    expect(first.querySelector('img').getAttribute('src')).toBe('https://covers.openlibrary.org/b/id/9001-M.jpg');
    expect(first.querySelector('.tag--ebook').textContent).toBe('Leitura gratuita');
    expect(first.querySelector('.row__meta').textContent).toContain('87 edições');
    expect($$('.row')[3].querySelector('[role="img"]').getAttribute('aria-label')).toBe('Dom Casmurro: edição comentada (sem capa)');
  });

  it('pagina resultados e muda filtros', async () => {
    mount();
    await go('#/busca?q=science+fiction&campo=subject');
    await waitFor(() => expect($$('.row')).toHaveLength(20));
    expect(text('.results__count')).toContain('45 resultados');
    expect(text('.pager__info')).toBe('1 / 3');
    await go($('.pager a').getAttribute('href'));
    await waitFor(() => expect(text('.pager__info')).toBe('2 / 3'));
    expect(fake.calls.at(-1).searchParams.get('page')).toBe('2');

    const lang = $$('.search__filters select')[0];
    lang.value = 'por';
    lang.dispatchEvent(new Event('change'));
    await flush();
    expect(window.location.hash).toBe('#/busca?q=science+fiction&campo=subject&idioma=por');
  });

  it('busca sem resultados', async () => {
    mount();
    await go('#/busca?q=xyzxyz');
    await waitFor(() => expect(text('.results .state')).toMatch(/Nada encontrado para “xyzxyz”/));
  });

  it('guarda na estante pela lista e altera o status', async () => {
    const store = mount();
    await go('#/busca?q=dom+casmurro');
    await waitFor(() => expect($$('.row')).toHaveLength(4));
    $('.row .btn--primary').click();
    await flush();
    expect(store.state.shelf[0]).toMatchObject({ id: 'OL1001W', status: 'want', year: 1899 });
    expect(text('.top__nav .count')).toBe('1');
    const select = $('.row select');
    select.value = 'read';
    select.dispatchEvent(new Event('change'));
    await flush();
    expect(JSON.parse(localStorage.getItem(SHELF_KEY))[0].status).toBe('read');
    expect($('.top__nav .count')).toBeNull();
  });

  it('abre os detalhes da obra', async () => {
    mount();
    await go('#/livro/OL1001W');
    await waitFor(() => expect(text('.detail__title')).toBe('Dom Casmurro'));
    expect(text('.detail__authors')).toBe('Machado de Assis (1839–1908)');
    expect($('.detail__authors a').getAttribute('href')).toBe('#/busca?q=Machado+de+Assis&campo=author');
    expect(text('.detail__facts')).toContain('87 edições no catálogo');
    expect($$('.detail__description')).toHaveLength(2);
    expect($('.detail__section').textContent).not.toContain('Contém');
    expect($$('.editions tbody tr')).toHaveLength(3);
    expect($$('.chips .chip').map((c) => c.textContent)).toContain('Jealousy');
    expect(document.title).toBe('Dom Casmurro — Estante');

    $('.detail__aside .btn--primary').click();
    await flush();
    $$('.stars__star')[3].click();
    await flush();
    expect(JSON.parse(localStorage.getItem(SHELF_KEY))[0]).toMatchObject({ rating: 4, coverId: 9001 });
  });

  it('obra inexistente e falha de rede', async () => {
    mount();
    await go('#/livro/OL404W');
    await waitFor(() => expect(text('.state__title')).toBe('Livro não encontrado'));
    expect($('.state .btn')).toBeNull();
    fake.state.offline = true;
    await go('#/busca?q=dom+casmurro');
    await waitFor(() => expect(text('.state__title')).toBe('A busca não funcionou'));
    fake.state.offline = false;
    $('.state .btn').click();
    await waitFor(() => expect($$('.row')).toHaveLength(4));
  });

  it('estante: abas, nota, remover, exportar e importar', async () => {
    const store = mount();
    store.add({ id: 'OL1001W', title: 'Dom Casmurro', authors: ['Machado de Assis'], year: 1899, coverId: 9001 }, 'read');
    store.add({ id: 'OL1002W', title: 'Memórias póstumas de Brás Cubas', authors: ['Machado de Assis'], year: 1881 }, 'want');
    await go('#/estante');
    expect($$('.shelf-card')).toHaveLength(2);
    expect($$('.shelf__tabs a').map((a) => a.textContent.replace(/\s+/g, ' ').trim())).toEqual(['Todos 2', 'Quero ler 1', 'Lendo 0', 'Lido 1']);
    await go('#/estante?status=read');
    expect($$('.shelf-card')).toHaveLength(1);
    await go('#/estante?status=reading');
    expect(text('.shelf .state')).toBe('Nenhum livro com este status.');

    await go('#/estante');
    URL.createObjectURL = () => 'blob:x';
    URL.revokeObjectURL = () => {};
    $$('.shelf__tools .btn')[0].click();

    const backup = JSON.stringify({ format: 'estante', books: [{ id: 'OL1003W', title: 'Quincas Borba', status: 'reading' }, { id: 'nada' }] });
    const input = $('[data-testid="import"]');
    Object.defineProperty(input, 'files', { value: [new File([backup], 'estante.json')], configurable: true });
    input.dispatchEvent(new Event('change'));
    await waitFor(() => expect(text('.notice')).toBe('1 livro importado (1 ignorados).'));
    expect($$('.shelf-card')).toHaveLength(3);

    $('.shelf-card .link-btn').click();
    await flush();
    expect($$('.shelf-card')).toHaveLength(2);
  });
});
