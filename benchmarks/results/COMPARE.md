# Benchmark Lab: Jafari Charts vs Chart.js, ECharts, uPlot

Generated 2026-12-03T15:21:40.020Z · profile `full` · 1 run(s) per cell, median ±half-range · 12th Gen Intel(R) Core(TM) i5-12400 (4 cores, 13 GB) · 1280×1000, DPR 1 · run took 42 min

Versions: Jafari Charts 1.0.0 (React 19.3.1), Chart.js 4.6.2, ECharts 6.1.0, uPlot 1.6.32. Regenerate with `pnpm bench:compare`; raw numbers of every run are in `compare.json`.

## Browser and conditions

| condition | browser | WebGL renderer | idle rAF FPS |
| --- | --- | --- | --- |
| Normal | Chromium 156.0.8078.80 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver) | 60 |

Idle rAF FPS is the ceiling: the frame rate of an empty loop in that condition. Inside the container there is no GPU passthrough, so the normal condition also rasterises in software.

## Where Jafari loses (normal condition)

Generated: every scenario and metric where the best Jafari renderer is more than 10% behind the best of the other three (and the gap is above noise: 5 ms, 3 FPS, 5 points of busy % or 1 MB).

- line 100k — First render, ms: Jafari (svg) 17.5 ms vs Chart.js 11.5 ms (×1.5)
- line 100k — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 1.8 MB vs uPlot 0.1 MB (×18)
- line 1M — First render, ms: Jafari (svg) 30.5 ms vs Chart.js 17.8 ms (×1.7)
- line 1M — Data update, ms: Jafari (svg) 25.8 ms vs Chart.js 17.6 ms (×1.5)
- line 1M — Live-append FPS (3 s): Jafari (svg) 46.4 fps vs Chart.js 60 fps (×1.3)
- line 1M — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (auto) 15.6 MB vs uPlot 0.1 MB (×156)
- area 100k — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 2 MB vs uPlot 0.1 MB (×20)
- area 1M — First render, ms: Jafari (svg) 30.1 ms vs Chart.js 19.8 ms (×1.5)
- area 1M — Data update, ms: Jafari (auto) 26.6 ms vs Chart.js 19.1 ms (×1.4)
- area 1M — Live-append FPS (3 s): Jafari (svg) 45.1 fps vs Chart.js 60 fps (×1.3)
- area 1M — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (auto) 15.6 MB vs uPlot 0.1 MB (×156)
- bar 10k — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 3 MB vs uPlot 0.1 MB (×30)
- bar 100k — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 28.6 MB vs uPlot 0.1 MB (×286)
- bar 1M — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 315 MB vs uPlot 0.1 MB (×3149)
- scatter 1k — Main thread busy during pan/zoom, %: Jafari (auto) 21.5 % vs uPlot 15.3 % (×1.4)
- scatter 10k — Live-append FPS (3 s): Jafari (canvas) 21.4 fps vs uPlot 58 fps (×2.7)
- scatter 10k — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 1.1 MB vs uPlot 0.1 MB (×11)
- scatter 100k — First render, ms: Jafari (auto) 429 ms vs uPlot 219 ms (×2)
- scatter 100k — Data update, ms: Jafari (auto) 426 ms vs uPlot 223 ms (×1.9)
- scatter 100k — Pan/zoom FPS (3 s): Jafari (canvas) 28 fps vs uPlot 49.4 fps (×1.8)
- scatter 100k — Main thread busy during pan/zoom, %: Jafari (auto) 91.7 % vs uPlot 71.3 % (×1.3)
- scatter 100k — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (auto) 7.3 MB vs uPlot 0.1 MB (×73)
- scatter 1M — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 72.8 MB vs uPlot 0 MB (×Infinity)
- line 1k × 24 charts — Main thread busy during pan/zoom, %: Jafari (auto) 47.6 % vs uPlot 41.8 % (×1.1)
- line 1k × 24 charts — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 4.4 MB vs uPlot 2.1 MB (×2.1)
- line 10k × 24 charts — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (svg) 8 MB vs uPlot 2.1 MB (×3.8)
- area 1k × 24 charts — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 5 MB vs uPlot 2.1 MB (×2.4)
- area 10k × 24 charts — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 8 MB vs uPlot 2.1 MB (×3.8)
- bar 1k × 24 charts — First render, ms: Jafari (auto) 121 ms vs uPlot 59.4 ms (×2)
- bar 1k × 24 charts — Data update, ms: Jafari (svg) 84.5 ms vs uPlot 44.3 ms (×1.9)
- bar 1k × 24 charts — Pan/zoom FPS (3 s): Jafari (svg) 45.1 fps vs uPlot 53 fps (×1.2)
- bar 1k × 24 charts — Live-append FPS (3 s): Jafari (auto) 13.7 fps vs uPlot 23.9 fps (×1.7)
- bar 1k × 24 charts — Main thread busy during pan/zoom, %: Jafari (svg) 97.8 % vs uPlot 53.2 % (×1.8)
- bar 1k × 24 charts — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 9.2 MB vs uPlot 2.1 MB (×4.4)
- bar 10k × 24 charts — First render, ms: Jafari (canvas) 720 ms vs uPlot 521 ms (×1.4)
- bar 10k × 24 charts — Pan/zoom FPS (3 s): Jafari (canvas) 7.9 fps vs uPlot 39.1 fps (×4.9)
- bar 10k × 24 charts — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 60.5 MB vs uPlot 2.1 MB (×28.8)
- scatter 1k × 24 charts — Pan/zoom FPS (3 s): Jafari (svg) 36.6 fps vs uPlot 58.7 fps (×1.6)
- scatter 1k × 24 charts — Live-append FPS (3 s): Jafari (svg) 13.2 fps vs uPlot 33.1 fps (×2.5)
- scatter 1k × 24 charts — Main thread busy during pan/zoom, %: Jafari (svg) 92.4 % vs uPlot 41.3 % (×2.2)
- scatter 1k × 24 charts — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 5.6 MB vs uPlot 2 MB (×2.8)
- scatter 10k × 24 charts — Pan/zoom FPS (3 s): Jafari (canvas) 9.9 fps vs uPlot 45.4 fps (×4.6)
- scatter 10k × 24 charts — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (canvas) 21.2 MB vs uPlot 2.1 MB (×10.1)
- line 100k × 24 charts — First render, ms: Jafari (svg) 85.4 ms vs uPlot 72.3 ms (×1.2)
- line 100k × 24 charts — Data update, ms: Jafari (svg) 61.2 ms vs uPlot 43.7 ms (×1.4)
- line 100k × 24 charts — Live-append FPS (3 s): Jafari (svg) 18.8 fps vs Chart.js 25.6 fps (×1.4)
- line 100k × 24 charts — Memory of the charts after GC (JS + DOM + ArrayBuffers), MB: Jafari (svg) 40.8 MB vs uPlot 2.4 MB (×17)

## Where Jafari leads (normal condition)

