# Website observability

Current application 1.12.0 has a real Cloud Run/Firebase CMS backend. [CMS and delivery observability](cms-observability.md) owns current server, BizEvent, worker and trusted CI coverage. The former static-only runtime description is historical. The private workspace and draft previews disable browser analytics.

1.10.0 adds browser-local genre/topic filters and a functional theme preference. No filter values, reading interests, theme choice or GoGs interactions are exported through custom telemetry. Theme-colour metadata and presentation state are not monitoring-ingestion evidence.

Historical 1.1.0 baseline: the site was static, without application server, database, worker or durable business transactions. Current server identities and evidence are recorded in the CMS observability document linked above.

The 1.1.0 photo gallery is entirely browser-local. Opening a photo is a view, not a server-confirmed business event. No filenames, captions, search text, photo contents, or identifiable gallery participants are added to custom analytics payloads. Fonts are served locally and photo metadata is omitted from delivery derivatives.

## Browser coverage

[Browser analytics and article reading time](cms-observability.md#browser-analytics-and-article-reading-time) owns the current collection policy, event schema and verification steps. Public production pages default to cookieless GA4, and the first-party article timer sends BizEvents through the web Function. The footer's Analytics settings lets readers turn analytics off or explicitly enable analytics cookies and Dynatrace RUM.

The browser preference `harithsa.analytics.v1` accepts `cookieless`, `granted` and `denied`. Honor stored choices before loading either vendor tag. Preserve production host and private route checks. Local telemetry needs explicit opt-in through the local environment setting. Recheck deny and both enabled modes when changing the preference UI.

## Historical static-launch tenant and secrets

The provided tenant host strings are incomplete or appear misspelled. Do not derive an OTLP endpoint or send the platform token to a guessed hostname. The RUM CDN URL is used exactly as supplied; its beacon destination is owned by the agent configuration. A privileged token was supplied in chat but is not saved, used in the build, or committed. Rotate it before future use. Future server-side names would be `DYNATRACE_OTLP_ENDPOINT` and `DYNATRACE_API_TOKEN`; there is no exporter or secret binding in this release.

## Historical static-launch SDLC and CI evidence

Issue #1 and the linked feature PR own intake and delivery. App CI runs type checks, a static build, and real Node tests without production credentials. Foundation CI runs the inherited tooling suite. There is no trusted webhook observer or tenant-side SDLC/CI exporter configured; event delivery/searchability is explicitly pending. A green check proves its runner result, not deployment or tenant ingestion. Do not infer backend traces, host metrics, ingestion success, or source-to-runtime correlation from the RUM tag.

## Production verification and recovery

Use the [browser analytics verification steps](cms-observability.md#browser-analytics-and-article-reading-time) after the approved release. Verify browser requests, GA4 collection and Grail records independently. Keep Session Replay disabled in the Dynatrace application configuration.

Restore the previous private-aware Function revision and matching Hosting release using the [Firebase release runbook](firebase-only-migration.md#stage-and-release). Telemetry failures must leave the reading experience available.
