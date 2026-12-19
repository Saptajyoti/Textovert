const { copyFileSync, mkdirSync, readdirSync } = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..')
const sourceDirectory = path.join(root, 'database', 'migrations')
const targetDirectory = path.join(root, 'supabase', 'migrations')
const migrationFiles = readdirSync(sourceDirectory)
  .filter((name) => /^\d+_.+\.sql$/.test(name))
  .sort()

if (migrationFiles.length === 0) {
  throw new Error('No numbered SQL migrations were found in database/migrations.')
}

mkdirSync(targetDirectory, { recursive: true })
for (const name of migrationFiles) {
  copyFileSync(path.join(sourceDirectory, name), path.join(targetDirectory, name))
}

console.info(`Prepared ${migrationFiles.length} local Supabase migrations.`)
