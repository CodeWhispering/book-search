<script setup>
import { ref, watch } from 'vue';
import { LANGUAGE_FILTERS, languageLabel } from '../lib/labels.js';
import { searchHash } from '../lib/route.js';

const props = defineProps({ route: Object, large: Boolean });
const text = ref('');
const mode = ref('all');
const language = ref('');
const sort = ref('relevance');
const error = ref('');

watch(
  () => props.route,
  (r) => {
    if (r.name !== 'search') return;
    text.value = r.text;
    mode.value = r.mode;
    language.value = r.language;
    sort.value = r.sort;
  },
  { immediate: true },
);

function submit() {
  const value = text.value.trim();
  if (value.length < 2) {
    error.value = 'Digite pelo menos 2 caracteres.';
    return;
  }
  error.value = '';
  window.location.hash = searchHash({ text: value, mode: mode.value, language: language.value, sort: sort.value });
}

// Filtros mudam a busca atual na hora (voltando para a página 1).
function refine() {
  if (props.route.name === 'search' && props.route.text) submit();
}
</script>

<template>
  <form class="search" :class="{ 'search--large': large }" role="search" novalidate @submit.prevent="submit">
    <div class="search__bar">
      <label class="visually-hidden" for="search-mode">Buscar por</label>
      <select id="search-mode" v-model="mode" class="search__mode">
        <option value="all">Tudo</option>
        <option value="title">Título</option>
        <option value="author">Autor</option>
        <option value="subject">Assunto</option>
      </select>
      <label class="visually-hidden" for="search-text">Termo de busca</label>
      <input
        id="search-text"
        v-model="text"
        type="search"
        maxlength="150"
        autocomplete="off"
        placeholder="Título, autor ou assunto…"
        :aria-invalid="error ? 'true' : undefined"
        aria-describedby="search-error"
        @input="error = ''"
      />
      <button type="submit" class="btn btn--primary">Buscar</button>
    </div>
    <p id="search-error" class="field-error" role="alert">{{ error }}</p>
    <div class="search__filters">
      <label>
        <span>Idioma</span>
        <select v-model="language" @change="refine">
          <option value="">Qualquer</option>
          <option v-for="code in LANGUAGE_FILTERS" :key="code" :value="code">{{ languageLabel(code) }}</option>
        </select>
      </label>
      <label>
        <span>Ordenar</span>
        <select v-model="sort" @change="refine">
          <option value="relevance">Relevância</option>
          <option value="new">Mais recentes</option>
          <option value="old">Mais antigos</option>
          <option value="editions">Mais edições</option>
        </select>
      </label>
    </div>
  </form>
</template>
