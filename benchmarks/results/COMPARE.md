# Benchmark Lab: Jafari Charts vs Chart.js, ECharts, uPlot

Generated 2026-12-03T14:13:59.605Z · profile `full` · 1–2 runs per cell (of 3 planned), median ±half-range · 12th Gen Intel(R) Core(TM) i5-12400 (4 cores, 13 GB) · 1280×1000, DPR 1

Versions: Jafari Charts 1.0.0 (React 19.3.1), Chart.js 4.6.2, ECharts 6.1.0, uPlot 1.6.32. Regenerate with `pnpm bench:compare`; raw numbers of every run are in `compare.json`.

> **Partial run.** The run was stopped before it finished; only the conditions and runs listed here were measured (no leak checks unless a table below says otherwise). Re-run `pnpm bench:compare` for the full matrix.

> **Jafari (auto) first render removed from this run.** The warm-up mounted a 100-point chart, for which `auto` picks SVG, so the canvas chunk was still loading when the measured mount was taken as drawn (e.g. scatter 100k showed 35 ms; re-measured after the fix: 439 ms, same as canvas). The harness now warms up with the full dataset; the next run measures it correctly. All other numbers are unaffected.

## Browser and conditions

| condition | browser | WebGL renderer | idle rAF FPS |
| --- | --- | --- | --- |
| Normal | Chromium 156.0.8078.80 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver) | 60 |

Idle rAF FPS is the ceiling: the frame rate of an empty loop in that condition. Inside the container there is no GPU passthrough, so the normal condition also rasterises in software.

## Where Jafari loses (normal condition)

Generated: every scenario and metric where the best Jafari renderer is more than 10% behind the best of the other three (and the gap is above noise: 5 ms, 3 FPS, 5 points of busy % or 1 MB).

- line 10k — Main thread busy during pan/zoom, %: Jafari (svg) 24.7 % vs uPlot 19.1 % (×1.3)
- line 100k — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 2.6 MB vs uPlot 0.1 MB (×26)
- line 1M — First render, ms: Jafari (svg) 113 ms vs uPlot 56.3 ms (×2)
- line 1M — Data update, ms: Jafari (svg) 76.6 ms vs uPlot 47.2 ms (×1.6)
- line 1M — Live-append FPS (3 s): Jafari (svg) 30.2 fps vs Chart.js 60 fps (×2)
- line 1M — Main thread busy during pan/zoom, %: Jafari (svg) 74.1 % vs uPlot 55.5 % (×1.3)
- line 1M — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (svg) 23.3 MB vs uPlot 0.2 MB (×117)
- area 10k — First render, ms: Jafari (canvas) 33.7 ms vs uPlot 27.6 ms (×1.2)
- area 10k — Data update, ms: Jafari (auto) 25.1 ms vs uPlot 18.3 ms (×1.4)
- area 100k — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 2.8 MB vs uPlot 0.1 MB (×28)
- area 1M — First render, ms: Jafari (svg) 68 ms vs Chart.js 35.4 ms (×1.9)
- area 1M — Data update, ms: Jafari (svg) 58.6 ms vs uPlot 36.4 ms (×1.6)
- area 1M — Live-append FPS (3 s): Jafari (auto) 22.6 fps vs Chart.js 60 fps (×2.7)
- area 1M — Main thread busy during pan/zoom, %: Jafari (svg) 57.2 % vs uPlot 49.8 % (×1.1)
- area 1M — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 23.4 MB vs uPlot 0.1 MB (×234)
- bar 1k — Main thread busy during pan/zoom, %: Jafari (auto) 36.1 % vs uPlot 23.3 % (×1.5)
- bar 10k — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 3.2 MB vs uPlot 0.2 MB (×16)
- bar 100k — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 30.7 MB vs uPlot 0.1 MB (×307)
- bar 1M — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 334 MB vs uPlot 0.1 MB (×3340)
- scatter 1k — Main thread busy during pan/zoom, %: Jafari (auto) 29.7 % vs uPlot 13.4 % (×2.2)
- scatter 10k — First render, ms: Jafari (svg) 39.7 ms vs uPlot 28 ms (×1.4)
- scatter 10k — Data update, ms: Jafari (auto) 50 ms vs uPlot 24.4 ms (×2)
- scatter 10k — Live-append FPS (3 s): Jafari (canvas) 21.5 fps vs uPlot 53.1 fps (×2.5)
- scatter 10k — Main thread busy during pan/zoom, %: Jafari (auto) 39.6 % vs uPlot 25.2 % (×1.6)
- scatter 10k — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 1.2 MB vs uPlot 0.1 MB (×12)
- scatter 100k — First render, ms: Jafari (canvas) 494 ms vs uPlot 259 ms (×1.9)
- scatter 100k — Data update, ms: Jafari (auto) 456 ms vs uPlot 234 ms (×1.9)
- scatter 100k — Pan/zoom FPS (3 s): Jafari (canvas) 28.2 fps vs uPlot 49.1 fps (×1.7)
- scatter 100k — Main thread busy during pan/zoom, %: Jafari (auto) 93.9 % vs uPlot 79.3 % (×1.2)
- scatter 100k — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 7.7 MB vs uPlot 0.2 MB (×38.5)
- scatter 1M — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 72.9 MB vs uPlot 0.3 MB (×243)
- line 1k × 24 charts — Data update, ms: Jafari (svg) 23.7 ms vs uPlot 17.8 ms (×1.3)
- line 1k × 24 charts — Live-append FPS (3 s): Jafari (auto) 45.4 fps vs uPlot 59 fps (×1.3)
- line 1k × 24 charts — Main thread busy during pan/zoom, %: Jafari (svg) 70 % vs uPlot 41.5 % (×1.7)
- line 1k × 24 charts — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 4.5 MB vs uPlot 2.2 MB (×2)
- line 10k × 24 charts — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (svg) 9.6 MB vs uPlot 2.1 MB (×4.6)
- area 1k × 24 charts — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 4.7 MB vs uPlot 2.2 MB (×2.1)
- area 10k × 24 charts — Data update, ms: Jafari (auto) 46.5 ms vs uPlot 28.1 ms (×1.7)
- area 10k × 24 charts — Pan/zoom FPS (3 s): Jafari (svg) 46.1 fps vs uPlot 54.7 fps (×1.2)
- area 10k × 24 charts — Live-append FPS (3 s): Jafari (svg) 35.5 fps vs uPlot 44.4 fps (×1.3)
- area 10k × 24 charts — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 9.5 MB vs uPlot 2.3 MB (×4.1)
- bar 1k × 24 charts — First render, ms: Jafari (canvas) 129 ms vs uPlot 61.6 ms (×2.1)
- bar 1k × 24 charts — Data update, ms: Jafari (auto) 99.9 ms vs uPlot 47.3 ms (×2.1)
- bar 1k × 24 charts — Pan/zoom FPS (3 s): Jafari (svg) 39.8 fps vs uPlot 52.7 fps (×1.3)
- bar 1k × 24 charts — Live-append FPS (3 s): Jafari (canvas) 12.7 fps vs uPlot 22.7 fps (×1.8)
- bar 1k × 24 charts — Main thread busy during pan/zoom, %: Jafari (svg) 97.5 % vs uPlot 58.2 % (×1.7)
- bar 1k × 24 charts — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 10.2 MB vs uPlot 2.1 MB (×4.9)
- bar 10k × 24 charts — First render, ms: Jafari (svg) 846 ms vs uPlot 528 ms (×1.6)
- bar 10k × 24 charts — Pan/zoom FPS (3 s): Jafari (canvas) 7.3 fps vs uPlot 38.5 fps (×5.3)
- bar 10k × 24 charts — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 65 MB vs uPlot 2.1 MB (×31)
- scatter 1k × 24 charts — Data update, ms: Jafari (svg) 45 ms vs uPlot 39.6 ms (×1.1)
- scatter 1k × 24 charts — Pan/zoom FPS (3 s): Jafari (auto) 27.7 fps vs uPlot 58 fps (×2.1)
- scatter 1k × 24 charts — Live-append FPS (3 s): Jafari (auto) 12.6 fps vs uPlot 31 fps (×2.5)
- scatter 1k × 24 charts — Main thread busy during pan/zoom, %: Jafari (svg) 96.6 % vs uPlot 40.9 % (×2.4)
- scatter 1k × 24 charts — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 5.2 MB vs uPlot 2 MB (×2.6)
- scatter 10k × 24 charts — Pan/zoom FPS (3 s): Jafari (canvas) 8.8 fps vs uPlot 42.5 fps (×4.8)
- scatter 10k × 24 charts — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 20.7 MB vs uPlot 2.5 MB (×8.3)
- line 100k × 24 charts — First render, ms: Jafari (canvas) 141 ms vs uPlot 93.6 ms (×1.5)
- line 100k × 24 charts — Data update, ms: Jafari (canvas) 124 ms vs uPlot 57.2 ms (×2.2)
- line 100k × 24 charts — Pan/zoom FPS (3 s): Jafari (auto) 28.5 fps vs uPlot 47.1 fps (×1.7)
- line 100k × 24 charts — Live-append FPS (3 s): Jafari (canvas) 9.3 fps vs Chart.js 25.2 fps (×2.7)
- line 100k × 24 charts — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 58.8 MB vs uPlot 2.1 MB (×28)

## Where Jafari leads (normal condition)

