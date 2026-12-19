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

The camera reads the latest scroll position once per animation frame. Native wheel and touch input interrupt guided movement. The articulated astronaut, procedural planets, star field and profile objects share one WebGL 2 context. The notebook and selectors stay in GPU memory. Only a selection change updates their geometry. The camera adapts to slow frames, uses the smaller astronaut for low-memory or offline sessions and offers a poster when WebGL is unavailable.

Reduced motion preserves navigation. Hidden tabs and open dialogs pause idle motion. The service worker includes the small rig and skips the archived gallery assets. Audio requests begin only after opt-in. The first off-network visit needs an earlier successful online load.

## Performance sample

A local production build in Chrome on Intel Iris Xe recorded a 16.7 ms median and 16.8 ms 95th percentile frame interval over 540 normal and 216 faster frames. Largest contentful paint in this run was 2.22 s. Local loading times vary and do not predict public network performance. The 4× CPU-throttled stress run recorded a 16.7 ms median and 33.3 ms 95th percentile, down from 50.1 ms before the last optimizations. The slowest phone frame was 66.7 ms. The desktop stress run had a 17.0 ms 95th percentile and one interval of 266.5 ms. The largest pauses occurred on first visits to chapters during rapid full-page jumps. The camera keeps the 3D scene running and temporarily suppresses text fades and form decorations at high scroll speeds. These are browser animation-frame intervals, not a guarantee of displayed frame rate.

## Browser coverage

- Chrome reached all ten chapters at 320×568, 390×844, 844×390, 768×1024, 1024×768, 1366×768, 1440×900, 2560×1080 and 683×384. The check covers link visibility, keyboard focus, browser history, settings, audio requests, tour interruption, assistant navigation and denied microphone access.
- Edge covered ten stops and nine camera reversals on desktop and in touch emulation. Chrome also exercised offline navigation, WebGL context restoration, the poster fallback and JavaScript-disabled access.
- The scroll stress test crosses ten chapters in 24 frames and reverses repeatedly for 240 frames. It also sends wheel bursts and touch swipes and interrupts a guided movement. The phone profile uses 4× CPU throttling, emulates 2 GB device memory and renders at double pixel density. This is a lab workload on Windows with Intel Iris Xe graphics. Frame intervals vary with CPU and GPU load. Physical iOS and Android devices and Safari were outside this run.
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
