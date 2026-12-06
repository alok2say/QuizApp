import type { Migration } from './migrations.ts'

type Client = { query(sql: string, params?: unknown[]): Promise<{ rows: { id: string }[] }>; release(): void }
export type MigrationPool = { connect(): Promise<Client> }

// one fixed number, so two migrate runs at once wait for each other
const LOCK = 727_455_001

// Applies pending migrations in order, each in its own transaction.
// Returns the ids it applied.
export async function runMigrations(pool: MigrationPool, migrations: Migration[]): Promise<string[]> {
  const client = await pool.connect()
  try {
    await client.query(`select pg_advisory_lock(${LOCK})`)
    try {
      await client.query('create schema if not exists analytics')
      await client.query(
        'create table if not exists analytics.schema_migrations (id text primary key, applied_at timestamptz not null default now())',
      )
      const { rows } = await client.query('select id from analytics.schema_migrations')
      const done = new Set(rows.map((r) => r.id))
      const applied: string[] = []

      for (const migration of migrations) {
        if (done.has(migration.id)) continue
        try {
          await client.query('begin')
          await client.query(migration.sql)
          await client.query('insert into analytics.schema_migrations (id) values ($1)', [migration.id])
          await client.query('commit')
          applied.push(migration.id)
        } catch (error) {
          await client.query('rollback')
          throw new Error(`Migration ${migration.id} failed: ${error instanceof Error ? error.message : String(error)}`)
        }
      }
      return applied
    } finally {
      await client.query(`select pg_advisory_unlock(${LOCK})`)
    }
  } finally {
    client.release()
  }
}
