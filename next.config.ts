import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // When this was built, for the footer's "Updated". (The page itself is made
  // again once a day for the download count, which is no update.)
  env: { BUILT: new Date().toISOString() },
  images: {
    // The screenshots need 90: the usual 75 softens small text.
    qualities: [90],
  },
};

export default nextConfig;