- line 1k — Main thread busy during pan/zoom, %: Jafari (svg) 12.5 % vs uPlot 18.6 % (×1.5)
- line 10k — Main thread busy during pan/zoom, %: Jafari (auto) 15.4 % vs uPlot 24.6 % (×1.6)
- line 100k — Main thread busy during pan/zoom, %: Jafari (svg) 14.9 % vs Chart.js 30 % (×2)
- line 1M — Main thread busy during pan/zoom, %: Jafari (auto) 16 % vs Chart.js 34.6 % (×2.2)
- area 10k — Main thread busy during pan/zoom, %: Jafari (svg) 15.8 % vs ECharts 25.4 % (×1.6)
- area 100k — Main thread busy during pan/zoom, %: Jafari (auto) 18.5 % vs uPlot 33.4 % (×1.8)
- area 1M — Main thread busy during pan/zoom, %: Jafari (svg) 17.9 % vs Chart.js 41.3 % (×2.3)
- bar 10k — First render, ms: Jafari (canvas) 48.7 ms vs Chart.js 59 ms (×1.2)
- bar 10k — Data update, ms: Jafari (canvas) 43.4 ms vs Chart.js 54.2 ms (×1.2)
- bar 10k — Pan/zoom FPS (3 s): Jafari (auto) 56 fps vs Chart.js 33 fps (×1.7)
- bar 10k — Main thread busy during pan/zoom, %: Jafari (auto) 51.2 % vs uPlot 95 % (×1.9)
- bar 100k — First render, ms: Jafari (canvas) 365 ms vs Chart.js 430 ms (×1.2)
- bar 1M — First render, ms: Jafari (canvas) 3116 ms vs Chart.js 3751 ms (×1.2)
- scatter 1M — Data update, ms: Jafari (canvas) 4026 ms vs Chart.js 4513 ms (×1.1)
- line 1k × 24 charts — First render, ms: Jafari (auto) 31.5 ms vs uPlot 40.9 ms (×1.3)
- line 10k × 24 charts — Main thread busy during pan/zoom, %: Jafari (svg) 63.9 % vs uPlot 88 % (×1.4)
- area 1k × 24 charts — First render, ms: Jafari (svg) 36.8 ms vs uPlot 47.5 ms (×1.3)
- area 1k × 24 charts — Data update, ms: Jafari (svg) 19.5 ms vs uPlot 24.9 ms (×1.3)
- area 1k × 24 charts — Live-append FPS (3 s): Jafari (auto) 58 fps vs uPlot 50.7 fps (×1.1)
- area 10k × 24 charts — Main thread busy during pan/zoom, %: Jafari (svg) 76.5 % vs uPlot 99.1 % (×1.3)
- scatter 1k × 24 charts — First render, ms: Jafari (svg) 42.2 ms vs uPlot 60.8 ms (×1.4)
- scatter 10k × 24 charts — First render, ms: Jafari (auto) 208 ms vs uPlot 317 ms (×1.5)
- scatter 10k × 24 charts — Data update, ms: Jafari (svg) 181 ms vs uPlot 297 ms (×1.6)
- line 100k × 24 charts — Pan/zoom FPS (3 s): Jafari (svg) 60 fps vs uPlot 50.4 fps (×1.2)
- line 100k × 24 charts — Main thread busy during pan/zoom, %: Jafari (auto) 67.2 % vs Chart.js 99.6 % (×1.5)

## Normal

### First render, ms

| scenario | Jafari (canvas) | Jafari (svg) | Jafari (auto) | Jafari (webgl) | Chart.js | ECharts | uPlot |
| --- | --- | --- | --- | --- | --- | --- | --- |
| line 1k | 18.5 | 17.4 | **17.2** | 82.7 | 17.7 | 17.7 | 17.8 |
| line 10k | 18 | 17.7 | **17.3** | 91.4 | 17.7 | 20.7 | 17.7 |
| line 100k | 18.3 | 17.5 | 17.6 | 96.4 | **11.5** | 54.5 | 17.9 |
| line 1M | 36.3 | 30.5 | 31 | 116 | **17.8** | 371 | 25.5 |
| area 1k | 18.2 | **17.3** | **17.3** | 130 | 17.8 | 17.6 | 17.7 |
| area 10k | 17.9 | **17.5** | 17.6 | 172 | 17.9 | 21.8 | 18.2 |
| area 100k | 21 | 17.4 | 17.8 | 173 | **13.5** | 57.5 | 17.6 |
| area 1M | 37.6 | 30.1 | 31.4 | 217 | **19.8** | 389 | 25.4 |
| bar 1k | 18.3 | 18 | 17.9 | 115 | **17.5** | 298 | 17.9 |
| bar 10k | **48.7** | 57.1 | 59.8 | 323 | 59 | 101 | 80.1 |
| bar 100k | **365** | not run | 479 | 2685 | 430 | 1398 | 1299 |
| bar 1M | **3116** | not run | 4740 | 14629 | 3751 | 22574 | 22795 |
| scatter 1k | 18 | 17.9 | 18 | 73.9 | **17.7** | 26.9 | **17.7** |
| scatter 10k | 58.6 | **22.2** | 22.3 | 254 | 60.9 | 48.9 | 22.9 |
| scatter 100k | 434 | not run | 429 | 1995 | 490 | 346 | **219** |
| scatter 1M | 4058 | not run | 4029 | 19973 | 4667 | 5076 | **3939** |
| line 1k × 24 charts | 55.1 | 40.7 | **31.5** | 1387 | 76.5 | 108 | 40.9 |
| line 10k × 24 charts | 66.5 | **40.1** | 40.8 | 1405 | 66.7 | 181 | 43.2 |
| area 1k × 24 charts | 64.9 | **36.8** | 37.5 | 1502 | 83.7 | 108 | 47.5 |
| area 10k × 24 charts | 73.1 | **44.9** | 46.7 | 1459 | 80.8 | 194 | 47.9 |
| bar 1k × 24 charts | 130 | 127 | 121 | 1500 | 172 | 137 | **59.4** |
| bar 10k × 24 charts | 720 | 776 | 740 | 4064 | 1002 | 830 | **521** |
| scatter 1k × 24 charts | 149 | **42.2** | 43.1 | 1319 | 165 | 290 | 60.8 |
| scatter 10k × 24 charts | 969 | 215 | **208** | 5465 | 1214 | 681 | 317 |
| line 100k × 24 charts | 108 | 85.4 | 87.3 | 1384 | 81.9 | 945 | **72.3** |

### Data update, ms

| scenario | Jafari (canvas) | Jafari (svg) | Jafari (auto) | Jafari (webgl) | Chart.js | ECharts | uPlot |
| --- | --- | --- | --- | --- | --- | --- | --- |
| line 1k | 17.3 | 17.4 | 17.3 | 47.4 | 17 | **16.8** | 17.1 |
| line 10k | 17.4 | 17.6 | 17.3 | 46.3 | 17.1 | **17** | **17** |
| line 100k | 17.5 | 17.1 | 17.3 | 47.1 | **14.2** | 67.4 | 17.5 |
| line 1M | 39.4 | 25.8 | 26 | 52.9 | **17.6** | 508 | 20.7 |
| area 1k | 17.2 | 17.1 | 17 | 85.1 | 17 | **16.8** | 17.1 |
| area 10k | 17.2 | 17.3 | 17.2 | 152 | 17.1 | **16.9** | 17.2 |
| area 100k | 17.4 | **17.1** | 17.2 | 145 | 17.4 | 74.8 | 17.2 |
| area 1M | 30.1 | 37.7 | 26.6 | 164 | **19.1** | 496 | 22.8 |
| bar 1k | **17** | **17** | 17.4 | 55.7 | **17** | 306 | **17** |
| bar 10k | **43.4** | 53.3 | 50.6 | 287 | 54.2 | 95.1 | 97.8 |
| bar 100k | **370** | not run | 580 | 1969 | 390 | 1275 | 1213 |
| bar 1M | **3500** | not run | 5925 | 24718 | 3691 | 38322 | 37794 |
| scatter 1k | 16.9 | **15** | 17.4 | 50.2 | 16.8 | 16.9 | 17 |
| scatter 10k | 48.5 | 20.2 | **19.8** | 228 | 53.5 | 35.8 | 21.4 |
| scatter 100k | 427 | not run | 426 | 2006 | 470 | 335 | **223** |
| scatter 1M | **4026** | not run | 4035 | 20055 | 4513 | 5724 | 4564 |
| line 1k × 24 charts | 26.9 | 18.5 | 20 | 127 | 40.5 | 51.3 | **17.6** |
| line 10k × 24 charts | 43 | 28.8 | 27.9 | 143 | 34.8 | 131 | **24.1** |
| area 1k × 24 charts | 27.7 | **19.5** | 20.3 | 256 | 47.2 | 53.9 | 24.9 |
| area 10k × 24 charts | 43 | 33.5 | 31 | 258 | 42.9 | 156 | **28.7** |
| bar 1k × 24 charts | 93.7 | 84.5 | 85.6 | 276 | 113 | 90 | **44.3** |
| bar 10k × 24 charts | **640** | 874 | 744 | 2093 | 873 | 807 | 696 |
| scatter 1k × 24 charts | 118 | 31.3 | **26.6** | 367 | 137 | 182 | 31.4 |
| scatter 10k × 24 charts | 930 | **181** | 192 | 3376 | 1105 | 621 | 297 |
| line 100k × 24 charts | 77.3 | 61.2 | 65.1 | 166 | 59.7 | 1115 | **43.7** |

