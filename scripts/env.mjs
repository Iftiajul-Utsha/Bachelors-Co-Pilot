// Shared helpers for the database scripts. Never prints keys or passwords.
import { existsSync, readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'

export const LOCAL_ENV = '.env.local'
export const CLOUD_ENV = process.env.CLOUD_ENV_FILE || '.env.cloud.local'

export function readEnv(file) {
  if (!existsSync(file)) return null
  return Object.fromEntries(
    readFileSync(file, 'utf8')
      .split('\n')
      .filter((l) => l.includes('=') && !l.startsWith('#'))
      .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
  )
}

export const isLocalUrl = (url) => /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/.test(url ?? '')

export function stop(message) {
  console.error(message)
  process.exit(1)
}

/** For scripts that write demo or test data: refuse anything but the database on this PC. */
export function requireLocalEnv() {
  const env = readEnv(LOCAL_ENV)
  if (!env) stop(`${LOCAL_ENV} is missing. Run: pnpm db:env`)
  if (!isLocalUrl(env.VITE_SUPABASE_URL)) {
    stop(`Stopped: ${LOCAL_ENV} does not point at this PC. This script creates test data and only runs locally.`)
  }
  return env
}

/** Returns why a key must not be used in the app, or null if it is a browser-safe key. */
export function keyProblem(key) {
  if (key.startsWith('sb_publishable_')) return null
  if (key.startsWith('sb_secret_')) return 'That is a SECRET key. Use the publishable key.'
  const part = key.split('.')[1]
  if (key.startsWith('eyJ') && part) {
    const role = JSON.parse(Buffer.from(part, 'base64url').toString()).role
    return role === 'anon' ? null : `That is a "${role}" key. Use the publishable (anon) key.`
  }
  return 'That does not look like a Supabase publishable key (it starts with sb_publishable_).'
}

/** Terminal questions. Works when typed or piped; `secret` answers are not shown on screen. */
export function createPrompter(input = process.stdin, output = process.stdout) {
  let muted = false
  const screen = new Writable({
    write(chunk, _encoding, done) {
      if (!muted) output.write(chunk)
      done()
    },
  })
  const rl = createInterface({ input, output: screen, terminal: Boolean(input.isTTY) })
  const lines = rl[Symbol.asyncIterator]()
  return {
    async ask(question, { secret = false } = {}) {
      rl.setPrompt(question)
      output.write(question)
      muted = secret
      const { value = '' } = await lines.next()
      muted = false
      if (secret) output.write('\n')
      return value.trim()
    },
    close: () => rl.close(),
  }
}

export function requireCloudEnv() {
  const env = readEnv(CLOUD_ENV)
  if (!env) stop(`${CLOUD_ENV} is missing. Run: pnpm cloud:env`)
  const url = env.VITE_SUPABASE_URL
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) stop(`${CLOUD_ENV} is incomplete. Run: pnpm cloud:env`)
  const problem = keyProblem(key)
  if (problem) stop(`${CLOUD_ENV}: ${problem}`)
  return { url, key }
}
