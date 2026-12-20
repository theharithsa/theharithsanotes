# CMS and delivery observability

Application 1.12.0 adds real server-side telemetry. This replaces the earlier static-only observability boundary. Use [architecture](cms-architecture.md) for deployment/IAM, [the workspace guide](cms-guide.md) for publishing and [testing](testing.md) for evidence.

## Identity and signals

| Runtime                  | Service                        | Environment                     |
| ------------------------ | ------------------------------ | ------------------------------- |
| Astro, CMS API and media | `harithsa-notes-web`           | live / preview                  |
| Scheduled outbox         | `harithsa-notes-content-audit` | live / preview                  |
| Trusted GitHub reports   | `harithsa-notes-ci`            | live gateway, actual source SHA |

All use namespace `harithsa-notes`. Node OTel resource attributes carry service version, source revision and actual Cloud Run service/job/revision where available. Local checks do not claim Cloud Run resource identity. The preload runs before application imports. The manual incoming root avoids duplicate HTTP server spans; HTTP/gRPC and Firestore SDK spans represent actual dependencies.

Binary OTLP endpoints are `https://indiacs.live.dynatrace.com/api/v2/otlp/v1/{traces,logs,metrics}`. BizEvents use `https://indiacs.live.dynatrace.com/api/v2/bizevents/ingest`. The approved credential is Secret Manager `harithsa-dynatrace-ingest`, version 1, referenced only by the runtime/job. It is absent from browser bundles, GitHub checks and build arguments. Do not use unrelated dtctl credentials or a demo tenant. Task queries must explicitly select dtctl context `my-env`; the user's default `airtel` context is preserved.

The browser retains the supplied RUM tag and Firebase GA configuration, gated by public consent. The workspace and authenticated draft previews disable both browser products to protect draft DOM content. Server monitoring does not depend on browser consent. There is no custom identified RUM user, email tagging, replay enablement, or claimed native RUM-to-backend linkage. Server W3C trace propagation is implemented independently; incoming trace context is not an authentication credential.

## Coverage

| Boundary                       | Committed outcome / event                                                                           | Failure and recovery                                                                                       |
| ------------------------------ | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Draft save / restore           | Immutable revision plus `content.draft_saved` / `content.revision_restored` in the same transaction | Conflict rejects without overwrite; recovery copy in the editor                                            |
| Publish / unpublish            | Public pointer plus `content.published` / `content.unpublished` atomically                          | Validation, revision, slug or missing media reject before commit; stable publish operation key             |
| Media upload                   | Private normalized derivatives, media record and `media.ready`                                      | Size/magic/decode limits; content-addressed retries preserve existing object generations                   |
| Firebase semantic operation    | `firebase.operation` with model, operation, outcome, duration and safe request/response summaries   | Finite error type in span/log/metric/event; ordinary monitoring failure does not reverse a saved operation |
| Application HTTP request       | `http.request` with normalized route, known method, status, request ID and duration                 | Bounded safe error response; no query strings, bearer headers or cookies exported                          |
| Outbox delivery                | Linked `audit.ingest` spans and delivery/backlog/oldest-age metrics; event retains producer IDs     | Leases, bounded retries, Retry-After, permanent blocked state and owner retry                              |
| CI                             | `sdlc.workflow`, `sdlc.job`, `sdlc.step`, `sdlc.test`; issue and PR transitions                     | Observer fails visibly on rejection; short-lived OIDC, idempotent receipt IDs                              |
| Runtime deployment             | `sdlc.deployment` started, provider-ready or failed with actual SHA/digest/revision                 | Provider operation is polled; previous immutable Hosting/image retained                                    |
| Initial live content migration | `migration.completed` with verified entry/image counts                                              | Immutable manifest hashes, restartable content-addressed copies and publications                           |

Auth verification, owner UID pin checks and session creation have their own safe Firebase operation summaries. Exported summaries contain serialized byte length, SHA256 and bounded top-level property names. They contain no raw request/response content, ID tokens, session cookies, email addresses, image bytes, draft prose or search terms. JSON hashes are correlation/checksum metadata, not a recoverable content backup.

