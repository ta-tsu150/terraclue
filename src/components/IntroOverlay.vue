<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import BrandMark from './BrandMark.vue'
import TopoBackdrop from './TopoBackdrop.vue'

/**
 * 最初にページを開いたときの演出（約2.4秒）。
 * 等高線が描かれ、ピンが落ちてきて、ロゴが出たあと、幕が上がってホームが見える。
 * クリック・タップ・キーで飛ばせる。出すかどうかは main.ts が決める（同じタブで2回目以降と、動きを減らす設定では出さない）。
 */
/** reveal：幕が上がり始めた（下の画面を出してよい）。done：演出が終わった */
const emit = defineEmits<{ reveal: []; done: [] }>()

const HOLD_MS = 1900
const LEAVE_MS = 550

const leaving = ref(false)
let holdTimer: ReturnType<typeof setTimeout> | undefined
let leaveTimer: ReturnType<typeof setTimeout> | undefined

function finish(): void {
  if (leaving.value) return
  clearTimeout(holdTimer)
  leaving.value = true
  emit('reveal')
  leaveTimer = setTimeout(() => emit('done'), LEAVE_MS)
}

function onKey(): void {
  finish()
}

onMounted(() => {
  holdTimer = setTimeout(finish, HOLD_MS)
  window.addEventListener('keydown', onKey)
})

onBeforeUnmount(() => {
  clearTimeout(holdTimer)
  clearTimeout(leaveTimer)
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <div
    class="intro"
    :class="{ 'intro--leaving': leaving }"
    aria-hidden="true"
    @click="finish"
  >
    <TopoBackdrop draw />
    <div class="intro__center">
      <div class="intro__drop">
        <BrandMark :size="64" />
      </div>
      <span class="intro__ripple" />
      <p class="intro__word">
        <span
          v-for="(letter, index) in 'TerraClue'"
          :key="index"
          :style="{ animationDelay: `${0.75 + index * 0.04}s` }"
        >{{ letter }}</span>
      </p>
      <p class="intro__tagline">
        風景から、あの場所へ。
      </p>
    </div>
  </div>
</template>

<style scoped>
.intro {
  position: fixed;
  z-index: 100;
  inset: 0;
  display: grid;
  place-items: center;
  overflow: hidden;
  background: var(--bg);
  cursor: pointer;
  transition:
    clip-path 0.55s cubic-bezier(0.65, 0, 0.35, 1),
    opacity 0.55s ease;
  clip-path: inset(0 0 0 0);
}

/* 幕が上に上がるように消える */
.intro--leaving {
  clip-path: inset(0 0 100% 0);
}

.intro__center {
  position: relative;
  display: grid;
  justify-items: center;
}

.intro__drop {
  animation: intro-drop 0.7s var(--ease-spring) 0.25s both;
}

.intro__ripple {
  position: absolute;
  top: 70px;
  width: 30px;
  height: 10px;
  border: 2px solid var(--accent);
  border-radius: 50%;
  opacity: 0;
  animation: intro-ripple 1s var(--ease-out) 0.7s;
}

.intro__word {
  display: flex;
  margin: 1rem 0 0;
  color: var(--text-h);
  font-size: clamp(2.4rem, 9vw, 3.6rem);
  font-weight: 800;
  letter-spacing: -0.02em;
}

.intro__word span {
  display: inline-block;
  animation: intro-letter 0.5s var(--ease-out) both;
}

.intro__tagline {
  margin: 0.25rem 0 0;
  font-size: 0.95rem;
  animation: intro-fade 0.6s ease 1.25s both;
}

@keyframes intro-drop {
  from {
    opacity: 0;
    transform: translateY(-120px) scale(0.8);
  }
  60% {
    opacity: 1;
  }
  to {
    transform: translateY(0) scale(1);
  }
}

@keyframes intro-ripple {
  from {
    opacity: 0.9;
    transform: scale(1);
  }
  to {
    opacity: 0;
    transform: scale(5);
  }
}

@keyframes intro-letter {
  from {
    opacity: 0;
    transform: translateY(0.6em);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes intro-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
</style>
