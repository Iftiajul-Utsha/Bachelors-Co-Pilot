// Writes .env.local for the Vite app from the running LOCAL Supabase stack.
// Usage: pnpm db:env   (run after `pnpm db:start`)
// Only the publishable/anon key is written; the browser never gets a secret key.
import { execSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const raw = execSync('pnpm exec supabase status -o json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
const status = JSON.parse(raw.slice(raw.indexOf('{')))

const url = status.API_URL
const key = status.PUBLISHABLE_KEY ?? status.ANON_KEY
if (!url || !key) {
  console.error('Could not read API_URL / PUBLISHABLE_KEY from `supabase status`. Is the stack running?')
  process.exit(1)
}

writeFileSync(
  '.env.local',
  `# Local development only (written by scripts/write-env.mjs). Never commit.\nVITE_SUPABASE_URL=${url}\nVITE_SUPABASE_PUBLISHABLE_KEY=${key}\n`,
)
console.log(`Wrote .env.local for ${url}`)
