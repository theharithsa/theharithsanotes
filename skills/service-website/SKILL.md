---
name: service-website
description: Maintain the website service from actual source and operations context.
---

# website service

Status: active. Read [catalog](../catalog.json), [continuation](continuation.md) and the [service contract](../../.agents/skills/app-launchpad/references/services.md).

| Area           | Current implementation                                                                                                                                                                                                                 |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose/owner  | Personal journal and private publishing workspace; owner theharithsa                                                                                                                                                                   |
| Entrypoints    | src/pages, src/middleware.ts, src/scripts/cms.ts, src/server, runtime/instrumentation.mts; one-off jobs/content-migration                                                                                                              |
| Data/contracts | Firestore Standard Native us-east1; immutable revisions/public pointers; docs/cms-architecture.md, rules and indexes                                                                                                                   |
| UI             | Eleven Notion-style collection tables, rich editor, autosave/drafts/publish/history/preview; public timeline/tags, global search, mobile categories, dated masonry photo gallery and invitation-only editorial reading pages           |
| Security       | Verified Google owner plus UID pin, revoked token checks, private storage, no client DB access; preserve outlined Margin identity and original source bodies                                                                           |
| Tests          | npm run check; npm run build; npm test; npm run test:cms (JDK21); npm run build:server                                                                                                                                                 |
| Delivery       | Firebase Hosting pins the managed revision for the `journalLive` or `journalPreview` second-generation Function in `us-east1`. Stage with `scripts/stage-firebase-release.mjs` and follow the [Firebase release runbook](../../docs/firebase-only-migration.md). |
| Dynatrace      | `harithsa-notes-web` emits OTLP and durable CMS business events. GitHub Actions reports through the trusted OIDC path. Use the [CMS observability runbook](../../docs/cms-observability.md) for release receipts and 404 diagnosis. |

Medium archive: `medium-articles.json` owns 75 imported articles, alongside 13 earlier notes. `medium-sources.json` maps eight duplicate publications to existing canonical URLs; `blog-art.json` supplies all 88 display covers. `docs/medium-journal.md` owns migration provenance and maintenance guidance. Import tooling consumes ignored Chrome captures and never modifies the Medium account.

Presentation/browsing: books.ts exposes only the 50 confirmed read books; book-genres.json owns editorial genres. Projects filters existing categories. GoGs uses its original menu art. page-meta.ts owns canonical aliases, section descriptions and browser colours; Base emits social and structured metadata. theme.ts owns system/default/manual preference and resilient local persistence; site.css owns both palettes. See docs/browsing-and-themes.md.

Use the task's shared workflow skill; keep this file about the actual service. Continuation owns the current work/evidence/next action.

## Feature entrypoints

- **Workspace.** `src/pages/admin.astro` and `src/styles/cms.css` own responsive navigation. `src/scripts/workspace-navigation.ts` closes the mobile menu on collection selection, hash changes and Escape, restoring focus when needed. Keep desktop navigation visible and the mobile menu collapsed on entry.
- **Projects.** `src/components/ProjectScreenshot.astro` renders responsive figures with a full-size link. Attach new screenshots to `features[].screenshots`. The legacy top-level `screenshots[].afterParagraph` still renders for older entries. `productHunt` optionally supplies the badge in a project header. See the [Content API guide](../../docs/content-api.md) for the fields.
- **Entertainment.** The 2026 listening essay lives at `/entertainment/music-in-2026`. The route and `src/data/music-in-2026.ts` own the story and listening data. `src/scripts/music-in-2026.ts` loads one soundtrack when the reader presses play, keeps both controls in sync and pauses on page exit. Preserve reduced-motion support and check the cover and soundtrack redirects in preview.

Follow the [project deployment cost policy](../project-deployment/SKILL.md). Public illustrations and the opt-in soundtrack are fingerprinted into Firebase Storage. CMS and private media retain the application’s authorization checks.
