
export default {
  async fetch(
    request: Request,
    env: {
      ASSETS: {
        fetch: (request: Request) => Promise<Response>;
      };
    }
  ): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/")) {
      return new Response("API migration is not configured yet", {
        status: 503,
      });
    }

    return env.ASSETS.fetch(request);
  },
};
