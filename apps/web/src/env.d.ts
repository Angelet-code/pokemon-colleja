/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Where the app's logic runs (`lib/backend.ts`): `server` (default) or `browser`. */
  readonly VITE_BACKEND?: 'server' | 'browser';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
