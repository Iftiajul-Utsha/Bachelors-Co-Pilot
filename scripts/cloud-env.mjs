// Saves the cloud project's address and publishable key to .env.cloud.local (git-ignored).
// Usage: pnpm cloud:env              asks for both
//        node scripts/cloud-env.mjs --require     only checks the file is there and safe
import { writeFileSync } from 'node:fs'
import { CLOUD_ENV, createPrompter, isLocalUrl, keyProblem, requireCloudEnv, stop } from './env.mjs'

if (process.argv.includes('--require')) {
  requireCloudEnv()
  process.exit(0)
}

console.log('Supabase dashboard > your project > Project Settings > API Keys (and Data API for the URL).\n')
const prompt = createPrompter()
const url = (await prompt.ask('Project URL (https://xxxx.supabase.co): ')).replace(/\/+$/, '')
const key = await prompt.ask('Publishable key (sb_publishable_...): ')
prompt.close()

if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) && !isLocalUrl(url)) {
  stop('That does not look like a project URL. It should be like https://abcdefgh.supabase.co')
}
const problem = keyProblem(key)
if (problem) stop(problem)

writeFileSync(
  CLOUD_ENV,
  `# Supabase Cloud (written by scripts/cloud-env.mjs). Never commit.\nVITE_SUPABASE_URL=${url}\nVITE_SUPABASE_PUBLISHABLE_KEY=${key}\n`,
)
console.log(`\nSaved ${CLOUD_ENV}.`)
