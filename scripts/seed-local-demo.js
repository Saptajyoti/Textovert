const { createClient } = require('@supabase/supabase-js')
const { readLocalSupabaseStatus } = require('./local-supabase')

const DEMO_EMAIL = 'demo@localhost.test'
const DEMO_PASSWORD = 'TextovertDemoLocal26!'
const DEMO_USERNAME = 'textovert_demo'

async function findDemoUser(admin) {
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw new Error(`Could not check for the local demo user: ${error.message}`)

    const user = data.users.find((candidate) => candidate.email?.toLowerCase() === DEMO_EMAIL)
    if (user || data.users.length < 1000) return user || null
  }
}

async function seedDemoUser() {
  const local = readLocalSupabaseStatus()
  const supabase = createClient(local.url, local.serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  let user = await findDemoUser(supabase)
  if (user) {
    const { data, error } = await supabase.auth.admin.updateUserById(user.id, {
      password: DEMO_PASSWORD,
      email_confirm: true,
      user_metadata: { username: DEMO_USERNAME },
    })
    if (error) throw new Error(`Could not update the local demo user: ${error.message}`)
    user = data.user
  } else {
    const { data, error } = await supabase.auth.admin.createUser({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      email_confirm: true,
      user_metadata: { username: DEMO_USERNAME },
    })
    if (error) throw new Error(`Could not create the local demo user: ${error.message}`)
    user = data.user
  }

  const { error: profileError } = await supabase
    .from('profiles')
    .upsert(
      { id: user.id, username: DEMO_USERNAME, display_name: 'Textovert Demo' },
      { onConflict: 'id' },
    )
  if (profileError) {
    throw new Error(`Could not create the demo profile. Apply local migrations first. ${profileError.message}`)
  }

  console.info('Local demo account is ready.')
  console.info(`Email: ${DEMO_EMAIL}`)
  console.info(`Password: ${DEMO_PASSWORD}`)
}

seedDemoUser().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
