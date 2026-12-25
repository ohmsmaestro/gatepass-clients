import { defineConfig, mergeConfig } from "vite";
import baseConfig from "./vite.config";

/**
 * Integration walk against a local platform from a port other than 3000.
 *
 *   VITE_DESIGN_PREVIEW=false VITE_API_URL=/api/v1 \
 *     pnpm --filter estate-web exec vite --config vite.integration.config.ts --port 3210
 *
 * The local platform only allows the `http://localhost:3000` origin, so the
 * API is proxied here: the browser talks to its own origin (session cookies
 * stay same-origin) and the `Origin` header is dropped on the way, which
 * makes the call a plain same-origin request for the platform.
 */
const API_PROXY_TARGET =
  process.env.API_PROXY_TARGET ?? "http://localhost:8080";

export default mergeConfig(
  baseConfig,
  defineConfig({
    server: {
      proxy: {
        "/api": {
          target: API_PROXY_TARGET,
          changeOrigin: true,
          configure: (proxy) => {
            proxy.on("proxyReq", (proxyRequest) => {
              proxyRequest.removeHeader("origin");
            });
          },
        },
      },
    },
  }),
);
