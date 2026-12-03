import { handleR2Request } from "../../worker/api-handler.js";

export async function onRequest(context) {
  const p = context.params?.path;
  const key = Array.isArray(p) ? p.join("/") : String(p || "");
  return handleR2Request(context.request, context.env, key, context);
}