- line 100k — Main thread busy during pan/zoom, %: Jafari (auto) 24.2 % vs Chart.js 40.3 % (×1.7)
- bar 10k — Data update, ms: Jafari (canvas) 66.8 ms vs ECharts 99.9 ms (×1.5)
- bar 10k — Pan/zoom FPS (3 s): Jafari (auto) 52 fps vs Chart.js 29.2 fps (×1.8)
- bar 10k — Main thread busy during pan/zoom, %: Jafari (svg) 76 % vs uPlot 96.6 % (×1.3)
- bar 100k — First render, ms: Jafari (canvas) 482 ms vs Chart.js 625 ms (×1.3)
- bar 100k — Pan/zoom FPS (3 s): Jafari (canvas) 16.5 fps vs uPlot 10.9 fps (×1.5)
- bar 1M — First render, ms: Jafari (canvas) 3934 ms vs Chart.js 5449 ms (×1.4)
- bar 1M — Data update, ms: Jafari (canvas) 4189 ms vs Chart.js 5672 ms (×1.4)
- scatter 1M — First render, ms: Jafari (canvas) 4661 ms vs Chart.js 5654 ms (×1.2)
- scatter 1M — Data update, ms: Jafari (canvas) 4746 ms vs Chart.js 5487 ms (×1.2)
- line 10k × 24 charts — Main thread busy during pan/zoom, %: Jafari (svg) 67.9 % vs uPlot 87.5 % (×1.3)
- area 1k × 24 charts — First render, ms: Jafari (svg) 39.7 ms vs uPlot 51.5 ms (×1.3)
- area 1k × 24 charts — Data update, ms: Jafari (svg) 18.8 ms vs uPlot 24.8 ms (×1.3)
- area 10k × 24 charts — Main thread busy during pan/zoom, %: Jafari (svg) 86.9 % vs uPlot 98.8 % (×1.1)
- scatter 1k × 24 charts — First render, ms: Jafari (svg) 49.9 ms vs uPlot 60.1 ms (×1.2)
- scatter 10k × 24 charts — First render, ms: Jafari (svg) 267 ms vs uPlot 350 ms (×1.3)
- scatter 10k × 24 charts — Data update, ms: Jafari (svg) 234 ms vs uPlot 340 ms (×1.4)

## Normal

### First render, ms

| scenario | Jafari (canvas) | Jafari (svg) | Jafari (auto) | Chart.js | ECharts | uPlot |
| --- | --- | --- | --- | --- | --- | --- |
| line 1k | 27.1 ±4.5 | 17.7 ±2.3 | — | 18.2 ±1.9 | 17.5 ±0.7 | **16.9 ±0.1** |
| line 10k | 22.7 ±2.3 | **17.8 ±0.2** | — | 23.6 ±1.4 | 31.2 ±4.4 | 19.2 ±0.5 |
| line 100k | 30.4 ±3.1 | 17.3 ±1.4 | — | **14.5 ±0.7** | 212 ±67.9 | 28.6 ±5.4 |
| line 1M | 220 ±80.2 | 113 ±34.8 | — | 60.7 ±20.7 | 654 ±79.1 | **56.3 ±17.9** |
| area 1k | 21.2 ±1.6 | **17.7 ±1.1** | — | 25.7 ±3.9 | 57.8 ±18.6 | 18.4 ±0.5 |
| area 10k | 33.7 ±2.6 | 70.7 ±26.8 | — | 32.7 ±7.7 | 62.4 ±18.2 | **27.6 ±4.9** |
| area 100k | 62.8 ±17.8 | 30.9 ±3.4 | — | 48.7 ±16.6 | 169 ±42.8 | **26.8 ±1.9** |
| area 1M | 121 ±16.7 | 68 ±4.4 | — | **35.4 ±3.1** | 1097 ±194 | 36 ±5.1 |
| bar 1k | 41.2 ±9.3 | **19.7 ±1** | — | 50.3 ±13.2 | 379 ±32.5 | 21.8 ±0.2 |
| bar 10k | 116 ±28.6 | 107 ±10.5 | — | 117 ±17.2 | 126 ±10.2 | **107 ±11.2** |
| bar 100k | **482 ±3.5** | not run | — | 625 ±57.8 | 2176 ±43.6 | 2052 ±234 |
| bar 1M | **3934 ±10.5** | not run | — | 5449 ±345 | 27185 ±2265 | 38170 ±6472 |
| scatter 1k | **22.2 ±1.3** | 26.8 ±4.5 | — | 23.6 ±2.1 | 53.2 ±4.7 | 30.3 ±8.3 |
| scatter 10k | 81.5 ±9.9 | 39.7 ±8.5 | — | 94.9 ±15.8 | 82.6 ±15 | **28 ±2.7** |
| scatter 100k | 494 ±15.8 | not run | — | 521 ±5.6 | 408 ±14.4 | **259 ±8.6** |
| scatter 1M | **4661 ±229** | not run | — | 5654 ±308 | 10648 | 5837 |
| line 1k × 24 charts | 60.7 | **35.8** | — | 72.7 | 109 | 36.9 |
| line 10k × 24 charts | 64.8 | **41.6** | — | 67.7 | 296 | 45.6 |
| area 1k × 24 charts | 59.5 | **39.7** | — | 96.4 | 136 | 51.5 |
| area 10k × 24 charts | 96.8 | **58** | — | 93.5 | 235 | 60 |
| bar 1k × 24 charts | 129 | 138 | — | 262 | 155 | **61.6** |
| bar 10k × 24 charts | 913 | 846 | — | 1044 | 856 | **528** |
| scatter 1k × 24 charts | 166 | **49.9** | — | 170 | 340 | 60.1 |
| scatter 10k × 24 charts | 1016 | **267** | — | 1297 | 849 | 350 |
| line 100k × 24 charts | 141 | 168 | — | 96.6 | 908 | **93.6** |

### Data update, ms

| scenario | Jafari (canvas) | Jafari (svg) | Jafari (auto) | Chart.js | ECharts | uPlot |
| --- | --- | --- | --- | --- | --- | --- |
| line 1k | 17.9 ±0.3 | **17.2 ±0.1** | **17.2 ±0.4** | 17.3 ±0.3 | 18.1 ±0.1 | 18 ±0.2 |
| line 10k | 22.3 ±2.5 | 17.4 | 19.3 ±1.1 | 17.1 ±0.1 | **16.9 ±0.1** | 17.2 ±0.6 |
| line 100k | 18.9 ±0.9 | 21.2 ±2 | 17.3 ±0.1 | **17.1 ±0.7** | 242 ±70.7 | 26.2 ±4.5 |
| line 1M | 153 ±51.5 | 76.6 ±14 | 98.2 ±24 | 67.2 ±25.1 | 882 ±183 | **47.2 ±13.3** |
| area 1k | 20.2 ±1.4 | 17.2 ±0.1 | 17.3 ±0.1 | 17.3 ±0.2 | 21.5 ±2.3 | **16.8 ±1.7** |
| area 10k | 28.2 ±4.6 | 29.3 ±6.1 | 25.1 ±3.9 | 19.8 ±1.5 | 37 ±10 | **18.3 ±0.7** |
| area 100k | 26.9 ±2.1 | **17.2 ±1.4** | 44 ±13.4 | 26 ±4.8 | 173 ±34.4 | 18.7 ±1 |
| area 1M | 138 ±39.8 | 58.6 ±3.9 | 80.2 ±17.7 | 41.7 ±3.5 | 1096 ±119 | **36.4 ±6.1** |
| bar 1k | 18.1 ±0.6 | 19.6 ±1.8 | 18.7 ±0.5 | 18.4 ±0.6 | 334 ±6 | **17 ±0.1** |
| bar 10k | **66.8 ±9.8** | 73.3 ±1.3 | 75.2 ±1.6 | 102 ±21 | 99.9 ±1.9 | 120 ±8.3 |
| bar 100k | **475 ±24.6** | not run | 1602 ±330 | 498 ±30.3 | 2051 ±87.3 | 1807 ±159 |
| bar 1M | **4189 ±60.5** | not run | 12638 ±960 | 5672 ±606 | 50250 ±3483 | 41815 ±353 |
| scatter 1k | **16.5 ±0.3** | 20.4 ±1.3 | 18.7 ±1.3 | 21.5 ±2.3 | 29.3 ±6.2 | 17.7 ±0.4 |
| scatter 10k | 64.9 ±6 | 54.7 ±16.6 | 50 ±1 | 87.4 ±15.8 | 52.5 ±8.6 | **24.4 ±2.7** |
| scatter 100k | 459 ±1.2 | not run | 456 ±7.4 | 531 ±19.3 | 366 ±11.1 | **234 ±4.9** |
| scatter 1M | **4746 ±232** | not run | 4765 ±192 | 5487 ±393 | 10522 | 5809 |
| line 1k × 24 charts | 39.3 | 23.7 | 33.6 | 42.8 | 50 | **17.8** |
| line 10k × 24 charts | 40.9 | **28.7** | 31.3 | 36 | 185 | 29.1 |
| area 1k × 24 charts | 30.7 | **18.8** | 19.9 | 59 | 57.9 | 24.8 |
| area 10k × 24 charts | 51.3 | 54.3 | 46.5 | 50.3 | 195 | **28.1** |
| bar 1k × 24 charts | 103 | 107 | 99.9 | 190 | 93.9 | **47.3** |
| bar 10k × 24 charts | **700** | 1076 | 968 | 942 | 800 | 706 |
| scatter 1k × 24 charts | 128 | 45 | 57 | 131 | 215 | **39.6** |
| scatter 10k × 24 charts | 962 | **234** | 260 | 1154 | 710 | 340 |
| line 100k × 24 charts | 124 | 134 | 132 | 60.4 | 1116 | **57.2** |

