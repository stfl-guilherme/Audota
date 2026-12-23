/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 'local' (padrão, protótipo com localStorage) ou 'api' (sistema real com o Django) */
  readonly VITE_DATA_SOURCE?: 'local' | 'api'
  readonly VITE_API_PROXY?: string
}
