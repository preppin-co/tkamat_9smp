/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_USE_MOCK_GAS?: string;
  readonly VITE_GAS_WEBAPP_URL?: string;
  readonly VITE_GAS_API_SECRET?: string;
  readonly VITE_BASE_PATH?: string;
  readonly VITE_USE_HASH_ROUTER?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
