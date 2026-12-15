<script setup lang="ts">
/**
 * 背景の等高線。2つの山のまわりに、少しゆがんだ輪を重ねて描く。飾りなので読み上げない。
 * draw を true にすると、線を描いていく動き（イントロ用）になる。
 */
const props = withDefaults(defineProps<{ draw?: boolean }>(), { draw: false })

interface Peak {
  x: number
  y: number
  rings: number
  step: number
  seed: number
}

const PEAKS: readonly Peak[] = [
  { x: 260, y: 210, rings: 9, step: 26, seed: 0.3 },
  { x: 760, y: 470, rings: 11, step: 30, seed: 1.7 },
]

/** 中心のまわりを一周する、なめらかにゆがんだ輪の path */
function ring(peak: Peak, index: number): string {
  const radius = peak.step * (index + 1)
  const points: string[] = []
  const count = 72
  for (let i = 0; i <= count; i += 1) {
    const angle = (i / count) * Math.PI * 2
    const wobble =
      1 +
      0.13 * Math.sin(3 * angle + peak.seed + index * 0.35) +
      0.07 * Math.sin(5 * angle - peak.seed * 2 + index * 0.2) +
      0.04 * Math.cos(2 * angle + index * 0.5)
    const x = peak.x + Math.cos(angle) * radius * wobble * 1.25
    const y = peak.y + Math.sin(angle) * radius * wobble
    points.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
  }
  return `${points.join('')}Z`
}

const lines = PEAKS.flatMap((peak, peakIndex) =>
  Array.from({ length: peak.rings }, (_, index) => ({
    d: ring(peak, index),
    // 山頂に近い線ほど先に描く
    delay: `${(index * 0.07 + peakIndex * 0.15).toFixed(2)}s`,
    strong: index % 4 === 3,
  })),
)
</script>

<template>
  <svg
    class="topo"
    :class="{ 'topo--draw': props.draw }"
    viewBox="0 0 1000 700"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
  >
    <!-- 地図ごと、ゆっくり漂わせる。横に流れる動きと、回る・寄る動きの周期をずらして、同じ動きの繰り返しに見えないようにする -->
    <g class="topo__pan">
      <g class="topo__drift">
        <path
          v-for="(line, index) in lines"
          :key="index"
          class="topo__line"
          :class="{ 'topo__line--strong': line.strong }"
          :d="line.d"
          pathLength="1"
          :style="{ animationDelay: line.delay }"
        />
      </g>
    </g>
  </svg>
</template>

<style scoped>
.topo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.topo__pan {
  animation: topo-pan 46s ease-in-out infinite alternate;
}

.topo__drift {
  transform-origin: 50% 50%;
  animation: topo-drift 71s ease-in-out infinite alternate;
}

.topo__line {
  fill: none;
  stroke: var(--contour);
  stroke-width: 1.2;
  vector-effect: non-scaling-stroke;
}

.topo__line--strong {
  stroke-width: 2;
}

.topo--draw .topo__line {
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  animation: topo-draw 1.4s var(--ease-out) forwards;
}

@keyframes topo-draw {
  to {
    stroke-dashoffset: 0;
  }
}

/* 単位は SVG の座標（幅 1000 × 高さ 700）。文字が読みにくくならないよう、ゆっくり大きく動かす */
@keyframes topo-pan {
  from {
    transform: translate(40px, -25px);
  }
  to {
    transform: translate(-70px, 45px);
  }
}

@keyframes topo-drift {
  from {
    transform: rotate(-4deg) scale(1);
  }
  to {
    transform: rotate(7deg) scale(1.12);
  }
}
</style>
