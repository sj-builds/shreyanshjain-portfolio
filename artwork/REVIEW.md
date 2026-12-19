# Follow SJ portfolio review

## Project navigation

**View projects** opens a four-row list. The full camera tour includes the same four destinations. Project controls now open external pages. The old dashboard, PDF exercise, civic report and campus simulation are absent from the tour, project list, assistant controls and prerendered page. Quick view still covers all ten chapters. Older case links land on the corresponding chapter. The retired project route opens the project list.

| Project | Public site | Source |
| --- | --- | --- |
| ResumeIQ | Private | Private |
| LokSrijan | No verified public site | [GitHub](https://github.com/sj-builds/LokSrijan) |
| NCRAirLens | [Streamlit](https://ncrairlens.streamlit.app/) | [GitHub](https://github.com/sj-builds/delhi-air-quality-dashboard) |
| EcoTwin AI | [Vercel](https://ecotwin-ai-inky.vercel.app/) | [GitHub](https://github.com/sj-builds/ecotwin-ai) |

Public link checks cover reachability. The external applications have their own release and testing processes. The existing résumé PDF still mentions Secure Password Vault and Gemini reports. Its contents have been left intact.

## Motion and rendering

The camera reads the latest scroll position once per animation frame. Scrolling is continuous and controls the pace of the scene. There is no bottom navigation or timed playback. Internal links use a distance-based easing curve. Wheel steps share one animation target and reverse on a direction change. Touch scrolling, fine trackpad movement and browser zoom stay native. The articulated astronaut, procedural planets, star field and profile objects share one WebGL 2 context. The notebook and selectors stay in GPU memory. Only a selection change updates their geometry. The camera adapts to slow frames, uses the smaller astronaut for low-memory or offline sessions and offers a poster when WebGL is unavailable.

Reduced motion preserves navigation. Hidden tabs and open dialogs pause idle motion. The service worker includes the small rig and skips the archived gallery assets. Audio requests begin only after opt-in. The first off-network visit needs an earlier successful online load.

## Scroll timing

A Chrome test on Intel Iris Xe at 1366×768 scrolled from the introduction to Contact, returned to the top, then sent 18 wheel steps of 120 pixels. All three movements followed the requested direction and the wheel sequence ended at 2160 pixels.

| Input | Median frame interval | 95th percentile | Longest interval |
| --- | --- | --- | --- |
| Contact link | 16.7 ms | 17.6 ms | 200 ms |
| Back to orbit | 16.7 ms | 17.1 ms | 50 ms |
| Wheel steps | 16.7 ms | 17.1 ms | 18.8 ms |

A delayed frame can still cause a pause. Link transitions advance by at most 34 ms of animation per frame to reduce visible jumps after a delay. The separate stress test forces the page through every section in 24 frames and bypasses normal easing. Its first pass can stall while the browser draws new layers. These timings describe one local run.

## Browser coverage

- Chrome reached all ten chapters at 320×568, 390×844, 844×390, 768×1024, 1024×768, 1366×768, 1440×900, 2560×1080 and 683×384. The check covers link visibility, keyboard focus, browser history, settings, audio requests, smooth in-page navigation, assistant navigation and denied microphone access.
- Edge covered ten stops and nine camera reversals on desktop and in touch emulation. Chrome also exercised offline navigation, WebGL context restoration, the poster fallback and JavaScript-disabled access.
- The scroll stress test crosses ten chapters in 24 frames and reverses repeatedly for 240 frames. It also sends wheel bursts and touch swipes and interrupts a link transition. The phone profile uses 4× CPU throttling, emulates 2 GB device memory and renders at double pixel density. This is a lab workload on Windows with Intel Iris Xe graphics. Frame intervals vary with CPU and GPU load. Physical iOS and Android devices and Safari were outside this run.
- The contact integration test sends browser requests to the actual route handler with in-memory storage and intercepted mail. It covers invalid input, offline recovery, mail failure, editing, expiry, resending, rejection of a superseded code, verification, clearing the form and notice visibility on phone and desktop layouts. The live GET readiness endpoint returned HTTP 200 and ready. No message was sent to a real recipient.

## Reproduce locally

Use Node 22.12 or later and install the locked dependencies with `npm ci`. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. Serve the result with `npm run preview -- --host 127.0.0.1 --port 4175 --strictPort`.

The optional browser checks require Chrome and a resolvable `playwright-core`. Run them separately for timing measurements. The local static preview has no mail or database service.

```powershell
node scripts/check-orbit.mjs chromium
node scripts/check-graphics.mjs
node scripts/check-scroll.mjs
$env:CHECK_CONTACT_UI = '1'
node --import tsx --test tests/contact.test.mjs
$env:CHECK_CONTACT_UI = $null
```

Screenshots from the browser and form checks stay in `.cache/polish` and are excluded from the repository and production build.
