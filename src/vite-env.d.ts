/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_PROJECT_ID: string
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string
  readonly VITE_SUPABASE_URL: string
  readonly VITE_GEMINI_API_KEY: string
  readonly VITE_HF_SURFACE_SCRATCH_KEY?: string
  readonly VITE_HF_CRACK_CONCRETE_KEY?: string
  readonly VITE_HF_TEXTILE_FABRIC_KEY?: string
  readonly VITE_HF_PCB_BOARD_KEY?: string
  readonly VITE_HF_GLASS_BOTTLE_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
