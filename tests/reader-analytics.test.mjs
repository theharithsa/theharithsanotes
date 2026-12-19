import assert from "node:assert/strict";
import { test } from "node:test";

test("reader endpoint validates input and forwards a bounded, anonymous BizEvent", async (t) => {
  const production = "https://theharithsanotes.com";
  const previousNamespace = process.env.CMS_NAMESPACE;
  const previousToken = process.env.DYNATRACE_INGEST_TOKEN;
  process.env.CMS_NAMESPACE = "live";
  process.env.DYNATRACE_INGEST_TOKEN = "mock-reader-token";
  t.after(() => {
    if (previousNamespace === undefined) delete process.env.CMS_NAMESPACE;
    else process.env.CMS_NAMESPACE = previousNamespace;
    if (previousToken === undefined) delete process.env.DYNATRACE_INGEST_TOKEN;
    else process.env.DYNATRACE_INGEST_TOKEN = previousToken;
  });

  const send = t.mock.method(globalThis, "fetch", async () => {
    return new Response(null, { status: 202 });
  });
  const { recordArticleRead } =
    await import("../src/server/reader-analytics.ts");

  const reading = {
    slug: "a-blog-post",
    duration: 3500,
    visitId: "12345678-1234-4567-8765-123456789abc",
  };
  const request = (payload, origin = production) => {
    const body = JSON.stringify(payload);
    return new Request(production + "/api/cms/reader-event", {
      method: "POST",
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        "Content-Length": String(Buffer.byteLength(body)),
      },
      body,
    });
  };

  assert.equal(
    (await recordArticleRead(request(reading, "https://elsewhere.example")))
      .status,
    403,
  );
  assert.equal(
    (await recordArticleRead(request({ ...reading, duration: -1 }))).status,
    400,
  );
  assert.equal(
    (await recordArticleRead(request({ ...reading, slug: "../private" })))
      .status,
    400,
  );
  assert.equal(
    (await recordArticleRead(request({ ...reading, extra: "discard" }))).status,
    400,
  );
  assert.equal(send.mock.callCount(), 0);

  assert.equal((await recordArticleRead(request(reading))).status, 204);
  const [url, options] = send.mock.calls[0].arguments;
  assert.equal(
    url,
    "https://indiacs.live.dynatrace.com/api/v2/bizevents/ingest",
  );
  assert.equal(options.headers.Authorization, "Bearer mock-reader-token");
  const [{ "event.id": eventId, ...event }] = JSON.parse(options.body);
  assert.match(eventId, /^[a-f0-9-]{36}$/);
  assert.deepEqual(event, {
    "event.type": "content.read_time",
    "event.provider": "harithsa-notes.reader",
    "event.authority": "browser-observed",
    "deployment.environment.name": "live",
    "content.section": "blogs",
    "content.slug": "a-blog-post",
    "content.read_time_ms": 3500,
    "content.view_id": reading.visitId,
  });

  send.mock.mockImplementationOnce(
    async () => new Response(null, { status: 500 }),
  );
  assert.equal((await recordArticleRead(request(reading))).status, 502);
});
