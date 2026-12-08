const CANON = "bigmathfr.com";
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname !== CANON) {
      url.hostname = CANON; url.protocol = "https:"; url.port = "";
      return Response.redirect(url.toString(), 301);
    }
    return env.ASSETS.fetch(request);
  },
};
