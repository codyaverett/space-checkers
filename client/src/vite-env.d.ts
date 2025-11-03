/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SPACETIME_URI: string
  readonly VITE_MODULE_NAME: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
