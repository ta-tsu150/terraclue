/// <reference types="vite/client" />

interface ImportMetaEnv {
  /**
   * Maps JavaScript API のキー。`VITE_` で始まる変数はビルド時にバンドルへ埋め込まれるので、
   * 秘密にはならない。守りはキーのリファラー制限・API 制限と、日次クォータで固める。
   */
  readonly VITE_GOOGLE_MAPS_API_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
