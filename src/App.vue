<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { parseRoute, searchHash } from './lib/route.js';
import BookDetail from './components/BookDetail.vue';
import SearchForm from './components/SearchForm.vue';
import SearchResults from './components/SearchResults.vue';
import ShelfView from './components/ShelfView.vue';

const props = defineProps({ store: Object });
const route = ref(parseRoute(window.location.hash));
const onHash = () => {
  route.value = parseRoute(window.location.hash);
  window.scrollTo?.(0, 0);
};
onMounted(() => window.addEventListener('hashchange', onHash));
onBeforeUnmount(() => window.removeEventListener('hashchange', onHash));

const toRead = computed(() => props.store.state.shelf.filter((b) => b.status !== 'read').length);

const IDEAS = [
  { label: 'Machado de Assis', text: 'Machado de Assis', mode: 'author' },
  { label: 'Clarice Lispector', text: 'Clarice Lispector', mode: 'author' },
  { label: 'Ficção científica', text: 'science fiction', mode: 'subject' },
  { label: 'Dom Casmurro', text: 'Dom Casmurro', mode: 'title' },
  { label: 'Programação', text: 'computer programming', mode: 'subject' },
  { label: 'Livros em português', text: 'romance', mode: 'all', language: 'por' },
];

const showForm = computed(() => ['home', 'search'].includes(route.value.name));
</script>

<template>
  <div class="app">
    <header class="top">
      <a class="brand" href="#/">
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <rect x="4" y="6" width="5" height="21" rx="1" />
          <rect x="11" y="4" width="5" height="23" rx="1" />
          <rect x="18" y="8" width="4" height="19" rx="1" />
          <rect x="23.5" y="7" width="4" height="20" rx="1" transform="rotate(12 25.5 17)" />
        </svg>
        Estante
      </a>
      <nav class="top__nav" aria-label="Principal">
        <a href="#/" :aria-current="showForm ? 'page' : undefined">Buscar</a>
        <a href="#/estante" :aria-current="route.name === 'shelf' ? 'page' : undefined">
          Minha estante <span v-if="toRead" class="count">{{ toRead }}</span>
        </a>
      </nav>
    </header>

    <main class="main">
      <section v-if="route.name === 'home'" class="intro">
        <p class="eyebrow">Mais de 20 milhões de livros no Open Library</p>
        <h1 class="intro__title">Encontre o próximo livro da sua estante.</h1>
      </section>

      <SearchForm v-if="showForm" :route="route" :large="route.name === 'home'" />

      <section v-if="route.name === 'home'" class="ideas" aria-labelledby="ideas-title">
        <h2 id="ideas-title" class="label">Comece por aqui</h2>
        <p class="chips">
          <a v-for="idea in IDEAS" :key="idea.label" class="chip" :href="searchHash(idea)">{{ idea.label }}</a>
        </p>
      </section>

      <SearchResults v-else-if="route.name === 'search' && route.text" :route="route" :store="store" />
      <BookDetail v-else-if="route.name === 'book'" :id="route.id" :store="store" />
      <ShelfView v-else-if="route.name === 'shelf'" :store="store" :status="route.status" />
      <div v-else-if="route.name === 'not-found'" class="state">Página não encontrada. <a href="#/">Voltar à busca</a></div>
    </main>

    <footer class="foot">
      <p>
        Dados e capas: <a href="https://openlibrary.org" target="_blank" rel="noopener noreferrer">Open Library</a>, um projeto do Internet Archive.
        Os dados bibliográficos são de domínio público (CC0).
      </p>
      <p>Projeto de portfólio · <a href="https://github.com/CodeWhispering/book-search" target="_blank" rel="noopener noreferrer">código-fonte</a></p>
    </footer>
  </div>
</template>