This is application-level coverage: successful scheduled delivery HTTP audit writes and outbox writes/leases/receipts are excluded from event recursion; Google-internal transport retries and infrastructure are not represented as invented application BizEvents. CDN cache hits and static assets served by Hosting do not reach the application middleware. Logs/traces can be dropped during abrupt termination, backpressure or ingestion outages. Business audit delivery is durable and at least once, not exactly once.

## Correlation and bounded dimensions

Actual request IDs identify attempts. Stable content/revision/operation/event IDs correlate committed outcomes and retries. The producer's real OTel trace ID, span ID and flags accompany an event; the worker creates a native span link when valid context exists. It does not fabricate IDs for imports or pretend asynchronous work is a synchronous child. Imported/CI records without execution context use source IDs and explicitly stated authority.

Metrics are `journal.http.requests`, `journal.http.duration` (seconds), `journal.firebase.duration` (seconds), `journal.audit.capture_failures`, `journal.audit.deliveries`, `journal.audit.delivery_lag` (seconds), `journal.audit.backlog` and `journal.audit.oldest_age` (seconds). OTel metric export is DELTA. Routes, methods, operation/model/outcome/error classes are bounded labels; article titles, content IDs, user IDs and CI run IDs are not metric dimensions. Latency histograms use explicit seconds buckets.

Outbox delivery accepts only HTTP 202. A crash after acceptance and before receipt can replay the same event ID. Use distinct `event.id` when counting business outcomes. Pending/blocked rows retain their data; only delivered rows receive a 30-day TTL. Inspect queue health and actual tenant queries separately from a successful Cloud Run execution.

## Weekly telemetry audit

Check fields against the event or span that owns them. Application events retain dotted fields and provide the weekly report's underscore aliases when the source fields exist. Request-scoped events have a request and transaction identifier. Publish retains the stable publish operation key as its transaction identifier. Actor identifiers apply after successful authentication. Content identifiers apply to entry operations. Collection queries can carry the section without a single entry ID. Key, membership, generic HTTP and infrastructure events do not require a content ID. CI events retain actual provider execution identities and a bounded delivery stage.

On application HTTP spans, check `http.route` and `http.response.status_code`. Dependency spans can have an error without an HTTP status or route. Check error messages only on failed spans. Error messages emitted by the app are bounded summaries, with raw error text and full request URLs excluded. Use an explicit release window when comparing coverage with older events.

### Browser analytics and article reading time

Public production pages send cookieless signals to the existing GA4 stream by default. Analytics settings in the footer turns them off or lets the reader allow analytics cookies and Dynatrace RUM. Previously saved preferences still apply. Workspace, account, private reading, standalone search, and preview pages are excluded. Advertising and replay remain disabled by the site.

The browser uses the public blog's existing end marker to find the article body. The browser adds time while that body intersects the viewport in a visible tab. It sends whole milliseconds when entering the background or leaving the page. If the reader returns, the next event reports only the additional time. Intervals shorter than one second stay pending for the next report, and individual reports are capped at 30 minutes. This measures time with the article visible, which can include time with no interaction.

- **Dynatrace** receives `content.read_time` from the existing web Function’s same-origin reader endpoint. Events carry `content.slug`, `content.read_time_ms` and an in-memory `content.view_id` that lasts for one document. The endpoint validates a small fixed payload and limits delivery to 120 events per minute per instance. It forwards directly using the existing ingest secret. Delivery is best effort with no Firestore outbox writes or retries for these events.
- **GA4** uses the custom event `article_read_time` with `article_read_time_ms` and `article_slug`. The existing `page_view` and Google’s general engagement metrics remain independent. Cookieless signals are used for modeling and may be absent from reports when Google’s traffic thresholds are unmet.

In the site's GA4 property, open **Explore → Article reading time → By article**. **Total article reading time** is an event-scoped custom metric for `article_read_time_ms` in milliseconds. **Average article read time** divides `{Total article reading time}` by `{Views}` in milliseconds. The exploration groups the timing events and the views by **Page path and screen class**. Keep page views in scope so several timing intervals from one article view contribute to its total without increasing the denominator. The table shows paths with measured time and uses data from December 20, 2026 onward, when the custom metric was registered. Allow 24–48 hours for custom metric processing. [Google Analytics custom metric guidance](https://support.google.com/analytics/answer/14239619)

