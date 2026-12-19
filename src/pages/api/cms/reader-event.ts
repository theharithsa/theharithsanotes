import type { APIRoute } from "astro";
import { recordArticleRead } from "../../../server/reader-analytics.ts";

export function getStaticPaths() {
  return [];
}

export const POST: APIRoute = ({ request }) => recordArticleRead(request);
