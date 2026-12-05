import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { readHeaders } from './alat/headers/headers.ts'

// https://vite.dev/config/
// `vite preview` sends the production headers (CSP, noindex) so e2e runs see
// what nginx serves; `vite dev` stays without CSP for HMR.
export default defineConfig({
  plugins: [react()],
  preview: { headers: readHeaders('deploy/headers.conf') },
})
