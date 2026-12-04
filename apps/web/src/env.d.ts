interface ImportMetaEnv {
  /** URL API Elysia yang dipanggil browser, mis. https://api.taichankating.id */
  readonly PUBLIC_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