### Pan/zoom FPS (3 s)

| scenario | Jafari (canvas) | Jafari (svg) | Jafari (auto) | Jafari (webgl) | Chart.js | ECharts | uPlot |
| --- | --- | --- | --- | --- | --- | --- | --- |
| line 1k | **60** | **60** | **60** | 59.7 | **60** | **60** | **60** |
| line 10k | **60** | **60** | **60** | 53.4 | **60** | **60** | **60** |
| line 100k | **60** | **60** | **60** | 34.5 | **60** | **60** | **60** |
| line 1M | **60** | **60** | **60** | 34 | **60** | 59 | **60** |
| area 1k | **60** | **60** | **60** | 53.4 | **60** | **60** | **60** |
| area 10k | **60** | **60** | **60** | 21.2 | **60** | **60** | **60** |
| area 100k | **60** | **60** | **60** | 7.5 | **60** | **60** | **60** |
| area 1M | **60** | **60** | **60** | 7.9 | **60** | 59 | **60** |
| bar 1k | 59 | 58.3 | 58.3 | 56 | **60** | 49.1 | 54.7 |
| bar 10k | 53.4 | 55.4 | **56** | 28.2 | 33 | 15.6 | 18.4 |
| bar 100k | **18.2** | not run | 13.2 | 3.3 | 3.5 | 3.3 | 16.6 |
| bar 1M | **0.6** | not run | 0 | 0.1 | 0.3 | 0.1 | 0 |
| scatter 1k | **60** | **60** | **60** | 59.3 | **60** | **60** | **60** |
| scatter 10k | 56.4 | 53.7 | 53.7 | 47.7 | 56.7 | 59 | **60** |
| scatter 100k | 28 | not run | 18.9 | 3.6 | 15.5 | 44.8 | **49.4** |
| scatter 1M | 0.2 | not run | 0.3 | 0.1 | 0.2 | **0.4** | 0.2 |
| line 1k × 24 charts | 58 | **60** | **60** | 23.7 | 53.4 | 49.7 | **60** |
| line 10k × 24 charts | 45.8 | 59.7 | **60** | 8.2 | 25.5 | 37.7 | 58.3 |
| area 1k × 24 charts | 57.4 | **59.7** | **59.7** | 16.9 | 45.4 | 42.5 | 58.7 |
| area 10k × 24 charts | 40.4 | **58.7** | 58.3 | 4.5 | 17.2 | 30.3 | 55.3 |
| bar 1k × 24 charts | 38.8 | 45.1 | 45.1 | 17.8 | 11.1 | 32 | **53** |
| bar 10k × 24 charts | 7.9 | 6.9 | 7.1 | 2.2 | 1.4 | 16.2 | **39.1** |
| scatter 1k × 24 charts | 29.5 | 36.6 | 36.3 | 15.5 | 35.9 | 31.3 | **58.7** |
| scatter 10k × 24 charts | 9.9 | 9.3 | 7.2 | 0.3 | 4.9 | 6.6 | **45.4** |
| line 100k × 24 charts | 42.8 | **60** | 59 | 8.2 | 36.1 | 23.6 | 50.4 |

### Live-append FPS (3 s)

| scenario | Jafari (canvas) | Jafari (svg) | Jafari (auto) | Jafari (webgl) | Chart.js | ECharts | uPlot |
| --- | --- | --- | --- | --- | --- | --- | --- |
| line 1k | **60** | **60** | **60** | 49.7 | **60** | **60** | **60** |
| line 10k | **60** | **60** | **60** | 34.1 | **60** | **60** | **60** |
| line 100k | **60** | **60** | **60** | 31.6 | **60** | 23.9 | **60** |
| line 1M | 41.1 | 46.4 | 45.4 | 20.3 | **60** | 2.3 | **60** |
| area 1k | **60** | **60** | **60** | 14.3 | **60** | **60** | **60** |
| area 10k | **60** | **60** | **60** | 7.6 | **60** | **60** | **60** |
| area 100k | 59.7 | **60** | **60** | 6.5 | **60** | 22.7 | **60** |
| area 1M | 39.4 | 45.1 | 45.1 | 6.6 | **60** | 2.4 | **60** |
| bar 1k | **60** | **60** | **60** | 24.6 | **60** | 3.5 | **60** |
| bar 10k | **30** | 24.9 | 24.9 | 4.2 | 27.5 | 11.7 | 13.6 |
| bar 100k | **3.2** | not run | 1.5 | 0.5 | 2.9 | 0.6 | 0.7 |
| bar 1M | **0.3** | not run | 0.2 | 0.1 | 0.2 | 0 | 0 |
| scatter 1k | **60** | **60** | **60** | 40 | **60** | **60** | **60** |
| scatter 10k | 21.4 | 14.2 | 14.2 | 4.7 | 21.1 | 32 | **58** |
| scatter 100k | 2.4 | not run | 2.4 | 0.5 | 2.2 | 3.1 | **4.7** |
| scatter 1M | 0.2 | not run | 0.2 | 0.1 | 0.2 | 0.2 | **0.3** |
| line 1k × 24 charts | 44.1 | **60** | **60** | 8 | 32.8 | 27.4 | 59 |
| line 10k × 24 charts | 38.5 | **55.4** | **55.4** | 8.1 | 40.2 | 7.6 | 51.4 |
| area 1k × 24 charts | 37.3 | 57.4 | **58** | 4.8 | 25.4 | 22.9 | 50.7 |
| area 10k × 24 charts | 29.2 | 49.4 | **49.7** | 4.5 | 33.8 | 7.3 | 45.4 |
| bar 1k × 24 charts | 12.9 | 13.3 | 13.7 | 3.7 | 10.1 | 14.6 | **23.9** |
| bar 10k × 24 charts | 1.6 | 1.4 | 1.3 | 0.5 | 1.2 | 1.3 | **2** |
| scatter 1k × 24 charts | 9 | 13.2 | 13 | 2.8 | 8.4 | 6.1 | **33.1** |
| scatter 10k × 24 charts | 1.1 | 1.8 | 1.7 | 0.3 | 0.9 | 1.8 | **3.4** |
| line 100k × 24 charts | 15 | 18.8 | 18.8 | 6.1 | **25.6** | 1 | 23.3 |

### Main thread busy during pan/zoom, %