Opt-in RUM still sends `content.viewed` and `content.read_completed` for blog articles and one `content.search_query` per public search overlay opening. The completion marker requires at least ten seconds of visible article body time. Search events carry only a result-presence flag, and searches that can include invited posts are excluded. All reader business events use provider `harithsa-notes.reader` and describe browser activity.

In Grail, sum each visit’s intervals before comparing articles as a whole.

```dql
fetch bizevents, from: now()-7d
| filter event.provider == "harithsa-notes.reader"
  and event.type == "content.read_time"
  and deployment.environment.name == "live"
| summarize { visit_ms = sum(content.read_time_ms) }, by: { content.slug, content.view_id }
| summarize { visits = count(), avg_read_seconds = avg(visit_ms) / 1000 }, by: { content.slug }
| sort visits desc
```

For release verification, observe a single cookieless page view, a foreground reading interval, tab hiding, and the resulting GA4 request and Grail record. Repeat after clicking Turn analytics off and confirm both browser sends stop. Validate an opted-in test visit in GA DebugView and confirm private and preview routes make neither send. Record the Google collector response separately from event visibility in GA4 and rows in the exploration.

## Trusted CI reports

For a Firebase Functions release, record the finished Cloud Build as soon as
the target Function is active. Run `npm exec -- tsx scripts/record-provider-release.ts <receipt.json>`
with operator Application Default Credentials and `CMS_NAMESPACE=live` or
`preview` to match the target. The local receipt contains `kind` set to
`cloud-build`, the provider build `id`, and the deployed Git `sha`. The recorder
checks the active Function's build reference and deployed source revision when
Cloud Build has no custom source substitution. The durable event uses
`sdlc.source = cloud-build` and `sdlc.stage = build`. Verify that event in Grail
after the audit drain. Record the receipt before another update replaces the
Function's current build reference.

`.github/workflows/observability.yml` runs trusted main. Its exact workflow ref, repository, issuer, audience and event type are validated server-side. PR-triggered reporting never checks out or executes PR code. Actual GitHub API statuses and runner JUnit reports supply outcomes. Downloaded artifacts are bounded and allowlisted XML members; neither artifacts nor their contents are executed. Free-text test failures/logs are discarded. Test identities are hashed; measured case duration is retained. The event time is the workflow's observed completion time when the runner does not provide an individual case timestamp.

Stable source IDs include repository, execution attempt, job/step/case identity. Report-only retries retain original execution attempt and add the reporting run/attempt. Operational gateway telemetry remains server-observed; execution outcomes are `ci-reported`. These are not synthesized runtime business successes.

## Verification and limits

Local checks independently decode emitted OTLP protobuf and verify two concurrent traces, correct parents, correlated log trace/span IDs, resource identity, metric units/DELTA temporality and private payload exclusion. Emulator tests exercise real draft/publication transactions, conflicts, duplicate publishes, aliases/history, auth denials, media visibility, security rules and worker leases/retries.

The actual tenant independently returned the development milestone, publication/Firebase/HTTP events, native server spans and Firestore children, correlated live logs, request metrics, final Cloud Build/Hosting records and trusted GitHub workflow/test/merge records. See [release evidence](cms-release-1.12.0.md) for source identities and limits. OTLP HTTP acceptance and provider success remain separate from tenant searchability; no native RUM-to-server linkage is claimed.

Browser inspection reached the hosted Google account chooser but Windows browser control stopped before the owner selection completed. The interactive owner sign-in/editor flow remains explicitly unverified until a browser check completes; emulator authorization tests are separate evidence.

### Investigating application 404s

Filter server spans by `http.response.status_code == 404` and group by
`url.path` and `app.image.asset`. The correlated OTLP log is
`http.request_not_found`. Public paths use a bounded ASCII path format.
Private routes, preview requests, and paths outside that format use their route
template. For `/_image`, the asset field is a fixed public identifier for the
three known legacy targets. No raw query, host, fragment, or request headers
are included in these fields. Firebase Hosting responses served before the
function do not pass through this instrumentation.

When Astro renders the missing-page UI for a failed request, the original
middleware pass owns the status, request ID, span, log, metric, and HTTP
BizEvent. The nested render does not create a second request record. During
release verification, request a unique missing public slug and compare its
`X-Request-ID` in the 404 span, log, and BizEvent. Compare Cloud Run request
logs with the sampled trace view when measuring total inbound 404s.
