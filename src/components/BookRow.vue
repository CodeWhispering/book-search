<script setup>
import { EBOOK_LABELS, languagesSummary, plural } from '../lib/labels.js';
import BookCover from './BookCover.vue';
import ShelfControl from './ShelfControl.vue';

defineProps({ book: Object, store: Object });
</script>

<template>
  <li class="row">
    <a :href="`#/livro/${book.id}`" class="row__cover" tabindex="-1" aria-hidden="true">
      <BookCover :cover-id="book.coverId" :title="book.title" size="M" />
    </a>
    <div class="row__body">
      <h3 class="row__title">
        <a :href="`#/livro/${book.id}`">{{ book.title }}</a>
      </h3>
      <p v-if="book.subtitle" class="row__subtitle">{{ book.subtitle }}</p>
      <p class="row__authors">{{ book.authors.length ? book.authors.join(', ') : 'Autor desconhecido' }}</p>
      <p class="row__meta">
        <span v-if="book.year">{{ book.year }}</span>
        <span v-if="book.editions">{{ plural(book.editions, 'edição', 'edições') }}</span>
        <span v-if="book.languages.length">{{ languagesSummary(book.languages) }}</span>
        <span v-if="book.pages">~{{ book.pages }} páginas</span>
      </p>
      <p class="row__tags">
        <span v-if="EBOOK_LABELS[book.ebook]" class="tag tag--ebook">{{ EBOOK_LABELS[book.ebook] }}</span>
        <span v-for="s in book.subjects.slice(0, 3)" :key="s" class="tag">{{ s }}</span>
      </p>
    </div>
    <ShelfControl :store="store" :book="book" compact />
  </li>
</template>