### Pan/zoom FPS (3 s)

| scenario | Jafari (canvas) | Jafari (svg) | Jafari (auto) | Chart.js | ECharts | uPlot |
| --- | --- | --- | --- | --- | --- | --- |
| line 1k | **60** | **60** | **60** | **60** | **60** | **60** |
| line 10k | **60** | **60 ±0.1** | **60 ±0.1** | **60** | **60** | **60** |
| line 100k | **60** | **60** | **60 ±0.1** | **60** | **60 ±0.1** | **60 ±0.9** |
| line 1M | **60 ±4.8** | **60 ±8.9** | **60 ±12.6** | **60 ±1.8** | 59 ±6.5 | **60** |
| area 1k | **60** | **60** | **60** | **60** | **60** | **60** |
| area 10k | **60 ±1.3** | **60 ±1.3** | **60 ±0.5** | **60 ±0.4** | **60** | **60** |
| area 100k | **60 ±0.1** | **60 ±2.8** | **60 ±2.5** | **60 ±0.1** | **60 ±0.5** | **60** |
| area 1M | 59.3 ±4.8 | 59.7 ±1.2 | 59.7 ±2 | **60** | 49.1 ±6.3 | **60 ±0.4** |
| bar 1k | 58.7 ±1 | 56.4 ±1 | 56 ±1 | **60** | 48.4 ±0.8 | 54.7 ±0.4 |
| bar 10k | 49.7 ±1.8 | 48.4 ±0.6 | **52 ±7.7** | 29.2 ±2 | 15.5 ±0.8 | 16.6 ±0.2 |
| bar 100k | **16.5 ±0.7** | not run | 7.9 ±2.4 | 2.7 ±0.2 | 1 ±0.2 | 10.9 ±0.4 |
| bar 1M | **0.5** | not run | 0 | 0.2 | 0 | 0 |
| scatter 1k | **60 ±0.4** | **60** | **60** | **60** | **60** | **60** |
| scatter 10k | 56.4 ±0.3 | 53.4 ±1.3 | 53 ±0.3 | 56.4 ±1 | 59 ±0.8 | **60** |
| scatter 100k | 28.2 ±1.3 | not run | 18.6 ±2 | 15.1 ±0.9 | 42.1 | **49.1 ±0.4** |
| scatter 1M | **0.2** | not run | **0.2** | **0.2** | **0.2** | **0.2** |
| line 1k × 24 charts | 57.7 | 58 | 55 | 53 | 50.1 | **60** |
| line 10k × 24 charts | 46.1 | **59.3** | 57.4 | 25.9 | 33.2 | 57.3 |
| area 1k × 24 charts | 57 | **59.7** | 55 | 42.8 | 39.4 | 58.7 |
| area 10k × 24 charts | 36.8 | 46.1 | 45.1 | 16 | 28.4 | **54.7** |
| bar 1k × 24 charts | 34 | 39.8 | 33.5 | 8.6 | 28.8 | **52.7** |
| bar 10k × 24 charts | 7.3 | 5.2 | 5.9 | 1.3 | 15.9 | **38.5** |
| scatter 1k × 24 charts | 25.1 | 26.7 | 27.7 | 35.7 | 26.4 | **58** |
| scatter 10k × 24 charts | 8.8 | 5.9 | 5.3 | 4.1 | 6.1 | **42.5** |
| line 100k × 24 charts | 25.9 | 25.9 | 28.5 | 35.8 | 21.1 | **47.1** |

### Live-append FPS (3 s)

| scenario | Jafari (canvas) | Jafari (svg) | Jafari (auto) | Chart.js | ECharts | uPlot |
| --- | --- | --- | --- | --- | --- | --- |
| line 1k | **60** | **60** | **60** | **60** | **60** | **60** |
| line 10k | **60** | **60 ±1.1** | **60 ±1.1** | **60** | **60** | **60** |
| line 100k | **60** | 59.3 | **60** | **60** | 20.4 ±4.4 | **60 ±7.3** |
| line 1M | 26.2 ±10.4 | 30.2 ±10.3 | 29.2 ±8.2 | **60 ±1.4** | 2.2 ±0.3 | **60 ±8.9** |
| area 1k | **60** | **60** | **60** | **60 ±0.4** | **60 ±4.9** | **60** |
| area 10k | **60 ±10.1** | **60 ±2.3** | **60 ±1.8** | **60** | **60 ±0.4** | **60** |
| area 100k | **60 ±5.8** | **60 ±8.9** | **60 ±9.8** | **60** | 18.6 ±4.6 | **60** |
| area 1M | 20.2 ±2.7 | 20.7 ±0.8 | 22.6 ±2.4 | **60 ±1.6** | 1.3 ±0.2 | 59.7 ±0.4 |
| bar 1k | **60 ±0.6** | **60 ±0.9** | **60 ±1.1** | **60** | 3.3 ±0.3 | **60** |
| bar 10k | **27.4 ±0.3** | 19.7 ±2.4 | 18.6 ±3.4 | 26 ±2.1 | 11.3 ±0.9 | 12.2 ±0.1 |
| bar 100k | **2.7 ±0.2** | not run | 1.2 ±0.1 | 2.3 ±0 | 0.6 ±0 | 0.5 |
| bar 1M | **0.2** | not run | 0.1 | **0.2** | 0 | 0 |
| scatter 1k | **60** | 56.7 ±0.7 | **60** | **60** | 59.3 | **60** |
| scatter 10k | 21.5 ±2.1 | 10.1 ±0.1 | 13.2 ±1.8 | 21.2 ±1.6 | 31.5 ±0.8 | **53.1 ±1.9** |
| scatter 100k | 2.3 ±0 | not run | 2.4 ±0.1 | 2.2 ±0.1 | 2.9 ±0.1 | **4.5 ±0.3** |
| scatter 1M | **0.2** | not run | **0.2** | **0.2** | 0.1 | **0.2** |
| line 1k × 24 charts | 40.8 | 38.6 | 45.4 | 33 | 27.2 | **59** |
| line 10k × 24 charts | 37.3 | 50.4 | **53** | 39.6 | 6.4 | 51.7 |
| area 1k × 24 charts | 38.9 | **50.7** | 44.4 | 24.6 | 20.7 | 49.1 |
| area 10k × 24 charts | 25.9 | 35.5 | 34.5 | 33 | 6.2 | **44.4** |
| bar 1k × 24 charts | 12.7 | 11.8 | 8.7 | 9 | 12.6 | **22.7** |
| bar 10k × 24 charts | 1.6 | 1.1 | 1.1 | 1.1 | 1.3 | **2** |
| scatter 1k × 24 charts | 8.1 | 9.9 | 12.6 | 8.3 | 5.2 | **31** |
| scatter 10k × 24 charts | 1.1 | 1.5 | 1.5 | 0.9 | 1.6 | **3** |
| line 100k × 24 charts | 9.3 | 9 | 8.8 | **25.2** | 0.8 | 21.6 |

### Main thread busy during pan/zoom, %

| scenario | Jafari (canvas) | Jafari (svg) | Jafari (auto) | Chart.js | ECharts | uPlot |
| --- | --- | --- | --- | --- | --- | --- |
| line 1k | 27.8 ±5.7 | 15.8 ±2 | 16.6 ±2.6 | 17.1 ±0.4 | 21.3 ±1.1 | **15.5 ±2.9** |
| line 10k | 41.9 ±8.6 | 24.7 ±5.2 | 26 ±5.8 | 31.3 ±1.4 | 25.6 ±1.1 | **19.1 ±0.1** |
| line 100k | 43.1 ±2.2 | 25.4 ±2.2 | **24.2 ±3.6** | 40.3 ±5.5 | 51.1 ±8.8 | 63.2 ±17.6 |
| line 1M | 81 ±20.8 | 74.1 ±25.2 | 75.7 ±25.5 | 68.7 ±15.6 | 99.1 ±16.9 | **55.5 ±7.6** |
| area 1k | 41.8 ±9.5 | 18.9 ±2.4 | **17.3 ±1** | 27.5 ±3 | 35.9 ±7.8 | 18.3 ±3.2 |
| area 10k | 54.1 ±9.3 | 36.8 ±9.7 | **34.7 ±8.8** | 57.5 ±11.2 | 49.3 ±9.9 | 36.6 ±5.3 |
| area 100k | 72.7 ±12.4 | 59.8 ±17.3 | 59.6 ±19.6 | 59.9 ±12.6 | 67.6 ±13.8 | **54.4 ±10.3** |
| area 1M | 87.5 ±15.6 | 57.2 ±6.5 | 60.4 ±10.8 | 53.5 ±5.6 | 99 ±0.4 | **49.8 ±3.3** |
| bar 1k | 48.9 ±7.1 | 39.3 ±3.2 | 36.1 ±3.4 | 55.1 ±9.8 | 51 ±3.4 | **23.3 ±0.2** |
| bar 10k | 96 ±0.2 | **76 ±0.8** | 83.6 ±5.2 | 99.9 ±0.1 | 98.2 ±0.1 | 96.6 ±0.5 |
| bar 100k | **99.1 ±0.1** | not run | 99.7 ±0.4 | 99.9 | 99.8 | 99.7 |
| bar 1M | **100 ±0** | not run | **100** | **100 ±0** | **100** | **100** |
| scatter 1k | 35.9 ±5.6 | 36.9 ±4.5 | 29.7 ±0.3 | 28.5 ±0.6 | 37.9 ±4.8 | **13.4 ±1.5** |
| scatter 10k | 59.4 ±5.7 | 40.8 ±4 | 39.6 ±3.1 | 64.8 ±4.9 | 56.7 ±4.1 | **25.2 ±0.9** |
| scatter 100k | 99.3 ±0.2 | not run | 93.9 ±1.3 | 99.8 ±0.1 | 99.1 ±0.3 | **79.3 ±3** |
| scatter 1M | **99.9** | not run | **99.9** | **99.9** | 100 | **99.9** |
| line 1k × 24 charts | 83.8 | 70 | 76.8 | 97.7 | 99.2 | **41.5** |
| line 10k × 24 charts | 99.8 | **67.9** | 69.1 | 99.3 | 99.3 | 87.5 |
| area 1k × 24 charts | 70.6 | 52.8 | 72.4 | 99 | 98.6 | **48.7** |
| area 10k × 24 charts | 99.1 | **86.9** | 88.5 | 99.6 | 99.4 | 98.8 |
| bar 1k × 24 charts | 99.4 | 97.5 | 97.5 | 99.7 | 99.2 | **58.2** |
| bar 10k × 24 charts | 99.9 | 99.8 | 99.9 | 100 | 99.9 | **99.6** |
| scatter 1k × 24 charts | 99.4 | 96.6 | 98.5 | 99.7 | 99 | **40.9** |
| scatter 10k × 24 charts | 99.9 | **98.2** | 98.7 | 99.8 | 99.7 | 99.2 |
| line 100k × 24 charts | 99.4 | 97.9 | **96.2** | 99.4 | 99.3 | 99 |