| scenario | Jafari (canvas) | Jafari (svg) | Jafari (auto) | Jafari (webgl) | Chart.js | ECharts | uPlot |
| --- | --- | --- | --- | --- | --- | --- | --- |
| line 1k | 22.6 | **12.5** | 16.7 | 71.3 | 23.3 | 25.6 | 18.6 |
| line 10k | 26.3 | 15.6 | **15.4** | 90.2 | 29.6 | 27.6 | 24.6 |
| line 100k | 32.2 | **14.9** | 15.3 | 99.7 | 30 | 32.3 | 30.1 |
| line 1M | 34.1 | 16.4 | **16** | 99.4 | 34.6 | 61.9 | 39.8 |
| area 1k | 25.9 | 16.5 | **16.2** | 94.5 | 24.1 | 27.8 | 19.6 |
| area 10k | 29 | **15.8** | 18 | 99.4 | 34.4 | 25.4 | 27.3 |
| area 100k | 44.4 | 18.6 | **18.5** | 99.6 | 36 | 37.5 | 33.4 |
| area 1M | 39.5 | **17.9** | **17.9** | 99.6 | 41.3 | 68.7 | 43.1 |
| bar 1k | 40.1 | 27.4 | **26.7** | 86.1 | 33.8 | 46.4 | 27.4 |
| bar 10k | 93.6 | 52.8 | **51.2** | 98.8 | 99.8 | 97.6 | 95 |
| bar 100k | **99.2** | not run | 99.8 | 99.5 | 100 | 99.8 | 99.9 |
| bar 1M | **99.8** | not run | 100 | 100 | 100 | 100 | 100 |
| scatter 1k | 25.6 | 22 | 21.5 | 57.2 | 24.3 | 26.3 | **15.3** |
| scatter 10k | 48.1 | 30.4 | 30.3 | 93 | 56.9 | 48.9 | **28.7** |
| scatter 100k | 99.8 | not run | 91.7 | 100 | 99.5 | 97.8 | **71.3** |
| scatter 1M | **99.9** | not run | **99.9** | 100 | **99.9** | 100 | **99.9** |
| line 1k × 24 charts | 69.6 | 51.6 | 47.6 | 99.5 | 97.3 | 99.3 | **41.8** |
| line 10k × 24 charts | 99.5 | **63.9** | 64.7 | 99.6 | 99.4 | 99.3 | 88 |
| area 1k × 24 charts | 72.1 | 50.6 | 51.6 | 99.6 | 99.6 | 99.4 | **48.6** |
| area 10k × 24 charts | 99.7 | **76.5** | 80.1 | 99.8 | 99.7 | 99.6 | 99.1 |
| bar 1k × 24 charts | 99.8 | 97.8 | 98.4 | 99.2 | 99.9 | 99.6 | **53.2** |
| bar 10k × 24 charts | **99.7** | 99.8 | 99.9 | **99.7** | 100 | 99.9 | **99.7** |
| scatter 1k × 24 charts | 99.9 | 92.4 | 93.4 | 99.8 | 99.7 | 99.5 | **41.3** |
| scatter 10k × 24 charts | 99.9 | **95.6** | 98.4 | 99.9 | 99.9 | 99.7 | 99.8 |
| line 100k × 24 charts | 99.6 | 70.8 | **67.2** | 99.8 | 99.6 | 99.6 | 99.6 |

### Memory of the charts after GC (JS + DOM + ArrayBuffers), MB

| scenario | Jafari (canvas) | Jafari (svg) | Jafari (auto) | Jafari (webgl) | Chart.js | ECharts | uPlot |
| --- | --- | --- | --- | --- | --- | --- | --- |
| line 1k | 0.4 | 0.4 | **0.1** | 0.6 | 0.3 | 0.4 | **0.1** |
| line 10k | 0.6 | 0.4 | 0.6 | 0.8 | 0.3 | 2.4 | **0.1** |
| line 100k | 1.8 | 2.1 | 2.1 | 2.1 | 0.2 | 21.1 | **0.1** |
| line 1M | 15.7 | 15.7 | 15.6 | 15.9 | 0.3 | 209 | **0.1** |
| area 1k | 0.4 | 0.4 | 0.4 | 0.3 | 0.3 | 0.4 | **0.1** |
| area 10k | 0.6 | 0.6 | 0.7 | 1 | 0.3 | 2.3 | **0.1** |
| area 100k | 2 | 2.1 | 2.1 | 2 | 0.2 | 21.1 | **0.1** |
| area 1M | 15.7 | 15.8 | 15.6 | 16 | 0.3 | 209 | **0.1** |
| bar 1k | 0.3 | 0.4 | 0.7 | 1.4 | 0.4 | 0.3 | **0.1** |
| bar 10k | 3 | 4.1 | 4.1 | 9.2 | 1.9 | 2.8 | **0.1** |
| bar 100k | 28.6 | not run | 39.7 | 93.6 | 17.6 | 23.7 | **0.1** |
| bar 1M | 315 | not run | 428 | 837 | 164 | 236 | **0.1** |
| scatter 1k | 0.4 | 0.3 | 0.4 | 0.7 | 0.4 | 2.1 | **0.1** |
| scatter 10k | 1.1 | 1.5 | 1.5 | 1.8 | 1.6 | 2.9 | **0.1** |
| scatter 100k | 7.6 | not run | 7.3 | 11.4 | 14 | 25.8 | **0.1** |
| scatter 1M | 72.8 | not run | 72.8 | 105 | 138 | 255 | **0** |
| line 1k × 24 charts | 4.4 | 4.5 | 4.8 | 5.3 | 5.1 | 9.6 | **2.1** |
| line 10k × 24 charts | 8.2 | 8 | 8 | 8.8 | 4.2 | 54.6 | **2.1** |
| area 1k × 24 charts | 5 | 5.1 | 5.1 | 5.9 | 5.4 | 10 | **2.1** |
| area 10k × 24 charts | 8 | 8.6 | 8.6 | 9.1 | 4.1 | 54.6 | **2.1** |
| bar 1k × 24 charts | 9.2 | 12.6 | 11.8 | 18.4 | 7.5 | 10.2 | **2.1** |
| bar 10k × 24 charts | 60.5 | 86.5 | 86.5 | 158 | 43.7 | 60.6 | **2.1** |
| scatter 1k × 24 charts | 5.6 | 6.5 | 6.5 | 6.4 | 6.7 | 43.6 | **2** |
| scatter 10k × 24 charts | 21.2 | 34.3 | 34.3 | 29.8 | 36.3 | 64.7 | **2.1** |
| line 100k × 24 charts | 40.9 | 40.8 | 41.4 | 41.5 | 3.8 | 502 | **2.4** |

### Frame times, CPU and long tasks (normal)

Main-thread time during the 3 s phases from CDP `Performance.getMetrics`: script, layout + style recalculation, and other task time (paint, raster, GC, compositing). Blocking ms = sum of (long task − 50 ms).

