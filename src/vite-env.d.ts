/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Public Gumroad checkout links (safe to expose; they are just URLs). */
  readonly VITE_GUMROAD_URL_HOSTED_MONTHLY?: string;
  readonly VITE_GUMROAD_URL_HOSTED_ANNUAL?: string;
  readonly VITE_GUMROAD_URL_HOSTED_LIFETIME?: string;
  readonly VITE_GUMROAD_URL_SOURCE_CODE?: string;
  readonly VITE_GUMROAD_URL_COMPLETE_BUNDLE?: string;
}
