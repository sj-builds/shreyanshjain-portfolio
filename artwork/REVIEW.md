# Orbit · The Delhi Pass

The starting point was [5545b05](https://github.com/sj-builds/shreyanshjain-portfolio/commit/5545b05fdc4f2bd7b9416f6ed83fe7304cd259d7). The working folder matched that snapshot before the redesign. The original build and all 28 baseline tests passed.

## What to try

Run `npm ci` and `npm run dev` from the project root. Use the local URL printed by Vite. A static preview serves the portfolio and résumé. Sending a verified message requires the separate API.

- Scroll from the astronaut toward the Delhi chart. Reverse the scroll to follow the same path back. Toggle PM2.5 and PM10, change the month with the arrow keys or open the table.
- Drag an object, then select a project with a click, tap or Enter. Escape cancels an approach. Open the example or switch to the 3D model, then try the next project. Reload a link such as `/#case/eco` and check the Back button.
- With reduced motion enabled, use the project links or the labelled phone selector. The chart, recruiter brief, Orbit AI, examples and model inspection remain available. The sound toggle starts off and the settings panel has two independent volume controls.

A single camera now handles scroll and deliberate selections. The browser measures the chart for the horizon transition. NCRAirLens leads the page while the guide retains the existing seven project and lab indices. The original poster and suit layers provide fallbacks. The portfolio keeps the existing contact API, database schema, private routes and score.

## Sources

- **Astronaut.** [Export instructions](README.md) describe how the new GLB was made from the existing `pilot.py` with Blender 4.3.0. The mesh has eight joint origins, 52,561 vertices and 98,084 triangles. The custom WebGL 2 shader uses the surface data and project images for the visor. Front, three-quarter and profile views were checked using a local camera override. The original illustrations, fonts, 3D project models and Earth backgrounds stay in use.
- **Delhi.** The supplied JSON contains the monthly means from the [2024 station report](https://github.com/sj-builds/delhi-air-quality-dashboard/blob/1b340293bd669eb7133131cf5fd1bcc0a6d3095a/reports/monthly_pollution_summary.csv). These are historical concentrations in µg/m³. The tests check both displayed series and all twelve dates.
- **Vault.** The local console walks through a fictional entry based on the [Java implementation](https://github.com/sj-builds/secure-password-vault-java/blob/main/src/ui/PasswordVault.java). The [generator screenshot](https://github.com/sj-builds/secure-password-vault-java/blob/main/.github/assets/screenshots/password-generator.png) shows the original tool. The portfolio collects no passwords in this example.
- **LokSrijan.** Two illustrative handpump reports let the reader make a grouping decision locally. [Shreyansh’s implementation work](https://github.com/sj-builds/LokSrijan/commit/01ad8879e329003c3a89eba24d3a3c3dc315ac4b) provides context for the hackathon project.
- **EcoTwin AI.** The five readings come from the project’s [simulated campus data](https://github.com/sj-builds/ecotwin-ai/blob/main/src/data/campusData.ts). See also [Shreyansh’s mobile navigation contribution](https://github.com/sj-builds/ecotwin-ai/commit/c06762ffc1c1fa9802cd16457fde54469036d47e).
- **Audio.** The 12 WAV files in `public/audio/orbit` and the Delhi JSON came from the supplied Orbit asset archive. The preview MP3 was a listening reference only. Music uses the existing track, Blue Hour in Orbit.

## Verification

`npm ci`, `npm run typecheck`, `npm run lint`, `npm test` (30 passed), `npm run build` and `npm run build:static` succeeded. Both builds write to `dist`. Run and inspect each in turn. No new production dependency is required.

For a browser check, serve the built site with `npm run preview -- --host 127.0.0.1 --port 4174`. In a second terminal, use Playwright Core 1.59.1 with Chrome installed. The following optional commands install the automation dependencies locally if needed and run the checks.

```sh
npm install --no-save --package-lock=false playwright-core@1.59.1
npx playwright-core install firefox webkit
node scripts/check-orbit.mjs chromium
node scripts/check-orbit.mjs firefox
node scripts/check-orbit.mjs webkit
```

Screenshots go to `.cache/review/<engine>/`. The original checkout’s captures, the before-and-after gallery at `.cache/review/index.html` and additional diagnostic frames are local review material, excluded from source control and the website.

| Check                                              | Observed result                                                                                                                                                                                                                                                                         |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chrome 159, Firefox 148 and WebKit 26.4 on Windows | Passed interaction checks in the three headless engines. Covered reduced motion, project keyboard access, drag versus tap, cancelling a flight, rapid navigation, direct case URLs, reload, Back and Forward, chart controls, immersive inspection, resizing, themes and the brief.     |
| Emulated CSS viewports                             | 320×568, 390×844, 844×390, 768×1024, 1024×768, 1366×768, 1440×900 and 2560×1080. The 683×384 check approximates the reflow of a 1366×768 window at 200% zoom.                                                                                                                           |
| Chrome resilience checks                           | The service worker cached 42 public entries. Offline reload and the recruiter brief worked. Disabling WebGL selected the software inspector. A failed suit layer left the poster visible. Without scripts, the heading and chart table remained in the page. The résumé returned a PDF. |
| Audio                                              | No music or cue requests before opt-in. Chrome and Firefox then requested the score and all 12 cues. Windows WebKit exposed no Web Audio API and requested only the music.                                                                                                              |
| Contact                                            | Local browser fixtures covered validation, a wrong code and successful confirmation. Automated service tests also used fixtures. No real message was sent.                                                                                                                              |

## Size and timing

| Asset                                     |     Bytes |
| ----------------------------------------- | --------: |
| Prerendered HTML, gzip                    |    12,022 |
| Main CSS, gzip                            |    22,266 |
| Main JavaScript, gzip                     |   106,175 |
| Readable desktop view including the above |   975,086 |
| Optional suit GLB on disk                 | 2,278,600 |
| Optional suit GLB, gzip                   | 1,478,460 |

The desktop estimate uses Node gzip for HTML, CSS, JavaScript and icons, plus the file sizes of four fonts, both Earth images, the poster and four project images. It excludes the service worker, the optional model and its 2.99 kB compressed renderer, alternate suit layers, project meshes, private pages and audio. The model may start downloading soon after the page becomes readable. Actual transfer depends on hosting compression and caching.

In a local 1366×768 Chrome run on Intel Iris Xe with ANGLE Direct3D 11, the production build recorded a 1.49 s largest contentful paint and zero observed layout shift. Across 45 warm animation frame intervals the median was 16.7 ms and the 95th percentile was 16.8 ms. A standalone run recorded 1.52 s, zero shift and 16.6/17.1 ms respectively. These short samples describe the opening view only.

There is no field percentile or INP measurement. Physical phones, a hardware MX330, native 200% zoom, a full accessibility audit, speaker output, real passkeys and production delivery remain unverified. A Windows WebKit check cannot establish iOS Safari behavior.
