<script setup>
import { onBeforeUnmount, ref, watch } from 'vue';
import { plural } from '../lib/labels.js';
import { searchHash } from '../lib/route.js';
import BookRow from './BookRow.vue';

const props = defineProps({ route: Object, store: Object });
const state = ref({ loading: true, error: null, data: null });
let controller = null;

async function run() {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  state.value = { loading: true, error: null, data: state.value.data };
  document.title = `“${props.route.text}” — Estante`;
  try {
    const data = await props.store.client.search(props.route, { signal });
    if (!signal.aborted) state.value = { loading: false, error: null, data };
  } catch (error) {
    if (!signal.aborted && error.kind !== 'aborted') state.value = { loading: false, error, data: null };
  }
}

watch(() => JSON.stringify(props.route), run, { immediate: true });
onBeforeUnmount(() => controller?.abort());

const pageHash = (page) => searchHash({ ...props.route, page });
</script>

<template>
  <section class="results" aria-labelledby="results-title" :aria-busy="state.loading">
    <h1 id="results-title" class="visually-hidden">Resultados da busca</h1>

    <div v-if="state.error" class="state state--error" role="alert">
      <p class="state__title">A busca não funcionou</p>
      <p>{{ state.error.message }}</p>
      <button v-if="state.error.kind !== 'invalid'" type="button" class="btn" @click="run">Tentar novamente</button>
    </div>

    <template v-else-if="state.data">
      <p class="results__count" aria-live="polite">
        <template v-if="state.data.total">
          {{ plural(state.data.total, 'resultado', 'resultados') }} para “{{ route.text }}”
          <span v-if="state.data.pages > 1" class="muted">· página {{ route.page }} de {{ state.data.pages }}</span>
        </template>
      </p>
      <div v-if="!state.data.results.length" class="state">
        Nada encontrado para “{{ route.text }}”. Confira a grafia, tente outro tipo de busca ou remova o filtro de idioma.
      </div>
      <ol v-else class="results__list" :class="{ 'is-loading': state.loading }" :start="(route.page - 1) * 20 + 1">
        <BookRow v-for="book in state.data.results" :key="book.id" :book="book" :store="store" />
      </ol>
      <nav v-if="state.data.pages > 1" class="pager" aria-label="Páginas de resultados">
        <a v-if="route.page > 1" class="btn" :href="pageHash(route.page - 1)">← Anterior</a>
        <span class="pager__info">{{ route.page }} / {{ state.data.pages }}</span>
        <a v-if="route.page < state.data.pages" class="btn" :href="pageHash(route.page + 1)">Próxima →</a>
      </nav>
    </template>

    <div v-else class="state" aria-busy="true">Procurando nas estantes do Open Library…</div>
  </section>
</template>
