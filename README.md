# Shreyansh Jain · Orbit · The Delhi Pass

[Open the portfolio](https://shreyanshjain.vercel.app/)

![Shreyansh Jain floating above Earth in an illustrated spacesuit](assets/banner.png)

A React and TypeScript portfolio featuring an articulated astronaut, four interactive 3D projects and an on-device guide. The public experience runs without hosted inference or an AI API key.

## Explore

- Scroll to compare the 2024 monthly means for Delhi. Use the month controls, arrow keys, touch or the data table. Each case study has a working example, a 3D inspector and a reusable link such as `#case/air`.
- Tap the astronaut to wave. Drag a project in orbit, then tap to fly through the visor. The project list offers another way into each model.
- Drag to rotate, pinch to zoom, or use the arrow keys, +, − and Home while the model has focus. Double-click for a close-up. Immersive view also accepts wheel zoom. Escape closes a dialog.
- The speaker enables all sound. Settings provides independent effects and music levels. The score is **Blue Hour in Orbit**, an original 72 BPM instrumental composed for the portfolio. Its piano, pads, bass and room reflections were synthesized from scratch with no external samples or recordings. The track streams from this site only after a click. Playback pauses in background tabs and quiets during Orbit voice interactions. Each visit starts muted. Settings remembers volume, animation, vibration and the Aurora, Mars and Tokyo palettes. Motion follows the system preference until overridden. Vibration depends on browser and device support.
- Use **Recruiter brief** for the local summary, or press **/** to open Orbit AI. Try “Show the Python project”, “Compare LokSrijan and EcoTwin”, “What stack does it use?” or “Switch to Mars”. Match a job compares technology names with the skills and project stacks in the portfolio.

## How it works

The opening frame uses the original poster. A WebGL 2 renderer loads the articulated Blender mesh on demand. One camera follows measured scroll progress or a deliberate project selection. The visor reflection straightens into the chart baseline. A clip reveals the actual monthly series. On sustained slow frames, the renderer reduces resolution and visual effects, then falls back to the original suit layers. Reduced motion preserves the still view and all case studies. The 3D project viewer can also render in software. Where available, an OffscreenCanvas worker draws the latest camera pose while the page handles gestures. Browsers without workers use a direct renderer with a static image as the final fallback. The [artwork notes](artwork/README.md) explain the exports.

Orbit AI ranks project descriptions and implementation notes with a small multinomial naïve Bayes classifier. It resolves title typos, compares projects in the order requested, filters follow-ups by skill, and provides project-specific interview questions and source links. Try “Recruiter brief”, “Compare EcoTwin and LokSrijan”, “Which of these uses React?” or “Live demos”. It returns project links and remembers recent follow-ups while the dialog stays open. Its answers cover this portfolio. It can miss ambiguous phrasing or unlisted technologies. The job matcher provides examples without scoring candidates. Where the browser already has a local language model available, visitors can request a short AI summary or ask the model to select relevant portfolio passages. Passage selection accepts only an array of known indices and displays the original text. This never triggers a model download. Generated summaries can make mistakes.

Typed questions and job descriptions stay in memory on the device. The optional microphone and read-aloud controls use browser speech services, which may process audio or text remotely. The app sets no daily question allowance. Hosting, database and email providers have their own limits.

A production build creates a versioned service worker for repeat visits. Once installation finishes, visitors can reopen the homepage, guide, résumé and previously cached models offline. The worker fetches large models and audio only on demand. The service worker skips registration when the browser reports Data Saver. It never caches form submissions, API responses, query strings, admin or verification pages. An initial visit, live demos, email and the private inbox require a connection. Browser storage can be cleared or evicted.

## Develop

Use Node.js 22.12+ or 24 and npm at the repository root.

```sh
npm ci
npm run dev
```

| Command                | Purpose                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------ |
| `npm run typecheck`    | Check browser and API TypeScript                                                     |
| `npm run lint`         | Check code and formatting                                                            |
| `npm test`             | Test project matching, follow-ups, contact approval and database compatibility       |
| `npm run build`        | Generate Prisma Client, build the production frontend and write the offline manifest |
| `npm run build:static` | Build frontend assets without regenerating the server client                         |
| `npm run preview`      | Serve the built frontend locally                                                     |

Every frontend build uses the same-origin contact endpoint, regardless of the hostname or build mode. Vite alone does not run Vercel functions. On a static host an unavailable API shows an explicit email draft option. Full verification and admin access require the server.

Edit roles, experience and the résumé path in `src/data/profile.json`. Project art identifiers in `projects.json` map to the posters and meshes under `public/work/`. Keep portfolio guide examples and their tests in sync when editing projects or the three additional entries in `lab.json`. The current PDF is served at `/documents/Shreyansh_Jain_Resume.pdf`.

## Local review

See [the review notes](artwork/REVIEW.md) for the data and asset sources, browser checks, performance measurements and remaining limits.

## Deploy

Vercel runs `npm run build` and serves `dist`. Keep the API, Prisma schema and migrations in the repository. Configure the following on the server. Leave secrets out of the browser bundle and version control.

| Server environment                                       | Purpose                                                                                           |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                           | Existing Neon PostgreSQL inbox                                                                    |
| `SITE_URL`                                               | Canonical HTTPS origin used for email links and approval                                          |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_EMAIL`, `SMTP_PASSWORD`  | SMTP delivery over TLS (465) or mandatory STARTTLS (587)                                          |
| `OWNER_EMAIL`                                            | Private notification inbox. Defaults to the published portfolio address.                          |
| `CONTACT_OTP_SECRET`                                     | Random server-only HMAC key. Falls back to the existing JWT or SMTP secret for older deployments. |
| `ADMIN_PASSWORD_HASH`, `ADMIN_TOTP_SECRET`, `JWT_SECRET` | Existing admin credentials, second factor and session signing                                     |
| `CONTACT_PASSKEYS`                                       | Optional server flag, off by default                                                              |

In the default mode, the visitor receives a 30-minute review link. Opening the link shows a pending message. A separate confirmation sends it to the verified inbox once. The API keeps existing rate limits. SMTP failure after approval leaves the verified record in the inbox.

Visitors enter a six-digit email code that expires in ten minutes. Codes are bound to a server-side draft. Resending replaces the code after a 60-second cooldown. Five incorrect guesses invalidate a draft. Send and verification limits protect the shared mailbox. GET /api/contact checks database and SMTP readiness without sending a message. Direct email remains available during outages. Verified messages persist in the admin inbox even if notification mail fails. Previously issued review links remain valid until expiry.

The default mode supports the original database schema. The build does not run migrations. To enable passkeys on an existing inbox, review and back up the database, apply the additive migration with `npx prisma migrate deploy`, then set `CONTACT_PASSKEYS=on` and redeploy. First-time visitors enroll a passkey before confirming a signed challenge. Later messages require that passkey. Review attempts are limited and each challenge expires after three minutes. Do not change domains without planning for passkey recovery.

The tests use local fixtures. Validate real SMTP, passkeys and admin access in a staging environment before changing credentials or enabling passkeys.

Copyright © 2026 Shreyansh Jain. See [LICENSE](LICENSE). Font licenses are included in `public/fonts`.
