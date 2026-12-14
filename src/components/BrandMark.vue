<script setup lang="ts">
/** TerraClue の印。地図のピンの中に、等高線を2本入れた形 */
const props = withDefaults(defineProps<{ size?: number }>(), { size: 48 })
</script>

<template>
  <svg
    class="brand-mark"
    :width="props.size"
    :height="props.size * 1.25"
    viewBox="0 0 48 60"
    aria-hidden="true"
  >
    <path
      class="brand-mark__pin"
      d="M24 58C24 58 4 36 4 22a20 20 0 0 1 40 0c0 14-20 36-20 36Z"
    />
    <path
      class="brand-mark__line"
      d="M11 24c4-6 9-8 13-6s7 1 13-3"
    />
    <path
      class="brand-mark__line"
      d="M14 31c4-4 8-5 11-3s6 1 9-2"
    />
    <circle
      class="brand-mark__dot"
      cx="24"
      cy="14"
      r="3.2"
    />
  </svg>
</template>

<style scoped>
.brand-mark__pin {
  fill: var(--accent);
}

.brand-mark__line {
  fill: none;
  stroke: var(--accent-text);
  stroke-width: 2.4;
  stroke-linecap: round;
  opacity: 0.85;
}

.brand-mark__dot {
  fill: var(--accent-text);
}
</style>
