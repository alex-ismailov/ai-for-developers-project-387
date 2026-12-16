// The web server's time seam, mirroring the API's `get_now`/`NOW_OVERRIDE`
// (spec #12). Playwright pins the API clock and the browser clock; the web
// server needs the same override for server-rendered start validation. In the
// browser `process.env.NOW_OVERRIDE` is undefined, so this falls back to the
// (possibly Playwright-pinned) browser clock.
export const getNow = (): Date => {
  const override = process.env.NOW_OVERRIDE;
  if (override) {
    const date = new Date(override);
    if (!Number.isNaN(date.getTime())) {
      return date;
    }
  }
  return new Date();
};
