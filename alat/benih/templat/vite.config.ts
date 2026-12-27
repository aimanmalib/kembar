import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// `vite preview` sends the headers nginx sends (CSP, noindex), so the browser tests meet the same rules as visitors.
const conf = readFileSync('deploy/headers.conf', 'utf8')
const headers = Object.fromEntries([...conf.matchAll(/^add_header ([\w-]+) "([^"]*)" always;$/gm)].map((m) => [m[1], m[2]]))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  preview: { headers },
})
