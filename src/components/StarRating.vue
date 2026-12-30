<script setup>
defineProps({ value: Number, title: String });
defineEmits(['rate']);
</script>

<template>
  <span class="stars" role="group" :aria-label="`Sua nota para ${title}`">
    <button
      v-for="n in 5"
      :key="n"
      type="button"
      class="stars__star"
      :class="{ 'is-on': n <= value }"
      :aria-pressed="n <= value"
      :aria-label="`${n} ${n === 1 ? 'estrela' : 'estrelas'}`"
      @click="$emit('rate', n)"
    >
      ★
    </button>
  </span>
</template>
