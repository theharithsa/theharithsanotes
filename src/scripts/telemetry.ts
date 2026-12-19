type Consent = "cookieless" | "granted" | "denied";
type EventFields = Record<string, string | number | boolean>;
interface RumAgent {
  reportCustomError?: (key: string, message: string) => void;
  disableSessionReplay?: () => void;
  disable?: () => void;
  enable?: () => void;
  isEnabled?: () => boolean;
}
declare global {
  interface Window {
    dtrum?: RumAgent;
    dynatrace?: {
      sendBizEvent(type: string, fields: EventFields): void;
    };
    dataLayer?: unknown[];
    "ga-disable-G-VZF9P08XB9"?: boolean;
  }
}

const consentKey = "harithsa.analytics.v1";
const measurementId = "G-VZF9P08XB9";
const publicHost = ["theharithsanotes.com", "theharithsa.com"].includes(
  location.hostname,
);
const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
const enabled =
  (publicHost ||
    (local && import.meta.env.PUBLIC_ENABLE_LOCAL_TELEMETRY === "true")) &&
  !/^\/(?:admin|people-and-journal|account|search)(?:\/|$)/.test(
    location.pathname,
  ) &&
  !new URLSearchParams(location.search).has("preview");

let current: Consent = "cookieless";
let googleStarted = false;
let rumStarted = false;
let stopReading: (() => void) | undefined;

function safeFailure(
  code: "ANALYTICS_INIT_FAILED" | "CLIENT_RUNTIME_ERROR",
): void {
  if (!enabled || current !== "granted") return;
  try {
    window.dtrum?.reportCustomError?.(code, code);
  } catch {
    /* Monitoring must never interrupt reading. */
  }
}

export function emitReaderEvent(
  type: "content.viewed" | "content.read_completed" | "content.search_query",
  fields: EventFields,
): boolean {
  if (!enabled || current !== "granted" || !window.dynatrace?.sendBizEvent)
    return false;
  try {
    window.dynatrace.sendBizEvent(type, {
      ...fields,
      "event.provider": "harithsa-notes.reader",
      "event.authority": "browser-observed",
    });
    return true;
  } catch {
    return false;
  }
}

// The Google tag consumes gtag's arguments objects from the existing dataLayer.
function googleTag(..._command: unknown[]): void {
  (window.dataLayer ??= []).push(arguments);
}

function googleConsent() {
  return {
    analytics_storage: current === "granted" ? "granted" : "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  };
}

function startGoogle(): void {
  window["ga-disable-G-VZF9P08XB9"] = false;
  if (googleStarted) {
    googleTag("consent", "update", googleConsent());
    return;
  }
  googleStarted = true;
  googleTag("consent", "default", googleConsent());
  googleTag("js", new Date());
  googleTag("config", measurementId, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    page_location: location.origin + location.pathname,
    page_referrer: document.referrer ? new URL(document.referrer).origin : "",
  });
  googleTag("event", "page_view", { page_title: document.title });
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://www.googletagmanager.com/gtag/js?id=" + measurementId;
  script.referrerPolicy = "no-referrer";
  document.head.append(script);
}

function startRum(): void {
  if (current !== "granted") return;
  if (rumStarted) {
    if (window.dtrum?.isEnabled?.() === false) window.dtrum.enable?.();
    return;
  }
  rumStarted = true;
  const script = document.createElement("script");
  script.src =
    "https://js-cdn.dynatrace.com/jstag/18b1df4492a/bf12470wrz/95689bd753f916a6_complete.js";
  script.crossOrigin = "anonymous";
  script.id = "dynatrace-rum";
  script.addEventListener("load", () => {
    if (current !== "granted") return;
    window.dtrum?.disableSessionReplay?.();
    if (window.dtrum?.isEnabled?.() === false) window.dtrum.enable?.();
    const slug = document.querySelector<HTMLElement>("[data-reader-article]")
      ?.dataset.readerArticle;
    if (slug && /^[a-z0-9-]{1,180}$/.test(slug))
      emitReaderEvent("content.viewed", {
        "content.section": "blogs",
        "content.slug": slug,
      });
  });
  document.head.append(script);
}

