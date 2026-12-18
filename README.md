# Shreyansh Jain · Orbit · Follow SJ

[Open the public portfolio](https://shreyanshjain.vercel.app/)

![Shreyansh Jain floating above Earth in an illustrated spacesuit](assets/banner.png)

A React and TypeScript portfolio with ten chapters, four interactive projects and an astronaut guide. This branch can run locally without an account, a model download or API keys.

## Explore

- Follow the mint dot from the name to a fictional résumé, then open a civic map, a historical air chart and a simulated campus. Continue through the notebook, skills, experience, Orbit and contact. Scroll in either direction, use the chapter arrows or open **Quick view**. **Play tour** adds timed captions with optional speech. Enable sound for narration.
- Open a case directly with `#case/resumeiq`, `#case/city`, `#case/air` or `#case/eco`. The inspector supports drag, pinch, arrow keys, +, − and Home. Escape closes the dialog. The chart includes keyboard month controls and a table. Buildings have matching text controls.
- The speaker enables all sound. Settings provides independent effects and music levels. The score is **Blue Hour in Orbit**, an original 72 BPM instrumental composed for the portfolio. Its piano, pads, bass and room reflections were synthesized from scratch with no external samples or recordings. The track streams from this site only after a click. Playback pauses in background tabs and quiets during Orbit voice interactions. Each visit starts muted. Settings remembers volume, animation, vibration and the Aurora, Mars and Tokyo palettes. Motion follows the system preference until overridden. Vibration depends on browser and device support.

## Orbit

Press **/** to ask a question. Try “Show ResumeIQ’s validation”, “August aur November ka PM2.5 dikhao”, “Compare LokSrijan and EcoTwin” and “Which of these uses React?”. Try **Return** after asking Orbit to change chapters. **Match a job** checks a pasted description for skills and reports gaps locally.

- The build generates `src/data/guide-index.json` from public facts with stable IDs, evidence, status and permitted actions. The default search uses BM25-style ranking, aliases, spelling similarity and bounded context. Answers use curated text. Commands pass through a typed allowlist. English, Hindi and Hinglish coverage varies by topic. The app keeps the latest 24 exchanges in memory and has no local question quota.
- A compatible browser can stream an explanation with its built-in model. When offered, a browser download is optional and managed in browser settings. An additional opt-in CPU worker runs quantized [SmolLM2](https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF) with Wllama. It downloads a pinned 106 MB model plus a 10 MB engine, checks the model digest and stores the weights separately in Cache Storage. Generated source details are constrained to approved passages. Stop terminates the worker. Delete local model removes the weights. Browser storage may be evicted.
- Remote summaries require `VITE_ORBIT_REMOTE=on` at build time plus server-only `ORBIT_ENDPOINT`, `ORBIT_TOKEN`, `ORBIT_MODEL`, `DATABASE_URL` and `SITE_URL`. Leave these model settings unset for local use. The endpoint expects an OpenAI-compatible streaming chat provider. After visitor consent the browser posts public passage IDs. The server resolves those IDs and applies client and global request budgets. The provider may charge fees. Generated summaries can make mistakes.
- Questions, job descriptions and chat history stay in this tab. Optional speech services may process audio or spoken text online. Review dictation before sending. Contact and email verification are separate from Orbit.

## Rendering and offline use

A prerendered page and still illustration precede one WebGL 2 tour. The camera samples document positions, joint transforms and local prop targets. Slow frames trigger reduced resolution, simplified shading, a smaller model and eventually a still poster. Reduced motion keeps the demonstrations available with still poses. The separate case inspector suspends the tour renderer while open and supports software drawing. See the [artwork notes](artwork/README.md).

A versioned service worker caches the public page, guide, résumé and illustrations after a successful online visit. Large meshes, audio and optional inference assets are fetched on demand. Data Saver skips registration. Private routes, contact submissions, API responses and query strings are excluded. External projects, verification and the inbox require a connection.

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

Edit roles, experience and the résumé path in `src/data/profile.json`. Project art identifiers in `projects.json` map to the posters and meshes under `public/work/`. Keep portfolio guide examples and their tests in sync when editing projects or the two additional entries in `lab.json`. The current PDF is served at `/documents/Shreyansh_Jain_Resume.pdf`.

## Local review

See [the review notes](artwork/REVIEW.md) for the data and asset sources, browser checks, performance measurements and remaining limits.

## Deploy

Vercel runs `NODE_ENV=production npm run build` and serves `dist`. Keep the API, Prisma schema and migrations in the repository. Configure the following on the server. Leave secrets out of the browser bundle and version control.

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