| scenario | library | pan p95 frame ms | pan main-thread busy % | pan script ms | pan layout+style ms | pan other ms | pan blocking ms | stream p95 frame ms | stream busy % | stream blocking ms | mount longest task ms | unmount ms | errors |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| line 1k | Jafari (canvas) | 16.8 | 22.6 | 250 | 63.3 | 375 | 0 | 16.8 | 28.6 | 0 | 0 | 10.3 |  |
| line 1k | Jafari (svg) | 16.7 | 12.5 | 195 | 54.2 | 131 | 0 | 16.8 | 13.2 | 0 | 0 | 7.2 |  |
| line 1k | Jafari (auto) | 16.8 | 16.7 | 269 | 74.1 | 165 | 0 | 16.7 | 13.6 | 0 | 0 | 13.8 |  |
| line 1k | Jafari (webgl) | 16.7 | 71.3 | 178 | 42.6 | 1945 | 0 | 33.4 | 98.9 | 0 | 62 | 13.8 |  |
| line 1k | Chart.js | 16.7 | 23.3 | 397 | 0 | 314 | 0 | 16.7 | 28.4 | 0 | 0 | 9.2 |  |
| line 1k | ECharts | 16.7 | 25.6 | 513 | 0 | 268 | 0 | 16.7 | 30.5 | 0 | 0 | 6.6 |  |
| line 1k | uPlot | 16.7 | 18.6 | 113 | 0 | 452 | 0 | 16.7 | 25.4 | 0 | 0 | 6.7 |  |
| line 10k | Jafari (canvas) | 16.7 | 26.3 | 226 | 52.6 | 523 | 0 | 16.8 | 32.5 | 0 | 0 | 13.1 |  |
| line 10k | Jafari (svg) | 16.7 | 15.6 | 269 | 60.5 | 144 | 0 | 16.7 | 17.1 | 0 | 0 | 10.8 |  |
| line 10k | Jafari (auto) | 16.7 | 15.4 | 258 | 59.5 | 151 | 0 | 16.7 | 16.9 | 0 | 0 | 11.4 |  |
| line 10k | Jafari (webgl) | 33.3 | 90.2 | 171 | 38.4 | 2558 | 0 | 33.4 | 99.2 | 0 | 72 | 13.6 |  |
| line 10k | Chart.js | 16.7 | 29.6 | 437 | 0 | 465 | 0 | 16.7 | 26.6 | 0 | 0 | 8 |  |
| line 10k | ECharts | 16.7 | 27.6 | 473 | 0 | 371 | 0 | 16.7 | 49.5 | 0 | 0 | 13.5 |  |
| line 10k | uPlot | 16.8 | 24.6 | 109 | 0 | 642 | 0 | 16.7 | 30 | 0 | 0 | 8.1 |  |
| line 100k | Jafari (canvas) | 16.8 | 32.2 | 224 | 43.5 | 713 | 0 | 16.7 | 45.1 | 0 | 0 | 13.3 |  |
| line 100k | Jafari (svg) | 16.7 | 14.9 | 284 | 55.6 | 115 | 0 | 16.7 | 27.7 | 0 | 0 | 13.5 |  |
| line 100k | Jafari (auto) | 16.7 | 15.3 | 289 | 54.6 | 123 | 0 | 16.8 | 28.4 | 0 | 0 | 12.7 |  |
| line 100k | Jafari (webgl) | 33.4 | 99.7 | 163 | 26.4 | 2865 | 0 | 33.4 | 99.5 | 0 | 73 | 13.9 |  |
| line 100k | Chart.js | 16.7 | 30 | 324 | 0 | 592 | 0 | 16.8 | 33.3 | 0 | 0 | 12 |  |
| line 100k | ECharts | 16.8 | 32.3 | 591 | 0 | 395 | 0 | 50.1 | 99.6 | 29 | 50 | 9.2 |  |
| line 100k | uPlot | 16.8 | 30.1 | 139 | 0 | 778 | 0 | 16.7 | 39.7 | 0 | 0 | 11.7 |  |
| line 1M | Jafari (canvas) | 16.7 | 34.1 | 297 | 42.9 | 696 | 0 | 33.4 | 98.9 | 0 | 0 | 13.4 |  |
| line 1M | Jafari (svg) | 16.7 | 16.4 | 338 | 52.7 | 107 | 0 | 33.4 | 99 | 0 | 0 | 13.5 |  |
| line 1M | Jafari (auto) | 16.8 | 16 | 329 | 53 | 105 | 0 | 33.4 | 98.8 | 0 | 0 | 13.6 |  |
| line 1M | Jafari (webgl) | 33.4 | 99.4 | 203 | 25.7 | 2840 | 0 | 50.1 | 99.4 | 39 | 74 | 13.4 |  |
| line 1M | Chart.js | 16.7 | 34.6 | 503 | 0 | 552 | 0 | 16.7 | 65.6 | 0 | 0 | 13.9 |  |
| line 1M | ECharts | 16.8 | 61.9 | 1507 | 0 | 378 | 0 | 600 | 99.3 | 2700 | 367 | 13.5 |  |
| line 1M | uPlot | 16.8 | 39.8 | 410 | 0 | 804 | 0 | 16.7 | 84.7 | 0 | 0 | 13.8 |  |
| area 1k | Jafari (canvas) | 16.7 | 25.9 | 256 | 50.6 | 484 | 0 | 16.8 | 28.2 | 0 | 0 | 10 |  |
| area 1k | Jafari (svg) | 16.7 | 16.5 | 275 | 63.6 | 163 | 0 | 16.7 | 14.9 | 0 | 0 | 9.6 |  |
| area 1k | Jafari (auto) | 16.7 | 16.2 | 259 | 65.7 | 169 | 0 | 16.8 | 13.7 | 0 | 0 | 10.7 |  |
| area 1k | Jafari (webgl) | 33.3 | 94.5 | 164 | 32.7 | 2735 | 42 | 83.4 | 99.3 | 881 | 109 | 13.6 |  |
| area 1k | Chart.js | 16.7 | 24.1 | 397 | 0 | 339 | 0 | 16.7 | 30 | 0 | 0 | 11.6 |  |
| area 1k | ECharts | 16.7 | 27.8 | 534 | 0 | 315 | 0 | 16.7 | 33.4 | 0 | 0 | 11.1 |  |
| area 1k | uPlot | 16.8 | 19.6 | 107 | 0 | 492 | 0 | 16.7 | 28.6 | 0 | 0 | 9.8 |  |
| area 10k | Jafari (canvas) | 16.7 | 29 | 214 | 41.2 | 627 | 0 | 16.7 | 41.2 | 0 | 0 | 14.1 |  |
| area 10k | Jafari (svg) | 16.7 | 15.8 | 282 | 58.4 | 141 | 0 | 16.7 | 18.9 | 0 | 0 | 12.9 |  |
| area 10k | Jafari (auto) | 16.7 | 18 | 326 | 60.9 | 161 | 0 | 16.7 | 19 | 0 | 0 | 11.7 |  |
| area 10k | Jafari (webgl) | 117 | 99.4 | 83.5 | 15.7 | 3040 | 512 | 150 | 99.5 | 1870 | 148 | 13.4 |  |
| area 10k | Chart.js | 16.7 | 34.4 | 488 | 0 | 561 | 0 | 16.7 | 31.2 | 0 | 0 | 13.6 |  |
| area 10k | ECharts | 16.7 | 25.4 | 384 | 0 | 391 | 0 | 16.7 | 45.9 | 0 | 0 | 11.5 |  |
| area 10k | uPlot | 16.7 | 27.3 | 103 | 0 | 724 | 0 | 16.8 | 31.6 | 0 | 0 | 10.8 |  |
| area 100k | Jafari (canvas) | 16.7 | 44.4 | 276 | 44.2 | 1032 | 0 | 16.8 | 69.7 | 0 | 0 | 13.6 |  |
| area 100k | Jafari (svg) | 16.7 | 18.6 | 364 | 58.9 | 143 | 0 | 16.8 | 32.7 | 0 | 0 | 12.9 |  |
| area 100k | Jafari (auto) | 16.7 | 18.5 | 356 | 58.5 | 148 | 0 | 16.8 | 32.1 | 0 | 0 | 13.3 |  |
| area 100k | Jafari (webgl) | 150 | 99.6 | 60.4 | 7.3 | 3140 | 1991 | 183 | 99.3 | 2069 | 146 | 13.7 |  |
| area 100k | Chart.js | 16.7 | 36 | 356 | 0 | 742 | 0 | 16.7 | 40.1 | 0 | 0 | 12.2 |  |
| area 100k | ECharts | 16.8 | 37.5 | 609 | 0 | 537 | 0 | 50.1 | 99.5 | 63 | 52 | 13.6 |  |
| area 100k | uPlot | 16.8 | 33.4 | 140 | 0 | 879 | 0 | 16.7 | 41.9 | 0 | 0 | 11.8 |  |
| area 1M | Jafari (canvas) | 16.7 | 39.5 | 265 | 34.4 | 903 | 0 | 33.4 | 99.3 | 0 | 0 | 13.7 |  |
| area 1M | Jafari (svg) | 16.7 | 17.9 | 387 | 52.5 | 105 | 0 | 33.4 | 98.8 | 14 | 0 | 14.1 |  |
| area 1M | Jafari (auto) | 16.7 | 17.9 | 388 | 53 | 102 | 0 | 33.4 | 98.6 | 18 | 0 | 13 |  |
| area 1M | Jafari (webgl) | 167 | 99.6 | 70.2 | 7.6 | 3120 | 1929 | 217 | 99.7 | 2012 | 175 | 13.1 |  |
| area 1M | Chart.js | 16.7 | 41.3 | 514 | 0 | 744 | 0 | 16.8 | 76 | 0 | 0 | 13.3 |  |
| area 1M | ECharts | 16.8 | 68.7 | 1562 | 0 | 530 | 0 | 550 | 99.4 | 2914 | 384 | 13.7 |  |
| area 1M | uPlot | 16.7 | 43.1 | 422 | 0 | 890 | 0 | 16.7 | 89.2 | 0 | 0 | 13.6 |  |
| bar 1k | Jafari (canvas) | 16.8 | 40.1 | 442 | 93.1 | 688 | 0 | 16.7 | 42.4 | 0 | 0 | 13.8 |  |
| bar 1k | Jafari (svg) | 16.8 | 27.4 | 443 | 96.1 | 296 | 0 | 16.7 | 33 | 0 | 0 | 10.3 |  |
| bar 1k | Jafari (auto) | 16.8 | 26.7 | 449 | 98.1 | 267 | 0 | 16.8 | 33 | 0 | 0 | 10.4 |  |
| bar 1k | Jafari (webgl) | 33.3 | 86.1 | 250 | 58.2 | 2335 | 2 | 50.1 | 99.4 | 25 | 87 | 10.8 |  |
| bar 1k | Chart.js | 16.7 | 33.8 | 762 | 0 | 269 | 0 | 16.8 | 36.7 | 0 | 0 | 12.3 |  |
| bar 1k | ECharts | 16.8 | 46.4 | 523 | 0 | 1032 | 747 | 283 | 99.5 | 2546 | 0 | 13 |  |
| bar 1k | uPlot | 16.8 | 27.4 | 104 | 0 | 730 | 213 | 16.7 | 33.9 | 0 | 0 | 7.4 |  |
| bar 10k | Jafari (canvas) | 33.3 | 93.6 | 815 | 50.2 | 2002 | 0 | 49.9 | 99.3 | 0 | 0 | 13.3 |  |
| bar 10k | Jafari (svg) | 33.3 | 52.8 | 1164 | 149 | 301 | 0 | 50.1 | 95.6 | 8 | 51 | 10.1 |  |
| bar 10k | Jafari (auto) | 33.3 | 51.2 | 1132 | 147 | 289 | 0 | 50.1 | 95.4 | 4 | 53 | 0.8 |  |
| bar 10k | Jafari (webgl) | 50 | 98.8 | 429 | 32.2 | 2790 | 587 | 267 | 99.7 | 2412 | 273 | 13.7 |  |
| bar 10k | Chart.js | 50 | 99.8 | 2727 | 0 | 347 | 1 | 50 | 99.6 | 0 | 0 | 13.4 |  |
| bar 10k | ECharts | 100 | 97.6 | 127 | 0 | 3056 | 1473 | 100 | 99.8 | 1276 | 0 | 11.3 |  |
| bar 10k | uPlot | 117 | 95 | 28.8 | 0 | 2972 | 1247 | 83.4 | 99.4 | 969 | 0 | 13.4 |  |
| bar 100k | Jafari (canvas) | 117 | 99.2 | 2205 | 21.5 | 1130 | 777 | 333 | 99.2 | 2641 | 232 | 13.8 |  |
| bar 100k | Jafari (auto) | 317 | 99.8 | 2130 | 183 | 1199 | 1548 | 933 | 99.7 | 3969 | 433 | 14 |  |
| bar 100k | Jafari (webgl) | 1683 | 99.5 | 467 | 3.9 | 4614 | 4575 | 2133 | 99.7 | 4048 | 2333 | 13.6 |  |
| bar 100k | Chart.js | 350 | 100 | 3119 | 0 | 379 | 2870 | 350 | 100 | 2662 | 417 | 2 |  |
| bar 100k | ECharts | 1567 | 99.8 | 104 | 0 | 4261 | 3844 | 1617 | 99.7 | 3023 | 1313 | 6.8 |  |
| bar 100k | uPlot | 50 | 99.9 | 72.8 | 0 | 4483 | 2715 | 1650 | 99.8 | 2980 | 0 | 13.3 |  |
| bar 1M | Jafari (canvas) | 3333 | 99.8 | 2113 | 0.6 | 4692 | 6685 | 3000 | 99.5 | 2960 | 2297 | 13.8 |  |
| bar 1M | Jafari (auto) | 20149 | 100 | 20.5 | 0 | 20173 | 20111 | 6666 | 100 | 32230 | 4310 | 1 |  |
| bar 1M | Jafari (webgl) | 23549 | 100 | 2801 | 0.5 | 45774 | 48403 | 15583 | 100 | 15531 | 11782 | 6.4 |  |
| bar 1M | Chart.js | 3750 | 100 | 3757 | 0 | 3991 | 7644 | 4367 | 99.6 | 4331 | 3748 | 0.8 |  |
| bar 1M | ECharts | 39048 | 100 | 737 | 0 | 103025 | 103554 | 20333 | 100 | 20284 | 21876 | 11.2 |  |
| bar 1M | uPlot | 37715 | 100 | 262 | 0 | 77324 | 77483 | 22299 | 100 | 22258 | 125 | 1.9 |  |
| scatter 1k | Jafari (canvas) | 16.7 | 25.6 | 257 | 142 | 380 | 0 | 16.7 | 38.8 | 0 | 0 | 13 |  |
| scatter 1k | Jafari (svg) | 16.7 | 22 | 292 | 187 | 191 | 0 | 16.8 | 14.1 | 0 | 0 | 12.3 |  |
| scatter 1k | Jafari (auto) | 16.8 | 21.5 | 285 | 183 | 186 | 0 | 16.8 | 13.8 | 0 | 0 | 12.9 |  |
| scatter 1k | Jafari (webgl) | 16.7 | 57.2 | 228 | 141 | 1381 | 0 | 33.4 | 99.2 | 0 | 57 | 14 |  |
| scatter 1k | Chart.js | 16.7 | 24.3 | 416 | 0 | 323 | 0 | 16.8 | 39.1 | 0 | 0 | 10.3 |  |
| scatter 1k | ECharts | 16.7 | 26.3 | 623 | 0 | 181 | 0 | 16.7 | 47.2 | 0 | 0 | 13.7 |  |
| scatter 1k | uPlot | 16.8 | 15.3 | 132 | 0 | 332 | 0 | 16.7 | 24.8 | 0 | 0 | 9.4 |  |
| scatter 10k | Jafari (canvas) | 33.3 | 48.1 | 393 | 41.9 | 1048 | 2 | 50.1 | 99.6 | 2 | 0 | 13.8 |  |
| scatter 10k | Jafari (svg) | 33.3 | 30.4 | 327 | 124 | 473 | 55 | 83.4 | 94.4 | 735 | 0 | 13.8 |  |
| scatter 10k | Jafari (auto) | 33.3 | 30.3 | 335 | 126 | 462 | 42 | 83.4 | 94.5 | 729 | 0 | 13.8 |  |
| scatter 10k | Jafari (webgl) | 33.4 | 93 | 170 | 35.5 | 2798 | 436 | 233 | 99.7 | 2414 | 235 | 13.7 |  |
| scatter 10k | Chart.js | 16.8 | 56.9 | 724 | 0 | 1021 | 2 | 50.1 | 99.3 | 9 | 0 | 13.4 |  |
| scatter 10k | ECharts | 16.8 | 48.9 | 973 | 0 | 532 | 0 | 33.4 | 99.3 | 0 | 0 | 11.8 |  |
| scatter 10k | uPlot | 16.7 | 28.7 | 220 | 0 | 656 | 0 | 16.8 | 99.1 | 0 | 0 | 14 |  |
| scatter 100k | Jafari (canvas) | 50 | 99.8 | 674 | 21.5 | 2756 | 894 | 417 | 99.7 | 2919 | 95 | 12.2 |  |
| scatter 100k | Jafari (auto) | 183 | 91.7 | 532 | 181 | 2440 | 1144 | 433 | 99.4 | 2927 | 94 | 13.6 |  |
| scatter 100k | Jafari (webgl) | 1950 | 100 | 68.9 | 3.5 | 5051 | 4501 | 1983 | 99.6 | 3840 | 1960 | 13.7 |  |
| scatter 100k | Chart.js | 100 | 99.5 | 1911 | 0 | 1582 | 1086 | 467 | 99.9 | 2839 | 461 | 13.7 |  |
| scatter 100k | ECharts | 33.4 | 97.8 | 940 | 0 | 2314 | 719 | 350 | 99.3 | 2745 | 218 | 13.6 |  |
| scatter 100k | uPlot | 33.4 | 71.3 | 424 | 0 | 1887 | 417 | 233 | 99.5 | 2408 | 0 | 13.8 |  |
| scatter 1M | Jafari (canvas) | 4033 | 99.9 | 2762 | 0.5 | 5272 | 7933 | 4050 | 99.7 | 4015 | 2780 | 12.9 |  |
| scatter 1M | Jafari (auto) | 4000 | 99.9 | 2740 | 0.5 | 5294 | 7932 | 4083 | 99.5 | 4039 | 2751 | 13.6 |  |
| scatter 1M | Jafari (webgl) | 19783 | 100 | 140 | 0.8 | 39460 | 39484 | 19683 | 99.9 | 19638 | 19826 | 7.8 |  |
| scatter 1M | Chart.js | 4567 | 99.9 | 4536 | 0 | 4569 | 9003 | 4533 | 99.8 | 4497 | 4634 | 14 |  |
| scatter 1M | ECharts | 4817 | 100 | 1801 | 0 | 12184 | 13790 | 6116 | 99.6 | 6070 | 3982 | 13.5 |  |
| scatter 1M | uPlot | 4900 | 99.9 | 654 | 0 | 8528 | 9081 | 3567 | 99.5 | 3513 | 3607 | 13.4 |  |
| line 1k × 24 charts | Jafari (canvas) | 16.8 | 69.6 | 776 | 183 | 1160 | 0 | 33.4 | 99.7 | 0 | 0 | 13 |  |
| line 1k × 24 charts | Jafari (svg) | 16.7 | 51.6 | 938 | 227 | 407 | 0 | 16.7 | 58.2 | 0 | 0 | 13.4 |  |
| line 1k × 24 charts | Jafari (auto) | 16.7 | 47.6 | 873 | 202 | 378 | 0 | 16.8 | 60.6 | 0 | 0 | 13.1 |  |
| line 1k × 24 charts | Jafari (webgl) | 83.3 | 99.5 | 451 | 103 | 2608 | 356 | 167 | 99.5 | 1842 | 822 | 13.7 |  |
| line 1k × 24 charts | Chart.js | 33.3 | 97.3 | 2039 | 0 | 940 | 0 | 33.4 | 99.7 | 0 | 0 | 13.7 |  |
| line 1k × 24 charts | ECharts | 33.4 | 99.3 | 2405 | 0 | 650 | 0 | 50 | 99.2 | 0 | 90 | 14.2 |  |
| line 1k × 24 charts | uPlot | 16.7 | 41.8 | 245 | 0 | 1024 | 0 | 16.7 | 95.3 | 0 | 0 | 13.3 |  |
| line 10k × 24 charts | Jafari (canvas) | 33.4 | 99.5 | 788 | 155 | 2124 | 0 | 33.4 | 99.7 | 0 | 0 | 13 |  |
| line 10k × 24 charts | Jafari (svg) | 16.7 | 63.9 | 1288 | 213 | 447 | 0 | 33.3 | 88.7 | 0 | 0 | 13.7 |  |
| line 10k × 24 charts | Jafari (auto) | 16.7 | 64.7 | 1293 | 212 | 462 | 0 | 33.3 | 87.7 | 0 | 0 | 13.7 |  |
| line 10k × 24 charts | Jafari (webgl) | 133 | 99.6 | 227 | 41.5 | 2923 | 1853 | 133 | 99.2 | 1809 | 838 | 13.6 |  |
| line 10k × 24 charts | Chart.js | 50.1 | 99.4 | 1833 | 0 | 1216 | 12 | 33.4 | 99.5 | 0 | 0 | 13.8 |  |
| line 10k × 24 charts | ECharts | 33.4 | 99.3 | 2238 | 0 | 814 | 0 | 150 | 99.6 | 1866 | 166 | 13.7 |  |
| line 10k × 24 charts | uPlot | 16.8 | 88 | 372 | 0 | 2314 | 0 | 33.4 | 99.3 | 0 | 0 | 13.9 |  |
| area 1k × 24 charts | Jafari (canvas) | 16.8 | 72.1 | 768 | 141 | 1294 | 0 | 33.4 | 99.8 | 0 | 0 | 12.4 |  |
| area 1k × 24 charts | Jafari (svg) | 16.7 | 50.6 | 1005 | 180 | 357 | 0 | 16.8 | 78.6 | 0 | 0 | 14.1 |  |
| area 1k × 24 charts | Jafari (auto) | 16.8 | 51.6 | 1024 | 182 | 368 | 0 | 16.8 | 76.7 | 0 | 0 | 13.4 |  |
| area 1k × 24 charts | Jafari (webgl) | 117 | 99.6 | 353 | 57.7 | 2841 | 760 | 233 | 99.7 | 2325 | 963 | 10.9 |  |
| area 1k × 24 charts | Chart.js | 33.4 | 99.6 | 2058 | 0 | 993 | 8 | 50.1 | 99.9 | 13 | 52 | 5.6 |  |
| area 1k × 24 charts | ECharts | 33.4 | 99.4 | 2332 | 0 | 730 | 0 | 50.1 | 99.2 | 11 | 91 | 13.2 |  |
| area 1k × 24 charts | uPlot | 16.8 | 48.6 | 229 | 0 | 1245 | 0 | 33.4 | 99.3 | 0 | 0 | 14 |  |
| area 10k × 24 charts | Jafari (canvas) | 33.4 | 99.7 | 737 | 121 | 2201 | 0 | 49.9 | 99.5 | 0 | 0 | 13.6 |  |
| area 10k × 24 charts | Jafari (svg) | 16.8 | 76.5 | 1672 | 202 | 457 | 0 | 33.4 | 95.5 | 0 | 0 | 14 |  |
| area 10k × 24 charts | Jafari (auto) | 16.8 | 80.1 | 1760 | 205 | 468 | 0 | 33.4 | 95.3 | 0 | 0 | 12.7 |  |
| area 10k × 24 charts | Jafari (webgl) | 233 | 99.8 | 147 | 20.7 | 3194 | 2580 | 250 | 99.3 | 2363 | 913 | 12.8 |  |
| area 10k × 24 charts | Chart.js | 83.4 | 99.7 | 1866 | 0 | 1204 | 724 | 33.4 | 99.5 | 0 | 57 | 13.9 |  |
| area 10k × 24 charts | ECharts | 50 | 99.6 | 2136 | 0 | 953 | 0 | 150 | 99.8 | 1976 | 176 | 13.6 |  |
| area 10k × 24 charts | uPlot | 33.3 | 99.1 | 377 | 0 | 2640 | 0 | 33.4 | 99.8 | 0 | 0 | 4.3 |  |
| bar 1k × 24 charts | Jafari (canvas) | 66.7 | 99.8 | 1733 | 191 | 1174 | 166 | 83.4 | 99.5 | 1047 | 93 | 13.3 |  |
| bar 1k × 24 charts | Jafari (svg) | 50 | 97.8 | 2344 | 272 | 404 | 91 | 100 | 99.7 | 1013 | 119 | 6.7 |  |
| bar 1k × 24 charts | Jafari (auto) | 50 | 98.4 | 2364 | 268 | 417 | 112 | 83.4 | 99.7 | 934 | 113 | 13.5 |  |
| bar 1k × 24 charts | Jafari (webgl) | 100 | 99.2 | 819 | 91.1 | 2385 | 751 | 283 | 99.5 | 2675 | 854 | 13.7 |  |
| bar 1k × 24 charts | Chart.js | 117 | 99.9 | 2820 | 0 | 354 | 1360 | 117 | 99.9 | 1502 | 143 | 7.8 |  |
| bar 1k × 24 charts | ECharts | 66.6 | 99.6 | 2589 | 0 | 524 | 122 | 83.3 | 99.5 | 803 | 95 | 2.7 |  |
| bar 1k × 24 charts | uPlot | 33.4 | 53.2 | 207 | 0 | 1423 | 69 | 50.1 | 99.8 | 29 | 0 | 11.2 |  |
| bar 10k × 24 charts | Jafari (canvas) | 150 | 99.7 | 2435 | 39.9 | 1205 | 2450 | 633 | 99.4 | 2785 | 520 | 13.9 |  |
| bar 10k × 24 charts | Jafari (svg) | 500 | 99.8 | 2568 | 80.1 | 1006 | 2581 | 817 | 99.8 | 3369 | 754 | 14.1 |  |
| bar 10k × 24 charts | Jafari (auto) | 433 | 99.9 | 2681 | 98.3 | 988 | 2597 | 800 | 99.4 | 2830 | 718 | 12.7 |  |
| bar 10k × 24 charts | Jafari (webgl) | 2033 | 99.7 | 908 | 14.1 | 4248 | 4799 | 1883 | 99.8 | 3621 | 2207 | 13.9 |  |
| bar 10k × 24 charts | Chart.js | 850 | 100 | 3375 | 0 | 1095 | 4150 | 850 | 99.6 | 3164 | 844 | 1.7 |  |
| bar 10k × 24 charts | ECharts | 66.7 | 99.9 | 1133 | 0 | 2632 | 1852 | 767 | 99.7 | 2846 | 239 | 8.8 |  |
| bar 10k × 24 charts | uPlot | 33.4 | 99.7 | 355 | 0 | 3377 | 1301 | 500 | 99.4 | 3108 | 0 | 14.1 |  |
| scatter 1k × 24 charts | Jafari (canvas) | 50 | 99.9 | 886 | 785 | 1474 | 222 | 117 | 99.4 | 1679 | 0 | 14 |  |
| scatter 1k × 24 charts | Jafari (svg) | 50 | 92.4 | 985 | 1024 | 822 | 94 | 83.4 | 94.9 | 823 | 0 | 13.9 |  |
| scatter 1k × 24 charts | Jafari (auto) | 50 | 93.4 | 1003 | 1017 | 843 | 99 | 83.4 | 94.2 | 876 | 0 | 13.7 |  |
| scatter 1k × 24 charts | Jafari (webgl) | 100 | 99.8 | 514 | 529 | 2376 | 986 | 367 | 99.7 | 2758 | 785 | 14.2 |  |
| scatter 1k × 24 charts | Chart.js | 50 | 99.7 | 1876 | 0 | 1271 | 247 | 133 | 99.6 | 1772 | 58 | 13.4 |  |
| scatter 1k × 24 charts | ECharts | 66.6 | 99.5 | 2715 | 0 | 505 | 350 | 167 | 99.2 | 2154 | 250 | 13.5 |  |
| scatter 1k × 24 charts | uPlot | 16.8 | 41.3 | 388 | 0 | 870 | 0 | 33.4 | 99.9 | 0 | 0 | 0.6 |  |
| scatter 10k × 24 charts | Jafari (canvas) | 100 | 99.9 | 738 | 39.5 | 3176 | 2380 | 933 | 99.4 | 3481 | 237 | 13.5 |  |
| scatter 10k × 24 charts | Jafari (svg) | 650 | 95.6 | 584 | 117 | 2352 | 1844 | 667 | 99.9 | 3637 | 188 | 14.1 |  |
| scatter 10k × 24 charts | Jafari (auto) | 667 | 98.4 | 627 | 119 | 2438 | 2067 | 700 | 100 | 3853 | 181 | 13.7 |  |
| scatter 10k × 24 charts | Jafari (webgl) | 3400 | 99.9 | 99.7 | 2.8 | 6890 | 6889 | 3600 | 99.7 | 3556 | 3522 | 10.4 |  |
| scatter 10k × 24 charts | Chart.js | 1100 | 99.9 | 1386 | 0 | 2791 | 3365 | 1183 | 99.7 | 3267 | 221 | 13.5 |  |
| scatter 10k × 24 charts | ECharts | 483 | 99.7 | 2268 | 0 | 1303 | 2478 | 583 | 99.6 | 3106 | 356 | 13.7 |  |
| scatter 10k × 24 charts | uPlot | 33.5 | 99.8 | 783 | 0 | 2535 | 602 | 300 | 99.5 | 2661 | 83 | 14 |  |
| line 100k × 24 charts | Jafari (canvas) | 33.4 | 99.6 | 931 | 148 | 1982 | 0 | 66.7 | 99.9 | 738 | 84 | 7.4 |  |
| line 100k × 24 charts | Jafari (svg) | 16.8 | 70.8 | 1540 | 205 | 429 | 0 | 66.7 | 99.7 | 169 | 78 | 13.9 |  |
| line 100k × 24 charts | Jafari (auto) | 16.8 | 67.2 | 1477 | 211 | 360 | 0 | 66.7 | 99.6 | 163 | 79 | 7.5 |  |
| line 100k × 24 charts | Jafari (webgl) | 133 | 99.8 | 306 | 40.9 | 2846 | 1866 | 167 | 99.5 | 2129 | 793 | 13.2 |  |
| line 100k × 24 charts | Chart.js | 33.4 | 99.6 | 1662 | 0 | 1390 | 4 | 50.1 | 99.8 | 0 | 62 | 10.6 |  |
| line 100k × 24 charts | ECharts | 66.6 | 99.6 | 2534 | 0 | 588 | 102 | 1133 | 99.7 | 3753 | 919 | 13.1 |  |
| line 100k × 24 charts | uPlot | 33.4 | 99.6 | 796 | 0 | 2259 | 0 | 50.1 | 99.9 | 17 | 0 | 2.6 |  |

