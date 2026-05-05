/// <reference types="vite/client" />

// Vite polyfills process.env at build time; declare it so TypeScript is happy
// when transitively importing shared constants that reference process.env.
declare const process: {
  env: Record<string, string | undefined>;
};
