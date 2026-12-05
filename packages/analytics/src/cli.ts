import { createPool } from './postgres/pool.ts'
import { runMigrations } from './postgres/migrate.ts'
import { MIGRATIONS } from './postgres/migrations.ts'

const HELP = `Usage: npx analytics <command>

Commands:
  migrate   Create or update the analytics schema and tables
            (uses ANALYTICS_DATABASE_URL, or DATABASE_URL)`

export async function runCli(args: string[], log: (line: string) => void = console.log): Promise<number> {
  const [command] = args
  if (command !== 'migrate') {
    log(HELP)
    return command === undefined || command === 'help' || command === '--help' ? 0 : 1
  }

  const pool = createPool()
  try {
    const applied = await runMigrations(pool, MIGRATIONS)
    log(applied.length ? `Applied: ${applied.join(', ')}` : 'Analytics schema is up to date.')
    return 0
  } catch (error) {
    log(`Migration failed: ${error instanceof Error ? error.message : String(error)}`)
    return 1
  } finally {
    await pool.end()
  }
}
