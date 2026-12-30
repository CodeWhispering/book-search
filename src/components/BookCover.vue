<script setup>
import { computed, ref, watch } from 'vue';
import { coverUrl } from '../lib/openlibrary.js';

const props = defineProps({ coverId: Number, title: String, size: { type: String, default: 'M' } });
const failed = ref(false);
watch(() => props.coverId, () => (failed.value = false));
const src = computed(() => (failed.value ? null : coverUrl(props.coverId, props.size)));
</script>

<template>
  <div class="cover" :class="`cover--${size}`">
    <img v-if="src" :src="src" :alt="`Capa de ${title}`" loading="lazy" decoding="async" @error="failed = true" />
    <div v-else class="cover__blank" role="img" :aria-label="`${title} (sem capa)`">
      <span>{{ title }}</span>
    </div>
  </div>
</template>
