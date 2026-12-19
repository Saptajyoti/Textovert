const { execSync } = require('node:child_process')

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])

function assertLocalSupabaseUrl(value) {
  let url
  try {
    url = new URL(value)
  } catch {
    throw new Error('Supabase CLI did not report a valid local API URL.')
  }

  if (url.protocol !== 'http:' || !LOCAL_HOSTS.has(url.hostname)) {
    throw new Error('Refusing to use a non-local Supabase API URL. Start the local Supabase stack first.')
  }

  return url.origin
}

function parseSupabaseStatus(output) {
  const values = {}
  for (const line of output.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?(API_URL|ANON_KEY|SERVICE_ROLE_KEY)=(.*)\s*$/)
    if (!match) continue
    values[match[1]] = match[2].trim().replace(/^["']|["']$/g, '')
  }

  const url = assertLocalSupabaseUrl(values.API_URL || '')
  if (!values.ANON_KEY || !values.SERVICE_ROLE_KEY) {
    throw new Error('Supabase CLI did not provide the local API keys. Run `supabase start` first.')
  }

  return {
    url,
    publishableKey: values.ANON_KEY,
    serviceRoleKey: values.SERVICE_ROLE_KEY,
  }
}

function readLocalSupabaseStatus() {
  let output
  try {
    output = execSync('supabase status --output env', { encoding: 'utf8' })
  } catch {
    throw new Error('Could not read local Supabase status. Install the Supabase CLI and run `supabase start`.')
  }
  return parseSupabaseStatus(output)
}

module.exports = { assertLocalSupabaseUrl, parseSupabaseStatus, readLocalSupabaseStatus }