### Memory of the charts after GC (JS + DOM + ArrayBuffers), MB

| scenario | Jafari (canvas) | Jafari (svg) | Jafari (auto) | Chart.js | ECharts | uPlot |
| --- | --- | --- | --- | --- | --- | --- |
| line 1k | 0.6 ±0.1 | 0.4 ±0.2 | 0.5 ±0 | 0.3 ±0 | 0.7 ±0.1 | **0.1** |
| line 10k | 0.7 ±0.1 | 0.7 ±0.2 | 0.7 ±0.1 | 0.3 | 2.6 ±0.2 | **0.1 ±0.1** |
| line 100k | 2.6 | 2.7 ±0.2 | 2.6 ±0.1 | 0.3 | 21.6 ±0.1 | **0.1** |
| line 1M | 23.4 ±0 | 23.3 ±0.1 | 23.3 | 0.3 | 213 | **0.2 ±0.1** |
| area 1k | 0.4 | 0.5 ±0 | 0.5 ±0 | 0.3 | 0.8 ±0.1 | **0.1** |
| area 10k | 0.7 ±0 | 0.7 ±0.1 | 0.7 ±0 | 0.3 | 2.7 ±0.2 | **0.1 ±0.1** |
| area 100k | 2.8 ±0 | 2.8 ±0.1 | 2.9 ±0.1 | 0.3 ±0 | 21.7 ±0 | **0.1 ±0.1** |
| area 1M | 23.4 | 23.4 | 23.4 ±0 | 0.3 | 213 | **0.1** |
| bar 1k | 0.8 ±0.2 | 0.9 ±0 | 0.7 ±0.1 | 0.5 | 0.6 ±0.1 | **0.1** |
| bar 10k | 3.2 | 4.2 ±0.1 | 4.3 ±0.1 | 2.2 ±0.1 | 2.8 ±0 | **0.2 ±0.1** |
| bar 100k | 30.7 | not run | 41.9 ±0.1 | 17.7 ±0 | 25.1 ±0.1 | **0.1 ±0.1** |
| bar 1M | 334 | not run | 448 ±0.1 | 166 | 247 | **0.1 ±0.1** |
| scatter 1k | 0.4 ±0.2 | 0.4 ±0.1 | 0.5 ±0.1 | 0.4 ±0.1 | 2.3 ±0.1 | **0.2 ±0.1** |
| scatter 10k | 1.2 ±0.1 | 1.7 | 1.4 | 1.6 ±0.1 | 3.1 ±0.1 | **0.1** |
| scatter 100k | 7.7 ±0.1 | not run | 7.7 ±0.1 | 14 | 27.3 | **0.2 ±0.1** |
| scatter 1M | 72.9 | not run | 73 | 138 | 270 | **0.3** |
| line 1k × 24 charts | 4.5 | 4.9 | 5 | 5.1 | 9.8 | **2.2** |
| line 10k × 24 charts | 9.7 | 9.6 | 9.9 | 4.2 | 54.3 | **2.1** |
| area 1k × 24 charts | 4.7 | 5.1 | 5.5 | 5.1 | 9.9 | **2.2** |
| area 10k × 24 charts | 9.5 | 9.6 | 10.3 | 4.1 | 54.6 | **2.3** |
| bar 1k × 24 charts | 10.2 | 12.6 | 12.4 | 7.6 | 10.2 | **2.1** |
| bar 10k × 24 charts | 65 | 90.9 | 90.6 | 43.8 | 60.8 | **2.1** |
| scatter 1k × 24 charts | 5.2 | 6.1 | 6.5 | 6.7 | 43.7 | **2** |
| scatter 10k × 24 charts | 20.7 | 34.3 | 34.3 | 36.2 | 65.1 | **2.5** |
| line 100k × 24 charts | 58.8 | 58.9 | 59.4 | 3.8 | 502 | **2.1** |

### Frame times, CPU and long tasks (normal)

Main-thread time during the 3 s phases from CDP `Performance.getMetrics`: script, layout + style recalculation, and other task time (paint, raster, GC, compositing). Blocking ms = sum of (long task − 50 ms).

