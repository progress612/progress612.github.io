import { handleApiRequest } from "../../worker/api-handler.js";

export async function onRequest(context) {
  return handleApiRequest(context.request, context.env);
}
