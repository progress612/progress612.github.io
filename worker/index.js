import { handleApiRequest, handleR2Request } from "./api-handler.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname.startsWith("/api/")) {
      return handleApiRequest(request, env);
    }

    if (pathname.startsWith("/r2/")) {
      return handleR2Request(request, env, pathname.slice(4), ctx);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    const upstream = new URL(pathname + url.search, "https://progress-website.pages.dev");
    return fetch(
      new Request(upstream.toString(), {
        method: request.method,
        headers: request.headers,
      })
    );
  },
};