| scenario | library | pan p95 frame ms | pan main-thread busy % | pan script ms | pan layout+style ms | pan other ms | pan blocking ms | stream p95 frame ms | stream busy % | stream blocking ms | mount longest task ms | unmount ms | errors |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| line 1k | Jafari (canvas) | 16.8 ±0.1 | 27.8 ±5.7 | 279 ±55.8 | 47.2 ±2.5 | 521 ±115 | 0 | 16.8 | 35.3 ±5.8 | 0 | 0 | 13.3 ±2.6 |  |
| line 1k | Jafari (svg) | 16.7 | 15.8 ±2 | 219 ±20.8 | 53.5 ±0.4 | 209 ±39.5 | 0 | 16.8 | 19.6 ±3.8 | 0 | 0 | 13.8 ±3 |  |
| line 1k | Jafari (auto) | 16.7 | 16.6 ±2.6 | 231 ±31.5 | 53.7 ±0.7 | 220 ±46.7 | 0 | 16.7 | 13.3 ±0.7 | 0 | — | 14 ±0.5 |  |
| line 1k | Chart.js | 16.8 ±0.1 | 17.1 ±0.4 | 268 ±8.7 | 0 | 251 ±1.6 | 0 | 16.8 ±0.1 | 26.5 ±1.5 | 0 | 0 | 13.2 ±0.1 |  |
| line 1k | ECharts | 16.8 ±0.1 | 21.3 ±1.1 | 344 ±0.8 | 0 | 306 ±33.4 | 0 | 16.8 ±0.1 | 40.1 ±6.4 | 0 | 0 | 12.7 ±0.5 |  |
| line 1k | uPlot | 16.8 ±0.1 | 15.5 ±2.9 | 77.3 ±7.1 | 0 | 391 ±79.6 | 0 | 16.7 | 27.1 ±4.7 | 0 | 0 | 14.1 ±2.5 |  |
| line 10k | Jafari (canvas) | 16.8 ±0.1 | 41.9 ±8.6 | 331 ±70.1 | 46.5 ±1.1 | 896 ±191 | 0 | 16.8 | 59.8 ±9.7 | 0 | 0 | 13.6 ±0.8 |  |
| line 10k | Jafari (svg) | 16.8 ±0.1 | 24.7 ±5.2 | 339 ±59.1 | 65.5 ±7.1 | 351 ±94.1 | 0 | 16.8 | 38.9 ±9.5 | 0 | 0 | 14 ±5 |  |
| line 10k | Jafari (auto) | 16.8 ±0.1 | 26 ±5.8 | 385 ±82 | 75.1 ±9.4 | 333 ±84.4 | 0 | 16.8 ±0.1 | 41.6 ±8.9 | 0 | — | 14.7 ±5.9 |  |
| line 10k | Chart.js | 16.8 | 31.3 ±1.4 | 402 ±12.4 | 0 | 554 ±33.6 | 0 | 16.7 | 31.6 ±3.7 | 0 | 0 | 13.4 ±0.2 |  |
| line 10k | ECharts | 16.7 | 25.6 ±1.1 | 395 ±7.5 | 0 | 383 ±23.3 | 0 | 16.8 ±0.1 | 62.4 ±10.6 | 0 | 0 | 13.7 ±1.2 |  |
| line 10k | uPlot | 16.7 | 19.1 ±0.1 | 76.4 ±2.7 | 0 | 511 ±5.2 | 0 | 16.8 ±0.1 | 29.5 ±0.9 | 0 | 0 | 14 ±0.4 |  |
| line 100k | Jafari (canvas) | 16.7 | 43.1 ±2.2 | 344 ±28 | 46.3 ±0.5 | 920 ±35.9 | 0 | 16.8 ±0.1 | 65.5 ±3 | 0 | 0 | 14.3 ±0.3 |  |
| line 100k | Jafari (svg) | 16.8 | 25.4 ±2.2 | 378 ±18.6 | 68.1 | 327 ±47.9 | 0 | 16.8 | 55.5 ±3.9 | 0 | 0 | 13.5 ±2.3 |  |
| line 100k | Jafari (auto) | 16.7 | 24.2 ±3.6 | 402 ±48 | 69 ±7.9 | 264 ±52.5 | 0 | 16.7 | 40.9 ±3.1 | 0 | — | 15.6 ±1.1 |  |
| line 100k | Chart.js | 16.8 ±0.1 | 40.3 ±5.5 | 409 ±56.4 | 0 | 825 ±118 | 0 | 16.7 | 44.7 ±6.4 | 0 | 0 | 10.8 ±2.9 |  |
| line 100k | ECharts | 16.8 ±0.1 | 51.1 ±8.8 | 819 ±109 | 0 | 737 ±156 | 0 | 167 ±49.9 | 99.7 ±0.3 | 1250 ±519 | 200 ±64 | 14.7 ±2.9 |  |
| line 100k | uPlot | 16.8 ±0.1 | 63.2 ±17.6 | 720 ±294 | 0 | 1559 ±417 | 438 ±219 | 33.4 ±8.4 | 85 ±21.8 | 454 ±227 | 0 | 13.9 ±5.5 |  |
| line 1M | Jafari (canvas) | 33.4 ±8.4 | 81 ±20.8 | 969 ±246 | 51.9 ±5.1 | 1517 ±416 | 59 ±29.5 | 1567 ±758 | 101 ±1 | 2232 ±1116 | 190 ±68 | 13.4 ±6.2 |  |
| line 1M | Jafari (svg) | 50 ±16.7 | 74.1 ±25.2 | 1410 ±442 | 110 ±29.4 | 822 ±338 | 28 ±14 | 367 ±158 | 98.9 ±1.5 | 1465 ±733 | 111 ±55.5 | 13.7 ±0.4 |  |
| line 1M | Jafari (auto) | 66.7 ±25 | 75.7 ±25.5 | 1583 ±522 | 187 ±66.1 | 553 ±197 | 497 ±249 | 133 ±41.7 | 99.2 ±0.1 | 1054 ±527 | — | 13.7 ±5.1 |  |
| line 1M | Chart.js | 33.3 ±8.3 | 68.7 ±15.6 | 1064 ±254 | 0 | 1025 ±219 | 0 | 16.8 | 90.6 ±10.1 | 0 | 55 ±27.5 | 13.4 ±1.5 |  |
| line 1M | ECharts | 33.4 ±8.3 | 99.1 ±16.9 | 2582 ±494 | 0 | 466 ±37.5 | 14 ±7 | 1050 ±208 | 99.8 ±2.4 | 2965 ±70.5 | 649 ±78.5 | 13.9 ±2.4 |  |
| line 1M | uPlot | 16.8 ±0.1 | 55.5 ±7.6 | 496 ±39 | 0 | 1198 ±195 | 0 | 33.4 ±8.4 | 96.5 ±5.6 | 22 ±11 | 0 | 13.9 ±3.9 |  |
| area 1k | Jafari (canvas) | 16.8 | 41.8 ±9.5 | 423 ±107 | 60.7 ±9.4 | 784 ±169 | 0 | 16.7 | 56 ±15.6 | 0 | 0 | 12.7 ±0.6 |  |
| area 1k | Jafari (svg) | 16.8 ±0.1 | 18.9 ±2.4 | 268 ±19.8 | 56.7 ±2.1 | 258 ±59 | 0 | 16.7 | 25.9 ±5 | 0 | 0 | 12.3 ±0.4 |  |
| area 1k | Jafari (auto) | 16.8 | 17.3 ±1 | 266 ±7.6 | 59.7 ±4 | 225 ±40.7 | 0 | 16.8 | 31.1 ±7.9 | 0 | — | 11.4 ±1.8 |  |
| area 1k | Chart.js | 16.7 | 27.5 ±3 | 345 ±28.7 | 0 | 492 ±61.6 | 0 | 16.8 ±0.1 | 53.1 ±12.1 | 10 ±5 | 0 | 13.7 ±3.5 |  |
| area 1k | ECharts | 16.7 | 35.9 ±7.8 | 547 ±96.1 | 0 | 550 ±141 | 0 | 16.8 | 70 ±18.6 | 233 ±117 | 0 | 12.6 ±4.9 |  |
| area 1k | uPlot | 16.8 ±0.1 | 18.3 ±3.2 | 119 ±30.2 | 0 | 438 ±67.7 | 0 | 16.8 ±0.1 | 38.6 ±4.9 | 0 | 0 | 13.8 |  |
| area 10k | Jafari (canvas) | 16.8 ±0.1 | 54.1 ±9.3 | 449 ±102 | 52.9 ±7.3 | 1151 ±177 | 52 ±26 | 33.3 ±8.3 | 86.2 ±21.6 | 800 ±400 | 0 | 20.2 ±3.4 |  |
| area 10k | Jafari (svg) | 16.8 | 36.8 ±9.7 | 546 ±116 | 79.5 ±11.4 | 493 ±167 | 4 ±2 | 33.3 ±8.2 | 56.3 ±18.5 | 0 | 56 ±28 | 13.7 ±6 |  |
| area 10k | Jafari (auto) | 16.8 ±0.1 | 34.7 ±8.8 | 460 ±67.5 | 81.6 ±12.2 | 513 ±185 | 0 | 33.3 ±8.2 | 55.5 ±18.3 | 0 | — | 12.6 ±2 |  |
| area 10k | Chart.js | 16.8 ±0.1 | 57.5 ±11.2 | 756 ±133 | 0 | 996 ±207 | 0 | 16.7 | 49.2 ±8.5 | 0 | 0 | 11.5 ±1 |  |
| area 10k | ECharts | 16.8 | 49.3 ±9.9 | 630 ±84.9 | 0 | 872 ±218 | 0 | 16.8 ±0.1 | 78.8 ±12 | 0 | 52 ±26 | 12.1 ±1.3 |  |
| area 10k | uPlot | 16.7 | 36.6 ±5.3 | 105 ±7.9 | 0 | 1010 ±151 | 0 | 16.7 | 50.8 ±9.7 | 0 | 0 | 14.3 ±0.4 |  |
| area 100k | Jafari (canvas) | 16.8 ±0.1 | 72.7 ±12.4 | 482 ±76.8 | 52 ±4.9 | 1675 ±296 | 0 | 33.4 ±8.4 | 97.2 ±8.4 | 0 | 0 | 10.7 ±1.9 |  |
| area 100k | Jafari (svg) | 33.3 ±8.3 | 59.8 ±17.3 | 1012 ±287 | 115 ±20.7 | 704 ±224 | 0 | 33.4 ±8.3 | 88.3 ±23.7 | 0 | 0 | 13.8 ±2.1 |  |
| area 100k | Jafari (auto) | 33.3 ±8.3 | 59.6 ±19.6 | 1006 ±308 | 100 ±21.6 | 707 ±265 | 0 | 33.4 ±8.4 | 86.6 ±15.7 | 110 ±55 | — | 13.7 ±0.9 |  |
| area 100k | Chart.js | 16.8 ±0.1 | 59.9 ±12.6 | 528 ±111 | 0 | 1303 ±276 | 0 | 16.7 | 62.6 ±11.7 | 0 | 0 | 14.2 ±1.2 |  |
| area 100k | ECharts | 16.8 ±0.1 | 67.6 ±13.8 | 1062 ±218 | 0 | 1003 ±207 | 6 ±3 | 200 ±50.1 | 99.3 ±0.1 | 1602 ±607 | 155 ±39 | 10.3 ±2.4 |  |
| area 100k | uPlot | 16.8 ±0.1 | 54.4 ±10.3 | 178 ±25.3 | 0 | 1480 ±286 | 0 | 16.8 ±0.1 | 72.1 ±12.5 | 0 | 0 | 13.9 ±6.4 |  |
| area 1M | Jafari (canvas) | 33.4 ±8.3 | 87.5 ±15.6 | 1043 ±183 | 63.8 ±10.6 | 1594 ±298 | 62 ±31 | 100 ±16.7 | 99.4 ±0.1 | 793 ±320 | 105 ±13 | 13.8 ±0.4 |  |
| area 1M | Jafari (svg) | 16.8 ±0.1 | 57.2 ±6.5 | 1155 ±116 | 94.8 ±15.8 | 499 ±64.4 | 0 | 66.8 ±0 | 99.5 ±0 | 290 ±43 | 66 ±5 | 3.9 ±1.4 |  |
| area 1M | Jafari (auto) | 33.3 ±8.3 | 60.4 ±10.8 | 1211 ±162 | 91.8 ±15.7 | 550 ±158 | 0 | 99.9 ±16.7 | 99 ±0.3 | 381 ±157 | — | 11.1 ±0.1 |  |
| area 1M | Chart.js | 16.7 | 53.5 ±5.6 | 677 ±74 | 0 | 948 ±97.3 | 0 | 33.3 ±8.3 | 95.4 ±7.7 | 0 | 0 | 13.2 ±0.4 |  |
| area 1M | ECharts | 50 ±8.3 | 99 ±0.4 | 2474 ±23.6 | 0 | 610 ±30.4 | 37 ±18.5 | 1383 ±200 | 99.7 ±0.1 | 3121 ±142 | 1088 ±193 | 10.5 ±1.4 |  |
| area 1M | uPlot | 16.8 ±0.1 | 49.8 ±3.3 | 512 ±48.7 | 0 | 1003 ±51.1 | 0 | 16.8 ±0.1 | 97.2 ±3.3 | 0 | 0 | 13.6 ±1 |  |
| bar 1k | Jafari (canvas) | 16.8 | 48.9 ±7.1 | 443 ±61.4 | 105 ±18.4 | 941 ±137 | 6 ±3 | 16.8 ±0.1 | 73.4 ±8.7 | 0 | 0 | 10.9 ±0.6 |  |
| bar 1k | Jafari (svg) | 16.8 | 39.3 ±3.2 | 511 ±46.4 | 115 ±0.5 | 568 ±49.5 | 75 ±27 | 16.8 ±0.1 | 74 ±8.9 | 0 | 0 | 11.5 ±0.7 |  |
| bar 1k | Jafari (auto) | 16.8 | 36.1 ±3.4 | 472 ±34.7 | 92.9 ±4.6 | 540 ±69.4 | 110 ±53.5 | 16.8 | 68.5 ±12.8 | 0 | — | 11.6 ±0.5 |  |
| bar 1k | Chart.js | 16.8 ±0.1 | 55.1 ±9.8 | 1171 ±214 | 0 | 508 ±86.8 | 0 | 16.8 ±0.1 | 62.1 ±11.4 | 0 | 0 | 12 ±1 |  |
| bar 1k | ECharts | 16.8 ±0.1 | 51 ±3.4 | 454 ±27.7 | 0 | 1287 ±99.5 | 933 ±65.5 | 450 ±74.9 | 99.6 ±0.3 | 2751 ±12.5 | 356 ±178 | 13.4 ±0.4 |  |
| bar 1k | uPlot | 16.8 ±0.1 | 23.3 ±0.2 | 80.1 ±5.5 | 0 | 629 ±1.4 | 240 ±13.5 | 16.7 | 46.6 ±5.6 | 0 | 0 | 13.9 ±1 |  |
| bar 10k | Jafari (canvas) | 33.4 | 96 ±0.2 | 897 ±19.6 | 59.7 ±2.3 | 2050 ±16.7 | 17 ±8.5 | 50.1 ±0.1 | 99.4 ±0.3 | 0 | 82 ±41 | 13.7 ±1.9 |  |
| bar 10k | Jafari (svg) | 49.9 ±8.3 | 76 ±0.8 | 1462 ±16.8 | 182 ±5 | 704 ±5.3 | 77 ±8.5 | 100 ±8.4 | 98 ±1.3 | 727 ±260 | 93 ±7.5 | 11.9 ±1.9 |  |
| bar 10k | Jafari (auto) | 50.1 ±8.4 | 83.6 ±5.2 | 1503 ±37 | 189 ±4.3 | 923 ±140 | 92 ±41.5 | 117 ±16.7 | 99 ±0.5 | 1206 ±423 | — | 11.6 ±5.4 |  |
| bar 10k | Chart.js | 66.7 ±8.4 | 99.9 ±0.1 | 2802 ±44.1 | 0 | 346 ±8.2 | 115 ±51 | 66.7 ±8.3 | 99.5 ±0.1 | 139 ±69 | 102 ±15.5 | 13.6 |  |
| bar 10k | ECharts | 117 ±16.7 | 98.2 ±0.1 | 142 ±3.7 | 0 | 3125 ±51.6 | 1696 ±131 | 133 ±16.7 | 99.3 ±0.1 | 1550 ±126 | 81 ±40.5 | 13.9 ±1.9 |  |
| bar 10k | uPlot | 133 ±0 | 96.6 ±0.5 | 38.6 ±2.8 | 0 | 3086 ±57.8 | 1472 ±12.5 | 100 ±0 | 99.1 ±0.1 | 1216 ±28.5 | 0 | 7.7 ±2.8 |  |
| bar 100k | Jafari (canvas) | 133 ±8.4 | 99.1 ±0.1 | 2240 ±3.3 | 21 ±0.8 | 1120 ±5.8 | 1076 ±71 | 483 ±25 | 99.6 | 2893 ±14 | 346 ±1.5 | 12.6 ±3.6 |  |
| bar 100k | Jafari (auto) | 1133 ±308 | 99.7 ±0.4 | 1839 ±194 | 154 ±9.1 | 2219 ±388 | 3222 ±535 | 1550 ±283 | 99.9 ±0.2 | 4751 ±530 | — | 12.6 ±1.5 |  |
| bar 100k | Chart.js | 617 ±66.7 | 99.9 | 3306 ±33.2 | 0 | 623 ±101 | 3389 ±93.5 | 483 ±16.7 | 100 ±0.3 | 2769 ±40.5 | 603 ±54 | 9.9 ±3 |  |
| bar 100k | ECharts | 2450 ±425 | 99.8 | 84.8 ±5.1 | 0 | 6340 ±870 | 6216 ±873 | 2217 ±242 | 99.9 ±0.1 | 4212 ±460 | 2019 ±36 | 13.2 ±2.3 |  |
| bar 100k | uPlot | 66.7 | 99.7 | 64.5 ±0.2 | 0 | 4876 ±89.2 | 3630 ±151 | 2133 ±142 | 99.6 | 3964 ±195 | 0 | 12.9 ±0.5 |  |
| bar 1M | Jafari (canvas) | 3767 ±25 | 100 ±0 | 2410 ±13.3 | 0.8 ±0.1 | 5458 ±121 | 7737 ±130 | 5183 ±492 | 99.8 ±0.1 | 5137 ±489 | 3078 ±37.5 | 11 ±1 |  |
| bar 1M | Jafari (auto) | 27932 ±1342 | 100 | 103 ±34 | 0 | 28034 ±1373 | 27902 ±1341 | 14066 ±1883 | 100 | 59339 ±8392 | — | 20.8 ±5.2 |  |
| bar 1M | Chart.js | 5200 ±233 | 100 ±0 | 5188 ±225 | 0 | 5858 ±596 | 10928 ±823 | 5100 ±525 | 100 ±0.1 | 5054 ±527 | 5444 ±346 | 7.7 ±0.8 |  |
| bar 1M | ECharts | 51015 ±1550 | 100 | 1403 ±118 | 0 | 105557 ±163 | 106500 ±42.5 | 28566 ±2117 | 100 | 28516 ±2110 | 25678 ±1894 | 22 ±0.6 |  |
| bar 1M | uPlot | 49031 ±4133 | 100 | 360 ±50.3 | 0 | 93509 ±5005 | 93760 ±5054 | 28999 ±158 | 100 | 28961 ±165 | 37978 ±6451 | 10.6 ±0.6 |  |
| scatter 1k | Jafari (canvas) | 16.8 ±0.1 | 35.9 ±5.6 | 340 ±50.5 | 211 ±43.4 | 544 ±77.4 | 0 | 16.8 ±0.1 | 56.9 ±6.5 | 0 | 0 | 13.6 ±0.4 |  |
| scatter 1k | Jafari (svg) | 16.8 ±0.1 | 36.9 ±4.5 | 411 ±49.5 | 240 ±24 | 470 ±64.3 | 0 | 33.4 ±0.1 | 52.8 ±3.3 | 0 | 0 | 6.5 ±1.8 |  |
| scatter 1k | Jafari (auto) | 16.7 | 29.7 ±0.3 | 355 ±4.4 | 216 ±7.3 | 355 ±18 | 0 | 16.8 ±0.1 | 29.9 ±4.6 | 0 | — | 8.9 ±0.9 |  |
| scatter 1k | Chart.js | 16.7 | 28.5 ±0.6 | 409 ±2.2 | 0 | 463 ±18.9 | 0 | 16.7 | 61.9 ±4.6 | 0 | 0 | 9.8 ±0.5 |  |
| scatter 1k | ECharts | 16.8 ±0.1 | 37.9 ±4.8 | 797 ±93.3 | 0 | 365 ±54.4 | 0 | 16.8 | 82.7 ±5.8 | 0 | 0 | 10.9 ±0.6 |  |
| scatter 1k | uPlot | 16.8 ±0.1 | 13.4 ±1.5 | 88.1 ±9.3 | 0 | 321 ±35.5 | 0 | 16.7 | 24.1 ±3.8 | 0 | 0 | 13.9 ±0.2 |  |
| scatter 10k | Jafari (canvas) | 33.3 | 59.4 ±5.7 | 419 ±23 | 56.2 ±5.7 | 1370 ±154 | 34 ±15.5 | 66.8 ±8.3 | 99.5 ±0 | 393 ±197 | 53 ±26.5 | 13.6 ±1.3 |  |
| scatter 10k | Jafari (svg) | 33.4 ±0.1 | 40.8 ±4 | 393 ±33.8 | 167 ±19.7 | 683 ±70.9 | 154 ±44.5 | 133 ±8.3 | 98.9 ±0.1 | 1509 ±7 | 0 | 13.3 ±6.3 |  |
| scatter 10k | Jafari (auto) | 33.3 | 39.6 ±3.1 | 441 ±24.1 | 145 ±2.8 | 624 ±73.4 | 106 ±3.5 | 117 ±8.4 | 98.2 ±1.6 | 1568 ±343 | — | 14 ±4.5 |  |
| scatter 10k | Chart.js | 33.3 ±0 | 64.8 ±4.9 | 847 ±79.3 | 0 | 1147 ±71.1 | 42 ±20.5 | 83.3 ±16.6 | 99.7 ±0.2 | 309 ±152 | 0 | 13.5 ±3.1 |  |
| scatter 10k | ECharts | 16.8 | 56.7 ±4.1 | 1151 ±98.8 | 0 | 591 ±24.9 | 0 | 50 ±0.1 | 99.8 ±0.4 | 8 ±4 | 58 ±29 | 14.9 ±1 |  |
| scatter 10k | uPlot | 16.8 | 25.2 ±0.9 | 183 ±16.7 | 0 | 587 ±11.7 | 0 | 33.4 ±0.1 | 98.8 ±0 | 0 | 0 | 11.1 ±0.6 |  |
| scatter 100k | Jafari (canvas) | 66.6 ±8.3 | 99.3 ±0.2 | 695 ±12.1 | 23.5 ±1.3 | 2775 ±31.1 | 941 ±15.5 | 483 ±16.7 | 99.9 ±0.1 | 2807 ±53 | 374 ±6 | 14.1 ±0.4 |  |
| scatter 100k | Jafari (auto) | 183 ±8.4 | 93.9 ±1.3 | 740 ±95.2 | 187 ±0.8 | 2425 ±38.9 | 1293 ±46.5 | 450 ±8.3 | 99.6 ±0.1 | 2993 ±128 | — | 13.6 ±2.3 |  |
| scatter 100k | Chart.js | 133 ±16.7 | 99.8 ±0.1 | 1973 ±10.3 | 0 | 1559 ±1.3 | 1432 ±146 | 533 ±25 | 99.9 ±0.1 | 3084 ±106 | 492 ±5.5 | 13.8 ±4.1 |  |
| scatter 100k | ECharts | 33.4 | 99.1 ±0.3 | 952 ±9.6 | 0 | 2358 ±9.6 | 787 ±21.5 | 433 ±16.8 | 99.7 | 2913 ±115 | 230 ±2.5 | 15.1 ±0.8 |  |
| scatter 100k | uPlot | 33.4 ±0.1 | 79.3 ±3 | 444 ±17.9 | 0 | 2143 ±91.3 | 514 ±44 | 300 ±16.7 | 99.3 ±0 | 2425 ±11 | 190 ±95 | 14.2 ±1.3 |  |
| scatter 1M | Jafari (canvas) | 4467 ±142 | 99.9 | 3069 ±97.5 | 0.8 ±0.2 | 5913 ±231 | 8881 ±329 | 4683 ±267 | 99.9 ±0.2 | 4643 ±265 | 3207 ±161 | 14 ±0.3 |  |
| scatter 1M | Jafari (auto) | 4500 ±133 | 99.9 | 3200 ±160 | 0.6 ±0 | 5568 ±110 | 8447 ±51 | 4267 ±50 | 99.7 ±0.1 | 4229 ±57 | — | 9.4 ±0.9 |  |
| scatter 1M | Chart.js | 5333 ±317 | 99.9 | 5306 ±315 | 0 | 5664 ±513 | 10867 ±828 | 5533 ±383 | 99.8 | 5493 ±385 | 5607 ±301 | 13.4 ±1.2 |  |
| scatter 1M | ECharts | 9083 | 100 | 1841 | 0 | 19977 | 21596 | 10033 | 100 | 9987 | 9266 | 11.8 |  |
| scatter 1M | uPlot | 5500 | 99.9 | 680 | 0 | 10438 | 11016 | 4967 | 99.5 | 4920 | 341 | 12.3 |  |
| line 1k × 24 charts | Jafari (canvas) | 16.8 | 83.8 | 944 | 225 | 1408 | 0 | 33.4 | 99.2 | 0 | 0 | 14 |  |
| line 1k × 24 charts | Jafari (svg) | 16.8 | 70 | 1230 | 263 | 647 | 0 | 50 | 88.3 | 0 | 0 | 4 |  |
| line 1k × 24 charts | Jafari (auto) | 33.3 | 76.8 | 1266 | 253 | 824 | 0 | 33.4 | 81.2 | 0 | — | 13.3 |  |
| line 1k × 24 charts | Chart.js | 33.3 | 97.7 | 2067 | 0 | 919 | 0 | 33.4 | 99.2 | 0 | 0 | 13.9 |  |
| line 1k × 24 charts | ECharts | 33.4 | 99.2 | 2406 | 0 | 661 | 0 | 50 | 99.7 | 0 | 91 | 12.3 |  |
| line 1k × 24 charts | uPlot | 16.8 | 41.5 | 226 | 0 | 1040 | 0 | 16.8 | 95.5 | 0 | 0 | 13 |  |
| line 10k × 24 charts | Jafari (canvas) | 33.4 | 99.8 | 812 | 151 | 2087 | 0 | 33.4 | 99.7 | 0 | 0 | 13.7 |  |
| line 10k × 24 charts | Jafari (svg) | 16.7 | 67.9 | 1370 | 206 | 484 | 0 | 33.3 | 93 | 0 | 0 | 13.4 |  |
| line 10k × 24 charts | Jafari (auto) | 16.8 | 69.1 | 1434 | 211 | 456 | 0 | 33.4 | 91.7 | 0 | — | 13.1 |  |
| line 10k × 24 charts | Chart.js | 50.1 | 99.3 | 1856 | 0 | 1226 | 16 | 33.4 | 99.1 | 0 | 0 | 7.9 |  |
| line 10k × 24 charts | ECharts | 49.9 | 99.3 | 2288 | 0 | 803 | 32 | 200 | 99.7 | 2131 | 282 | 12.2 |  |
| line 10k × 24 charts | uPlot | 16.8 | 87.5 | 396 | 0 | 2266 | 0 | 33.3 | 99.4 | 0 | 0 | 13.7 |  |
| area 1k × 24 charts | Jafari (canvas) | 33.3 | 70.6 | 778 | 132 | 1254 | 0 | 33.4 | 99.6 | 0 | 0 | 12.7 |  |
| area 1k × 24 charts | Jafari (svg) | 16.8 | 52.8 | 1036 | 182 | 391 | 0 | 33.4 | 86 | 0 | 0 | 13.9 |  |
| area 1k × 24 charts | Jafari (auto) | 33.3 | 72.4 | 1426 | 234 | 545 | 0 | 33.4 | 87.1 | 0 | — | 13.9 |  |
| area 1k × 24 charts | Chart.js | 49.9 | 99 | 2065 | 0 | 973 | 27 | 50.1 | 99.3 | 5 | 61 | 5 |  |
| area 1k × 24 charts | ECharts | 49.9 | 98.6 | 2301 | 0 | 736 | 8 | 66.7 | 99 | 106 | 110 | 13.6 |  |
| area 1k × 24 charts | uPlot | 16.8 | 48.7 | 213 | 0 | 1270 | 0 | 33.4 | 98.1 | 0 | 0 | 13.1 |  |
| area 10k × 24 charts | Jafari (canvas) | 33.4 | 99.1 | 854 | 117 | 2079 | 0 | 50.1 | 99.4 | 10 | 65 | 14.3 |  |
| area 10k × 24 charts | Jafari (svg) | 33.4 | 86.9 | 1919 | 207 | 538 | 0 | 50 | 95.7 | 0 | 51 | 10.4 |  |
| area 10k × 24 charts | Jafari (auto) | 33.4 | 88.5 | 1940 | 186 | 579 | 0 | 50 | 94.4 | 0 | — | 13.9 |  |
| area 10k × 24 charts | Chart.js | 100 | 99.6 | 1905 | 0 | 1201 | 855 | 33.4 | 99.8 | 4 | 62 | 2.3 |  |
| area 10k × 24 charts | ECharts | 50 | 99.4 | 2131 | 0 | 954 | 28 | 200 | 99 | 2091 | 211 | 10.9 |  |
| area 10k × 24 charts | uPlot | 33.3 | 98.8 | 384 | 0 | 2648 | 0 | 33.4 | 99.2 | 0 | 0 | 13.6 |  |
| bar 1k × 24 charts | Jafari (canvas) | 66.6 | 99.4 | 1757 | 197 | 1145 | 241 | 100 | 99.4 | 1079 | 92 | 13.2 |  |
| bar 1k × 24 charts | Jafari (svg) | 66.7 | 97.5 | 2248 | 242 | 533 | 182 | 117 | 99.5 | 1210 | 129 | 7.2 |  |
| bar 1k × 24 charts | Jafari (auto) | 66.6 | 97.5 | 2211 | 224 | 611 | 224 | 150 | 99.5 | 1725 | — | 10.8 |  |
| bar 1k × 24 charts | Chart.js | 167 | 99.7 | 2808 | 0 | 347 | 1758 | 133 | 99.8 | 1645 | 234 | 2.7 |  |
| bar 1k × 24 charts | ECharts | 66.7 | 99.2 | 2568 | 0 | 527 | 168 | 117 | 99.6 | 1126 | 111 | 12.9 |  |
| bar 1k × 24 charts | uPlot | 33.3 | 58.2 | 223 | 0 | 1580 | 84 | 66.6 | 99.8 | 66 | 0 | 10.8 |  |
| bar 10k × 24 charts | Jafari (canvas) | 167 | 99.9 | 2417 | 43.5 | 1150 | 2478 | 633 | 99.6 | 2824 | 704 | 9.8 |  |
| bar 10k × 24 charts | Jafari (svg) | 1067 | 99.8 | 2547 | 69.9 | 1190 | 2970 | 1017 | 100 | 3538 | 825 | 3.9 |  |
| bar 10k × 24 charts | Jafari (auto) | 783 | 99.9 | 2489 | 77.5 | 1214 | 2853 | 983 | 99.9 | 3397 | — | 9.7 |  |
| bar 10k × 24 charts | Chart.js | 900 | 100 | 2831 | 0 | 1128 | 3693 | 917 | 100 | 3301 | 879 | 9.1 |  |
| bar 10k × 24 charts | ECharts | 66.7 | 99.9 | 1124 | 0 | 2632 | 1859 | 833 | 99.1 | 3001 | 256 | 13.1 |  |
| bar 10k × 24 charts | uPlot | 33.4 | 99.6 | 362 | 0 | 3368 | 1311 | 517 | 99.4 | 3142 | 50 | 12.7 |  |
| scatter 1k × 24 charts | Jafari (canvas) | 66.7 | 99.4 | 946 | 762 | 1468 | 276 | 150 | 99.5 | 1801 | 59 | 12.9 |  |
| scatter 1k × 24 charts | Jafari (svg) | 66.7 | 96.6 | 1168 | 951 | 872 | 218 | 133 | 97.1 | 1380 | 0 | 4.3 |  |
| scatter 1k × 24 charts | Jafari (auto) | 66.7 | 98.5 | 1202 | 967 | 876 | 286 | 100 | 95.4 | 932 | — | 7.9 |  |
| scatter 1k × 24 charts | Chart.js | 50.1 | 99.7 | 1868 | 0 | 1262 | 256 | 133 | 99.9 | 1794 | 62 | 9.4 |  |
| scatter 1k × 24 charts | ECharts | 66.7 | 99 | 2679 | 0 | 551 | 403 | 233 | 99.4 | 2285 | 302 | 11.6 |  |
| scatter 1k × 24 charts | uPlot | 16.8 | 40.9 | 325 | 0 | 924 | 0 | 49.9 | 99.5 | 0 | 0 | 0.7 |  |
| scatter 10k × 24 charts | Jafari (canvas) | 117 | 99.9 | 804 | 44.1 | 3183 | 2597 | 967 | 99.5 | 3596 | 264 | 10.3 |  |
| scatter 10k × 24 charts | Jafari (svg) | 767 | 98.2 | 616 | 144 | 2470 | 2284 | 867 | 99.8 | 3725 | 239 | 6.3 |  |
| scatter 10k × 24 charts | Jafari (auto) | 833 | 98.7 | 753 | 137 | 2334 | 2368 | 850 | 99.9 | 3875 | — | 5.5 |  |
| scatter 10k × 24 charts | Chart.js | 1133 | 99.8 | 1523 | 0 | 2751 | 3564 | 1183 | 99.8 | 3319 | 259 | 1.9 |  |
| scatter 10k × 24 charts | ECharts | 483 | 99.7 | 2323 | 0 | 1360 | 2619 | 667 | 99.7 | 2882 | 460 | 12.9 |  |
| scatter 10k × 24 charts | uPlot | 33.4 | 99.2 | 805 | 0 | 2557 | 655 | 367 | 99.7 | 2587 | 92 | 14.1 |  |
| line 100k × 24 charts | Jafari (canvas) | 66.7 | 99.4 | 1505 | 120 | 1458 | 54 | 133 | 99.6 | 1597 | 116 | 11.8 |  |
| line 100k × 24 charts | Jafari (svg) | 66.7 | 97.9 | 2304 | 165 | 542 | 51 | 133 | 99.9 | 1688 | 160 | 7 |  |
| line 100k × 24 charts | Jafari (auto) | 50.1 | 96.2 | 2353 | 163 | 477 | 76 | 150 | 99.9 | 1711 | — | 3.1 |  |
| line 100k × 24 charts | Chart.js | 33.4 | 99.4 | 1689 | 0 | 1374 | 4 | 50 | 99.7 | 2 | 75 | 11.2 |  |
| line 100k × 24 charts | ECharts | 66.7 | 99.3 | 2555 | 0 | 563 | 187 | 1383 | 99.9 | 3405 | 884 | 8.6 |  |
| line 100k × 24 charts | uPlot | 33.4 | 99 | 828 | 0 | 2217 | 6 | 50.1 | 98.9 | 11 | 69 | 13.9 |  |