## Leaks: 20 mount/unmount cycles

JS heap after forced GC, after 20 cycles minus after the first cycle (one-time caches and JIT code settle in the first cycle). Small positive values are noise.

| scenario | library | retained MB | DOM nodes left | errors |
| --- | --- | --- | --- | --- |
| line 10k | Jafari (canvas) | 0.7 | 0 |  |
| line 10k | Jafari (svg) | 0.7 | 0 |  |
| line 10k | Jafari (auto) | 0.7 | 0 |  |
| line 10k | Jafari (webgl) | 0.4 | 0 |  |
| line 10k | Chart.js | 0.5 | 0 |  |
| line 10k | ECharts | 0.9 | 0 |  |
| line 10k | uPlot | 0.4 | 0 |  |
| area 10k | Jafari (canvas) | 0.5 | 0 |  |
| area 10k | Jafari (svg) | 1 | 0 |  |
| area 10k | Jafari (auto) | 1 | 0 |  |
| area 10k | Jafari (webgl) | 0.8 | 0 |  |
| area 10k | Chart.js | 0.4 | 0 |  |
| area 10k | ECharts | 0.8 | 0 |  |
| area 10k | uPlot | 0.4 | 0 |  |
| bar 10k | Jafari (canvas) | 1 | 0 |  |
| bar 10k | Jafari (svg) | 0.5 | 0 |  |
| bar 10k | Jafari (auto) | 0.7 | 0 |  |
| bar 10k | Jafari (webgl) | 0.3 | 0 |  |
| bar 10k | Chart.js | 0.5 | 0 |  |
| bar 10k | ECharts | 0.9 | 0 |  |
| bar 10k | uPlot | 0.4 | 0 |  |
| scatter 10k | Jafari (canvas) | 0.5 | 0 |  |
| scatter 10k | Jafari (svg) | 0.5 | 0 |  |
| scatter 10k | Jafari (auto) | 0.8 | 0 |  |
| scatter 10k | Jafari (webgl) | 0.6 | 0 |  |
| scatter 10k | Chart.js | 0.4 | 0 |  |
| scatter 10k | ECharts | 0.9 | 0 |  |
| scatter 10k | uPlot | 0.4 | 0 |  |
| line 1k × 24 charts | Jafari (canvas) | 0.3 | 0 |  |
| line 1k × 24 charts | Jafari (svg) | 0.3 | 0 |  |
| line 1k × 24 charts | Jafari (auto) | 0 | 0 |  |
| line 1k × 24 charts | Jafari (webgl) | 0.5 | 0 |  |
| line 1k × 24 charts | Chart.js | 0.2 | 0 |  |
| line 1k × 24 charts | ECharts | 0.3 | 0 |  |
| line 1k × 24 charts | uPlot | 0.3 | 0 |  |

## Bundle size: minimal app with one line chart

| app | min KB | gzip KB | lazy chunks gzip KB | note |
| --- | --- | --- | --- | --- |
| Jafari Charts: LineChart (React external) | 125.1 | 46.1 | 9 | library only; the app already ships React |
| Jafari Charts: LineChart + React 19 | 341.5 | 112 | 8.9 | everything a non-React page would add |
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
  canvas, svg and auto and webgl. Each library's documented large-data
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
