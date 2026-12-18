# Follow SJ review

## What changed

The previous [Delhi Pass build](https://github.com/sj-builds/shreyanshjain-portfolio/tree/6cb97c34c10e5244c3977569e7e61c24244d274f) put the air chart before the project gallery. Finding a particular example required a second trip into its case. This version puts the example directly in each project chapter. Quick view gives people who already know what they want direct links to examples, cases, the résumé and contact. The old retired-case URL opens that index.

A shared camera follows document anchors. The mint period links the introduction to PDF validation, a civic report, a chart point, a simulated campus, a notebook, skills, the timeline, Orbit and contact. The dialogue and tour share the current demonstration state. In the muted walkthroughs, look for the diagram changing after each decision. Sampling for the recordings uses 15 frames per second, scripted scroll increments and reading holds. The recordings are for visual review and give no timing guarantees.

The local review folder is `.cache/follow`. Open `index.html` there to compare the five original live captures per screen with the revised layout, see the ten stops and nine midpoints per screen and play the two walkthroughs. Those files stay local and outside the public build.

## Evidence and editorial choices

- **ResumeIQ** uses the supplied fictional sample. The walkthrough illustrates the steps, including rejection before storage. No PDF is uploaded, parsed or persisted by the demo. The source is private. I could not confirm deployed career reports or Gemini functionality and omitted those claims.
- **LokSrijan** shows a reviewer deciding whether two reports describe the same problem. The records are fictional. The [role checks](https://github.com/sj-builds/LokSrijan/commit/01ad8879e329003c3a89eba24d3a3c3dc315ac4b) support the personal contribution.
- **NCRAirLens** uses the [2024 monthly report](https://github.com/sj-builds/delhi-air-quality-dashboard/blob/1b340293bd669eb7133131cf5fd1bcc0a6d3095a/reports/monthly_pollution_summary.csv). The PM2.5 means of available observations are 27.7 µg/m³ for August and 247.9 µg/m³ for November. The chart makes no current AQI claim.
- **EcoTwin AI** uses the [campus data](https://github.com/sj-builds/ecotwin-ai/blob/main/src/data/campusData.ts) as a simulation. Electricity is shown in kWh and occupancy in percent. The [mobile navigation change](https://github.com/sj-builds/ecotwin-ai/commit/c06762ffc1c1fa9802cd16457fde54469036d47e) documents the contribution to a team prototype.
- The two lab entries are Digital Detective and the NUTRIPACK proposal. The Java internship with VaultofCodes describes the task manager. The existing downloadable PDF still contains Secure Password Vault and claims about Gemini reports. It remains unchanged pending an approved revised résumé. The retired case, poster and meshes have been removed from public project listings and build assets.

## Design study

The continuity of [Yogi Suria](https://www.awwwards.com/sites/yogi-suria-one-thread) informed the travelling period. [Continuance](https://www.awwwards.com/sites/continuance) prompted the astronaut’s direct responses to visitors. I adapted the pacing of [Monet 100](https://www.awwwards.com/sites/monet-100) into reading holds, used [Where Opportunity Takes Root](https://www.awwwards.com/sites/where-opportunity-takes-root) as a reference for revealing a chart progressively and borrowed the idea of a fast index from [Artemii Lebedev](https://www.awwwards.com/sites/artemii-lebedev-1). The artwork and interaction code come from this project.

## Reproduce the checks

Use Node 22.12 or later. Run `npm ci`, then `npm run dev`. For an offline-capable local copy, run `npm run build` and `npm run preview -- --host 127.0.0.1 --port 4175 --strictPort`. Vite preview serves the static files only. The verified contact and inbox APIs require their server environment.

The browser script uses a separately available `playwright-core` and a local Chrome installation. With the above preview running, execute `node scripts/check-orbit.mjs chromium` from the repository root. The script refuses to send a real contact request by intercepting that route. It writes its screenshots under `.cache/follow/chromium`. Instructions to regenerate both GLBs and the interactive project meshes are in [the artwork guide](README.md).

### Results on this machine

- Installed dependencies, ran both TypeScript configurations, ESLint, the 31 Node tests, the Vite production build and the standalone build. The guide tests use all 24 supplied scenarios for ID and evidence checks with additional assertions and browser checks for individual behaviors.
- Chrome 159 on Windows reached ten chapters at 320×568, 390×844, 844×390, 768×1024, 1024×768, 1366×768, 1440×900, 2560×1080 and 683×384. The last is a reflow proxy for a 1366×768 viewport at 200%. Phone, tablet and touch were emulated. Actual browser zoom, assistive technology and physical phones still need separate checks.
- Fresh links to each stop, three rapid touch gestures over the suit, touch selection of the chart, all nine interrupted transitions, full reverse traversal, history, case reload, keyboard focus restoration, Quick view, inspector controls, themes, reduced motion, tour interruption, resume, restart and exit were exercised. Loading audio made zero requests before opt-in, then 13 distinct requests for the score and effects. Audio quality on physical devices remains unchecked.
- With JavaScript disabled the HTML displayed the name, ten chapters and twelve table rows. A cached visit ran an offline Orbit command and the fictional extraction. Losing WebGL and restoring it recovered the stage. With WebGL disabled and GLBs blocked, the poster and software case viewer remained usable.
- In a 100-turn browser comparison, the newest 24 exchanges remained visible. Clear reset the project reference. An adversarial job description stayed local. A denied microphone left typing available. A remote refusal sent nothing. A mocked consented request contained only two approved IDs and a simulated 429 retained the local answer. Contact and provider behavior used test doubles. No live mail, production database writes or paid inference ran.
- Chrome reported its built-in language model unavailable. The optional SmolLM2 worker downloaded the pinned model after an explicit click, verified its SHA-256 digest and selected a supporting ResumeIQ sentence with networking disabled. I interrupted a second run and verified cache deletion. The device model and real remote generation remain unverified.

### Local performance

This is a headless Chrome lab sample at 1366×768 on Intel Iris Xe via ANGLE. A cold local preview recorded 2.304 s largest contentful paint and zero measured layout shift. A continuous rapid scroll over 216 animation intervals recorded a 16.7 ms median and 83.2 ms 95th percentile. A slower pass over 540 intervals measured 16.7 ms and 33.3 ms respectively, with 2.164 s largest contentful paint and zero measured shift. The long tail can cause visible stutter. The on-device worker run recorded a 16.7 ms median and 16.8 ms 95th percentile across 613 animation intervals while the guide was open. The measurements cover animation callbacks. Actual display timing can vary. No field Core Web Vitals or representative INP sample was collected.

The production JS entry measured about 109 kB gzipped. The normal rig contains 98,084 triangles in 2,295,312 bytes and the smaller one 35,536 triangles in 894,764 bytes. Both use 24 joint parts. The optional runtime, model weights, audio and case meshes stay out of the initial offline download.

### Remaining limits

The astronaut uses articulated rigid parts and inverse kinematics. Several gestures use a projected light, geometric props and fades. The notebook, tools and transitions approximate the full storyboard. There is no deforming fabric or physical contact simulation, and some close travel shots crop the boots. The no-WebGL fallback reuses a single suit poster with the real chapter controls. Small roof targets also have a full-size text list. Local multilingual search covers the supported topics and can miss unfamiliar phrasing. The small optional model is restricted to source details. The browser’s own model, when available, is managed by the browser.
