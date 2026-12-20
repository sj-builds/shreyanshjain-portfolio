# Portfolio browser checks

## Project bubbles

The home page uses a rendered astronaut. Native scrolling separates the astronaut, orbital paths and Earth by depth. The browser test checks that scrolling keeps the astronaut at its normal size, then verifies entry to the gallery, reversal and the fallback for browsers without ScrollTimeline. Each of the four project buttons opens a native dialog. The visor transition can reverse while it is opening. The gallery opens the same content directly. With reduced motion, both paths open immediately. Project links come from `src/data/projects.json`.

The browser check covers desktop drag, tapping, Escape during a zoom, project navigation, external link targets, settings, opt-in sound effects, the assistant, rapid scroll changes and a return to the top. It checks the astronaut, Earth and drifting star layers at the top of the page, verifies that ambient motion pauses during a project dialog and checks the moving sky behind the gallery and contact form. Reduced motion disables these animations. No audio loads before opt-in and the page never fetches a soundtrack or 3D model.

## Rapid scrolling

Run the scrolling check on a production preview in Chrome or Edge. It times the first 120 frames and the next 120 separately. Each pass crosses the page in 15 frames before reversing direction. The report includes frame intervals, main-thread script and style time, layout counts and long tasks. Use the same device, power mode and browser for comparisons. It also tests wheel or touch input, the active link, return to the top and opening and closing a project after a fling.

## Contact form

The contact browser test connects the form to the application handler with an in-memory database and intercepted mail. It checks validation, failed delivery, draft preservation, code expiry, resend, rejected codes, offline recovery and the verified record. The submitted name, email and message must match the stored values. Assertions check the sender, reply address, owner notification, receipt, verification code and escaping of HTML in visitor text. It does not test an external mail provider.

## Reproduce locally

Use Node 22.12 or later and install the locked dependencies with `npm ci`. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. Serve the result with `npm run preview -- --host 127.0.0.1 --port 4175 --strictPort`.

The optional browser checks require the browser selected below and a resolvable `playwright-core`. Run them separately for timing measurements. The local static preview has no mail or database service.

```powershell
node scripts/check-orbit.mjs chromium
node scripts/check-orbit.mjs msedge
node scripts/check-themes.mjs chromium
node scripts/check-devices.mjs chromium
node scripts/check-first-scroll.mjs chromium
node scripts/check-scroll.mjs chromium
$env:CHECK_CONTACT_UI = '1'
node --import tsx --test tests/contact.test.mjs
$env:CHECK_CONTACT_UI = $null
```

The first-scroll check starts on the first animation frame after load in fresh browser contexts. It checks the first parallax movement, gallery entrance and return home, then reports frame intervals for the full run and for frames starting after first contentful paint. Set `PORTFOLIO_BASELINE` to a second local preview port to compare timings and confirm both builds select the same astronaut and Earth assets. These measurements depend on the browser and hardware.

The theme check delays the application bundle and scrolls the prerendered page in Aurora, Mars and Tokyo. It verifies that the camera position, selected artwork, heading weights and animation names stay consistent when React takes over. It also checks that changing colors keeps the existing animations running and repeats the delayed first scroll with native scroll timelines disabled.

The device check uses fresh contexts for each theme and viewport. It supports `chromium`, `msedge`, `firefox` and `webkit`. Set `LOCATION_URL` to the portfolio URL for a read-only deployment check. Set `LARGE=1` to include very narrow and 4K screens or `QUICK=1` to sample four frames per direction instead of sixteen. Compare timings only between runs with the same settings on the same machine. The report in `.cache` records the selected artwork, camera position, frame intervals and errors.

Screenshots from the browser and form checks stay in `.cache/bubbles` and `.cache/polish/contact` and are excluded from the repository and production build.
