<script setup>
import { computed } from 'vue';
import { STATUSES } from '../lib/shelf.js';

const props = defineProps({ store: Object, book: Object, compact: Boolean });
const saved = computed(() => props.store.find(props.book.id));
const label = computed(() => (saved.value ? STATUSES[saved.value.status] : 'Quero ler'));

function onChange(event) {
  const value = event.target.value;
  if (value === 'remove') props.store.remove(props.book.id);
  else props.store.add(props.book, value);
}
</script>

<template>
  <div class="shelf-control" :class="{ 'is-saved': saved, 'is-compact': compact }">
    <button v-if="!saved" type="button" class="btn btn--primary" :aria-label="`Guardar ${book.title} em Quero ler`" @click="store.add(book, 'want')">
      + {{ label }}
    </button>
    <label v-else class="shelf-select">
      <span class="visually-hidden">Status de leitura de {{ book.title }}</span>
      <select :value="saved.status" @change="onChange">
        <option v-for="(name, key) in STATUSES" :key="key" :value="key">✓ {{ name }}</option>
        <option value="remove">Remover da estante</option>
      </select>
    </label>
  </div>
</template>