## Bundle size: minimal app with one line chart

| app | min KB | gzip KB | lazy chunks gzip KB | note |
| --- | --- | --- | --- | --- |
| Jafari Charts: LineChart (React external) | 113.2 | 41.4 | 1.6 | library only; the app already ships React |
| Jafari Charts: LineChart + React 19 | 329.2 | 107.2 | 1.6 | everything a non-React page would add |
| Chart.js: line (tree-shaken registration) | 149.9 | 52.2 | — |  |
| Chart.js: chart.js/auto | 201.7 | 68.4 | — | every controller, scale and plugin |
| ECharts: line (echarts/core, tree-shaken) | 481.4 | 161.2 | — |  |
| ECharts: full import | 1090.4 | 358 | — | every chart type and component |
| uPlot: line | 49.9 | 21.6 | — | whole library (no tree shaking); its small stylesheet not included |

Jafari Charts is a React library, so the fair comparison depends on the app: in a React app React is already paid for (first row); on a page without React it is not (second row). The lazy chunk is the canvas renderer, loaded on first canvas use.

## Method

- **Pages.** One static page per library, built by Vite in production mode
  (`benchmarks/compare/pages/*`); Jafari resolves to its built `dist`, as installed from npm.
  Each page installs the same harness (`src/harness.ts`) with a thin adapter over the library's
  public API (`src/adapters/*`), so data, sizes and scripts are identical.
