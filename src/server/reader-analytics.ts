import { randomUUID } from "node:crypto";
import { z } from "zod";
import { namespace, origin } from "./config.ts";

const eventBody = z.strictObject({
  slug: z
    .string()
    .max(180)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  duration: z.number().int().min(1000).max(1_800_000),
  visitId: z.uuidv4(),
});

const eventsPerMinute = 120;
let minute = -1;
let accepted = 0;

export async function recordArticleRead(request: Request): Promise<Response> {
  if (namespace !== "live") return new Response(null, { status: 404 });
  if (
    request.headers.get("origin") !== origin ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return new Response(null, { status: 403 });

  const length = Number(request.headers.get("content-length"));
  if (
    !Number.isInteger(length) ||
    length < 1 ||
    length > 512 ||
    request.headers.get("content-type") !== "application/json" ||
    new URL(request.url).search
  )
    return new Response(null, { status: 400 });

  const body = await request.json().catch(() => null);
  const reading = eventBody.safeParse(body);
  if (!reading.success) return new Response(null, { status: 400 });

  const now = Math.floor(Date.now() / 60_000);
  if (minute !== now) {
    minute = now;
    accepted = 0;
  }
  if (accepted >= eventsPerMinute) return new Response(null, { status: 429 });

  const token = process.env.DYNATRACE_INGEST_TOKEN;
  if (!token) return new Response(null, { status: 503 });
  accepted++;
  const { slug, duration, visitId } = reading.data;
  try {
    const receipt = await fetch(
      "https://indiacs.live.dynatrace.com/api/v2/bizevents/ingest",
      {
        method: "POST",
        redirect: "error",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        signal: AbortSignal.timeout(2500),
        body: JSON.stringify([
          {
            "event.id": randomUUID(),
            "event.type": "content.read_time",
            "event.provider": "harithsa-notes.reader",
            "event.authority": "browser-observed",
            "deployment.environment.name": "live",
            "content.section": "blogs",
            "content.slug": slug,
            "content.read_time_ms": duration,
            "content.view_id": visitId,
          },
        ]),
      },
    );
    if (receipt.status === 202) return new Response(null, { status: 204 });
  } catch {
    /* A failed analytics delivery has no effect on the article. */
  }
  return new Response(null, { status: 502 });
}
