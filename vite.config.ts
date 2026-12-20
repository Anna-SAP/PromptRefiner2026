import { type Plugin, defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { ENGINES, ENGINE_INFO } from './shared/engines';

/**
 * Browser-only build: adds a Content-Security-Policy to index.html.
 *
 * In that build the user's API keys live in the page, so the page is locked
 * down: it may load code only from itself and may open network connections
 * only to the APIs of the three engines. Even a compromised dependency could
 * not send a key anywhere else.
 */
function contentSecurityPolicy(apiOrigins: string[]): Plugin {
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    `connect-src ${apiOrigins.join(' ')}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
  return {
    name: 'prompt-refiner:csp',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' },
    ],
  };
}

/**
 * Records when the bundle was built, in index.html as well as in the app, so
 * a deployment can be checked without running any JavaScript:
 *   curl -s <site> | grep build-time
 */
function buildTimeMeta(buildTime: string): Plugin {
  return {
    name: 'prompt-refiner:build-time',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'build-time', content: buildTime }, injectTo: 'head' }],
  };
}

// During development the Express server in server/index.ts mounts Vite as
// middleware, so there is no separate dev-server port or proxy to configure.
export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const directMode = env.VITE_DIRECT_API === 'true';
  // The same variables, and the same defaults, as src/lib/mode.ts: the page can
  // reach exactly the hosts it sends each engine's requests to.
  const apiOrigins = ENGINES.map(
    (engine) => new URL(env[`VITE_${ENGINE_INFO[engine].baseUrlEnv}`]?.trim() || ENGINE_INFO[engine].baseUrl).origin,
  );
  // Taken once, when `vite build` runs: on GitHub Actions that is the moment
  // the deployment is built. An ISO string is always UTC, so the value means
  // the same thing whatever time zone the build machine is in.
  const buildTime = command === 'build' ? new Date().toISOString() : null;

  return {
    define: { __BUILD_TIME__: JSON.stringify(buildTime) },
    plugins: [
      react(),
      tailwindcss(),
      ...(buildTime ? [buildTimeMeta(buildTime)] : []),
      ...(directMode ? [contentSecurityPolicy([...new Set(apiOrigins)])] : []),
    ],
    build: {
      target: 'es2022',
      outDir: 'dist',
    },
  };
});