- **Data.** Seeded (Park–Miller) and identical for every library: line/area/bar = random walk
  over x = index, scatter = noisy two-band cloud with increasing x. Each library gets the data
  in its own documented input form (Jafari row objects, Chart.js `{x, y}` with
  `parsing: false`, ECharts `[x, y]` pairs, uPlot typed-array columns), converted before any
  timing starts.
- **Configuration.** Animations off everywhere; canvas 2D for every competitor; Jafari as
  canvas, svg and auto. Each library's documented large-data
  settings: Chart.js decimation (LTTB) for lines/areas and pre-parsed data; ECharts `sampling:
  'lttb'` for lines, `large` for bars/scatter and progressive rendering off (so every frame
  shows the whole chart, as with the others); uPlot defaults; Jafari defaults (LTTB to ~2 points
  per pixel) with straight segments (`curve="linear"`, like the others). Single chart
  960 × 400; dashboard 24 charts of 300 × 150 sharing one dataset. DPR 1, viewport 1280 × 1000.
- **First render** = from creating the charts to the end of the frame in which every chart has
  drawn (uPlot/Chart.js draw synchronously; ECharts until its `finished` event; Jafari until its
  marks are in the DOM/canvas). Before it, every page mounts and destroys one chart with the same data,
  so library code is parsed and Jafari's lazy canvas chunk is loaded — no network in the number.
