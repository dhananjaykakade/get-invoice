import { fileURLToPath } from "node:url";

/** @type {import("next").NextConfig} */
const config = {
  outputFileTracingRoot: fileURLToPath(new URL(".", import.meta.url)),
  images: { unoptimized: true },
  devIndicators: false,
};

export default config;
