<script setup>
import { computed, ref } from 'vue';
import { STATUSES, exportShelf, importShelf, shelfCounts, shelfView } from '../lib/shelf.js';
import BookCover from './BookCover.vue';
import StarRating from './StarRating.vue';

const props = defineProps({ store: Object, status: String });
const counts = computed(() => shelfCounts(props.store.state.shelf));
const books = computed(() => shelfView(props.store.state.shelf, props.status));
const message = ref('');
const fileInput = ref(null);
const tabs = computed(() => [['all', 'Todos'], ...Object.entries(STATUSES)]);

function download() {
  const blob = new Blob([exportShelf(props.store.state.shelf)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `estante-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function upload(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  try {
    const { books: imported, ignored } = importShelf(await file.text());
    const current = new Map(props.store.state.shelf.map((b) => [b.id, b]));
    for (const b of imported) current.set(b.id, b);
    props.store.replace([...current.values()]);
    message.value = `${imported.length} ${imported.length === 1 ? 'livro importado' : 'livros importados'}${ignored ? ` (${ignored} ignorados)` : ''}.`;
  } catch (error) {
    message.value = error.message;
  }
}
</script>

<template>
  <section class="shelf" aria-labelledby="shelf-title">
    <div class="shelf__head">
      <h1 id="shelf-title" class="page-title">Minha estante</h1>
      <div class="shelf__tools">
        <button type="button" class="btn btn--ghost" :disabled="!counts.all" @click="download">Exportar</button>
        <button type="button" class="btn btn--ghost" @click="fileInput.click()">Importar</button>
        <input ref="fileInput" type="file" accept="application/json,.json" hidden data-testid="import" @change="upload" />
      </div>
    </div>
    <p v-if="message" class="notice" role="status">{{ message }}</p>

    <nav class="shelf__tabs" aria-label="Filtrar estante">
      <a v-for="[key, name] in tabs" :key="key" :href="key === 'all' ? '#/estante' : `#/estante?status=${key}`" :aria-current="status === key ? 'page' : undefined">
        {{ name }} <span class="count">{{ counts[key] }}</span>
      </a>
    </nav>

    <div v-if="!counts.all" class="state">
      Sua estante está vazia. Busque um livro e use <strong>+ Quero ler</strong> para guardá-lo aqui. Ela fica salva neste navegador.
    </div>
    <div v-else-if="!books.length" class="state">Nenhum livro com este status.</div>
    <ul v-else class="shelf__grid">
      <li v-for="b in books" :key="b.id" class="shelf-card">
        <a :href="`#/livro/${b.id}`" class="shelf-card__link">
          <BookCover :cover-id="b.coverId" :title="b.title" size="M" />
          <span class="shelf-card__title">{{ b.title }}</span>
        </a>
        <span class="shelf-card__authors">{{ b.authors.join(', ') || 'Autor desconhecido' }}{{ b.year ? ` · ${b.year}` : '' }}</span>
        <label class="shelf-select shelf-select--small">
          <span class="visually-hidden">Status de {{ b.title }}</span>
          <select :value="b.status" @change="store.status(b.id, $event.target.value)">
            <option v-for="(name, key) in STATUSES" :key="key" :value="key">{{ name }}</option>
          </select>
        </label>
        <StarRating :value="b.rating" :title="b.title" @rate="(n) => store.rate(b.id, n)" />
        <button type="button" class="link-btn" @click="store.remove(b.id)">Remover</button>
      </li>
    </ul>
  </section>
</template>