- **Data update** = replace the whole dataset (new seed), median of 3. Both times start right
  after a frame and end with the frame that shows the result, so ~17 ms means "fits in one
  frame" and differences below a frame are within the measurement's resolution.
- **Pan/zoom FPS** = a 3 s requestAnimationFrame script that sets the visible x range every
  frame: zoom from 100% to 5% of the range, then pan back and forth. Through each library's
  API (Jafari `xDomain` / `categoryRange`, Chart.js scale min/max + `update('none')`,
  ECharts `dataZoom` action, uPlot `setScale`), so gesture handling is not measured.
- **Live-append FPS** = 3 s in which every frame appends 10 points and drops 10 (sliding window),
  using each API's normal update path (Jafari new `data` array, Chart.js new dataset array,
  ECharts `setOption`, uPlot `setData` on typed-array views).
- **CPU / long tasks** via CDP `Performance.getMetrics` and `PerformanceObserver('longtask')`;
  **memory** via CDP `HeapProfiler.collectGarbage` + `Runtime.getHeapUsage` (V8 heap +
  Blink/DOM heap + ArrayBuffer backing stores; charts mounted minus the same page with the data
  prepared and no chart, so the dataset itself is not counted).
- **Conditions.** Normal; no GPU (`--disable-gpu`, SwiftShader); weak device via CDP
  `Emulation.setCPUThrottlingRate` 4× and 6×. The non-normal conditions run a reduced matrix
  (canvas variants, line and scatter at 10k–1M, the line dashboard).
- **Runs.** Each run is a fresh browser context; runs are interleaved in rounds (run 1 of every
  cell, then run 2 …) so drifts of the machine spread evenly. Cells marked "not run" were
  excluded by design: SVG is not run for bars/scatter above 10k marks (one DOM node per mark;
  `auto` switches to canvas there); 24 × 1M-point dashboards are not run (memory).

## Caveats

- Absolute numbers depend on the machine and on other load on it; compare columns within one
  report. Headless Chromium in a container rasterises in software, which penalises fill-heavy
  drawing (areas, many bars) more than a desktop GPU would.
- The pan script measures rendering under a changing viewport, not gesture code; live-append
  uses one shape of streaming (full window replaced per frame). Libraries with an in-place
  append API could do better with code specific to them.
- Default visual output differs (axes, ticks, tooltips); each library draws its own defaults.
