import type { APIRoute } from "astro";
import { handleCmsApi } from "../../../server/api.ts";
import { recordArticleRead } from "../../../server/reader-analytics.ts";
export function getStaticPaths() {
  return [];
}
const handle: APIRoute = ({ request, params }) =>
  handleCmsApi(request, params.path ?? "");
export const GET = handle;
export const POST: APIRoute = (context) =>
  context.params.path === "reader-event"
    ? recordArticleRead(context.request)
    : handle(context);
export const PUT = handle;
export const DELETE = handle;
