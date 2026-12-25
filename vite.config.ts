import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { readHeaders } from './alat/headers/headers.ts'
import offlineConfig from './alat/offline/config.json' with { type: 'json' }
import { offline } from './alat/offline/plugin.ts'

// https://vite.dev/config/
// `vite preview` sends the production headers (CSP, noindex) so e2e runs see
// what nginx serves; `vite dev` stays without CSP for HMR.
export default defineConfig({
  plugins: [react(), offline(offlineConfig)],
  preview: { headers: readHeaders('deploy/headers.conf') },
})
