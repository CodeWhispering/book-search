<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { LANGUAGES, languageLabel, lifeSpan, plural } from '../lib/labels.js';
import { workUrl, yearOf } from '../lib/openlibrary.js';
import { searchHash } from '../lib/route.js';
import BookCover from './BookCover.vue';
import ShelfControl from './ShelfControl.vue';
import StarRating from './StarRating.vue';

const props = defineProps({ id: String, store: Object });
const state = ref({ loading: true, error: null, work: null });
let controller = null;

async function load() {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  state.value = { loading: true, error: null, work: null };
  try {
    const work = await props.store.client.work(props.id, { signal });
    if (!signal.aborted) {
      state.value = { loading: false, error: null, work };
      document.title = `${work.title} — Estante`;
    }
  } catch (error) {
    if (!signal.aborted && error.kind !== 'aborted') state.value = { loading: false, error, work: null };
  }
}

watch(() => props.id, load, { immediate: true });
onBeforeUnmount(() => controller?.abort());

const work = computed(() => state.value.work);
const shelfBook = computed(() => {
  const w = work.value;
  if (!w) return null;
  const years = [yearOf(w.firstPublished), ...w.editions.map((e) => e.year)].filter(Boolean);
  return {
    id: w.id,
    title: w.title,
    authors: w.authors.map((a) => a.name),
    year: years.length ? Math.min(...years) : null,
    coverId: w.coverId ?? w.editions.find((e) => e.coverId)?.coverId ?? null,
  };
});
const saved = computed(() => (work.value ? props.store.find(work.value.id) : null));
const paragraphs = computed(() => (work.value?.description ?? '').split(/\n{2,}/).filter(Boolean));
</script>

<template>
  <div v-if="state.loading" class="state" aria-busy="true">Abrindo o livro…</div>

  <div v-else-if="state.error" class="state state--error" role="alert">
    <p class="state__title">{{ state.error.kind === 'not-found' ? 'Livro não encontrado' : 'Não foi possível abrir o livro' }}</p>
    <p>{{ state.error.message }}</p>
    <button v-if="state.error.kind !== 'not-found'" type="button" class="btn" @click="load">Tentar novamente</button>
  </div>

  <article v-else class="detail">
    <div class="detail__aside">
      <BookCover :cover-id="shelfBook.coverId" :title="work.title" size="L" />
      <ShelfControl :store="store" :book="shelfBook" />
      <div v-if="saved" class="detail__rating">
        <span class="label">Sua nota</span>
        <StarRating :value="saved.rating" :title="work.title" @rate="(n) => store.rate(work.id, n)" />
      </div>
      <a class="detail__ol" :href="workUrl(work.id)" target="_blank" rel="noopener noreferrer">Ver no Open Library ↗</a>
    </div>

    <div class="detail__main">
      <p class="eyebrow">Obra</p>
      <h1 class="detail__title">{{ work.title }}</h1>
      <p v-if="work.subtitle" class="detail__subtitle">{{ work.subtitle }}</p>
      <p class="detail__authors">
        <template v-if="work.authors.length">
          <span v-for="(a, i) in work.authors" :key="a.id">
            <template v-if="i">, </template>
            <a :href="searchHash({ text: a.name, mode: 'author' })">{{ a.name }}</a>
            <span v-if="lifeSpan(a)" class="muted"> ({{ lifeSpan(a) }})</span>
          </span>
        </template>
        <span v-else class="muted">Autor não informado</span>
      </p>
      <p class="detail__facts">
        <span v-if="work.firstPublished">Primeira publicação: {{ work.firstPublished }}</span>
        <span v-if="work.editionCount">{{ plural(work.editionCount, 'edição', 'edições') }} no catálogo</span>
      </p>

      <section class="detail__section">
        <h2>Sobre o livro</h2>
        <template v-if="paragraphs.length">
          <p v-for="(p, i) in paragraphs" :key="i" class="detail__description">{{ p }}</p>
        </template>
        <p v-else class="muted">O Open Library ainda não tem uma descrição para esta obra.</p>
      </section>

      <section v-if="work.subjects.length || work.places.length" class="detail__section">
        <h2>Assuntos</h2>
        <p class="chips">
          <a v-for="s in work.subjects" :key="s" class="chip" :href="searchHash({ text: s, mode: 'subject' })">{{ s }}</a>
        </p>
        <p v-if="work.places.length" class="muted detail__places">Lugares: {{ work.places.join(', ') }}</p>
        <p v-if="work.times.length" class="muted detail__places">Época: {{ work.times.join(', ') }}</p>
      </section>

      <section v-if="work.editions.length" class="detail__section">
        <h2>Algumas edições</h2>
        <div class="table-wrap">
          <table class="editions">
            <thead>
              <tr><th scope="col">Título</th><th scope="col">Editora</th><th scope="col">Ano</th><th scope="col">Idioma</th><th scope="col">Páginas</th><th scope="col">ISBN</th></tr>
            </thead>
            <tbody>
              <tr v-for="e in work.editions" :key="e.id">
                <td data-label="Título">{{ e.title || work.title }}</td>
                <td data-label="Editora">{{ e.publisher || '—' }}</td>
                <td data-label="Ano">{{ e.year ?? (e.date || '—') }}</td>
                <td data-label="Idioma">{{ e.languages.length ? e.languages.map((l) => LANGUAGES[l] ? languageLabel(l) : l).join(', ') : '—' }}</td>
                <td data-label="Páginas">{{ e.pages ?? '—' }}</td>
                <td data-label="ISBN" class="mono">{{ e.isbn || '—' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section v-if="work.links.length" class="detail__section">
        <h2>Links</h2>
        <ul class="links">
          <li v-for="l in work.links" :key="l.url"><a :href="l.url" target="_blank" rel="noopener noreferrer nofollow">{{ l.title }} ↗</a></li>
        </ul>
      </section>
    </div>
  </article>
</template>
