import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // When this was built, for the footer's "Updated". (The page itself is made
  // again once a day for the download count, which is no update.)
  env: { BUILT: new Date().toISOString() },
  images: {
    // The screenshots need 90: the usual 75 softens small text.
    qualities: [90],
  },
  // Whoever reloads the page has the film that opens it already. They would
  // have to ask first whether that is still the one, though, and with a line
  // that drops out just then the page opens without it. So it can be used as it
  // is for an hour. (A new film under an old name takes that long to reach
  // whoever was here just before.)
  headers: async () => [
    { source: "/intro/:file", headers: [{ key: "Cache-Control", value: "public, max-age=3600" }] },
  ],
};

export default nextConfig;