function observeReading(): (() => void) | undefined {
  const body = document.querySelector("[data-article-reading-body]");
  const end = document.querySelector<HTMLElement>("[data-reader-article]");
  const slug = end?.dataset.readerArticle;
  if (
    !body ||
    !end ||
    !slug ||
    !/^[a-z0-9-]{1,180}$/.test(slug) ||
    !("IntersectionObserver" in window)
  )
    return;
  const visitId = crypto.randomUUID();
  let bodyVisible = false;
  let endVisible = false;
  let readerCompleted = false;
  let completionTimer: ReturnType<typeof setTimeout> | undefined;
  let startedAt: number | undefined;
  let pendingMs = 0;
  let totalMs = 0;

  const pause = (now: number) => {
    if (startedAt === undefined) return;
    const elapsed = Math.max(0, now - startedAt);
    pendingMs += elapsed;
    totalMs += elapsed;
    startedAt = undefined;
  };

  const report = () => {
    const duration = Math.min(1_800_000, Math.floor(pendingMs));
    if (current === "denied" || duration < 1000) return;
    pendingMs = 0;
    googleTag("event", "article_read_time", {
      article_slug: slug.slice(0, 100),
      article_read_time_ms: duration,
    });
    void fetch("/api/cms/reader-event", {
      method: "POST",
      credentials: "omit",
      referrerPolicy: "origin",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, duration, visitId }),
    }).catch(() => {
      /* Reading analytics does not block navigation. */
    });
  };

  const update = (now: number) => {
    const visible = document.visibilityState === "visible";
    if (visible && bodyVisible) startedAt ??= now;
    else pause(now);
    clearTimeout(completionTimer);
    if (!visible || !endVisible || readerCompleted || current !== "granted")
      return;
    const observed =
      totalMs + (startedAt === undefined ? 0 : Math.max(0, now - startedAt));
    if (observed >= 10_000) {
      readerCompleted = emitReaderEvent("content.read_completed", {
        "content.section": "blogs",
        "content.slug": slug,
      });
    } else if (startedAt !== undefined) {
      completionTimer = setTimeout(
        () => update(performance.now()),
        10_000 - observed,
      );
    }
  };
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.target === body) bodyVisible = entry.isIntersecting;
      if (entry.target === end) endVisible = entry.isIntersecting;
    }
    update(performance.now());
  });
  const visibilityChanged = () => {
    const visibility = performance.getEntriesByType("visibility-state").at(-1);
    update(
      visibility?.name === document.visibilityState
        ? visibility.startTime
        : performance.now(),
    );
    if (document.visibilityState === "hidden") report();
  };
  const pageHidden = () => {
    clearTimeout(completionTimer);
    pause(performance.now());
    report();
  };
  const pageRestored = () => update(performance.now());
  observer.observe(body);
  observer.observe(end);
  document.addEventListener("visibilitychange", visibilityChanged);
  window.addEventListener("pagehide", pageHidden);
  window.addEventListener("pageshow", pageRestored);
  return () => {
    clearTimeout(completionTimer);
    observer.disconnect();
    document.removeEventListener("visibilitychange", visibilityChanged);
    window.removeEventListener("pagehide", pageHidden);
    window.removeEventListener("pageshow", pageRestored);
  };
}

function start(): void {
  if (!enabled || current === "denied") return;
  startGoogle();
  stopReading ??= observeReading();
  startRum();
}

function readStoredConsent(): Consent | undefined {
  try {
    const value = localStorage.getItem(consentKey);
    if (value === "cookieless" || value === "granted" || value === "denied")
      return value;
  } catch {
    /* The browser may disable storage. */
  }
}

function applyChoice(choice: Consent, saved: boolean): void {
  const previous = current;
  current = choice;
  if (!enabled || current === previous) return;
  if (current === "denied") {
    stopReading?.();
    stopReading = undefined;
    window["ga-disable-G-VZF9P08XB9"] = true;
  }
  if (previous === "granted" && current !== "granted")
    window.dtrum?.disable?.();
  if (googleStarted && current !== "granted")
    googleTag("consent", "update", googleConsent());
  if (
    saved &&
    (current === "denied" || previous === "granted" || previous === "denied")
  )
    location.reload();
  else start();
}

window.addEventListener("storage", (event) => {
  if (event.key !== consentKey && event.key !== null) return;
  applyChoice(readStoredConsent() ?? "cookieless", true);
});
window.addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  const choice = readStoredConsent();
  if (choice) applyChoice(choice, true);
});

document.addEventListener("DOMContentLoaded", () => {
  const banner = document.querySelector<HTMLElement>(".consent-banner");
  current = readStoredConsent() ?? "cookieless";
  start();
  document
    .querySelectorAll<HTMLButtonElement>("[data-consent]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        const choice = button.dataset.consent;
        if (
          choice !== "denied" &&
          choice !== "granted" &&
          choice !== "cookieless"
        )
          return;
        let saved = false;
        try {
          localStorage.setItem(consentKey, choice);
          saved = true;
        } catch {
          /* Respect the choice for this page when storage is blocked. */
        }
        if (banner) banner.hidden = true;
        applyChoice(choice, saved);
      });
    });
  document.querySelectorAll("[data-privacy-settings]").forEach((button) =>
    button.addEventListener("click", () => {
      if (banner) {
        banner.hidden = false;
        banner.querySelector<HTMLButtonElement>("button")?.focus();
      }
    }),
  );
});
window.addEventListener("error", () => safeFailure("CLIENT_RUNTIME_ERROR"));
window.addEventListener("unhandledrejection", () =>
  safeFailure("CLIENT_RUNTIME_ERROR"),
);
