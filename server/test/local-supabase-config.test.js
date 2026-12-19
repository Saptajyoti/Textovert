const test = require('node:test')
const assert = require('node:assert/strict')
const { assertLocalSupabaseUrl, parseSupabaseStatus } = require('../../scripts/local-supabase')

test('local Supabase configuration accepts loopback API URLs and parses CLI keys', () => {
  const config = parseSupabaseStatus([
    'API_URL="http://127.0.0.1:54321"',
    'ANON_KEY="local-anon-key"',
    'SERVICE_ROLE_KEY="local-service-role-key"',
  ].join('\n'))

  assert.equal(config.url, 'http://127.0.0.1:54321')
  assert.equal(config.publishableKey, 'local-anon-key')
  assert.equal(config.serviceRoleKey, 'local-service-role-key')
})

test('local Supabase configuration rejects hosted API URLs', () => {
  assert.throws(
    () => assertLocalSupabaseUrl('https://project.supabase.co'),
    /Refusing to use a non-local Supabase API URL/,
  )
})

test('local Supabase configuration rejects missing local CLI keys', () => {
  assert.throws(
    () => parseSupabaseStatus('API_URL="http://localhost:54321"'),
    /did not provide the local API keys/,
  )
})
