import { describe, expect, test, vi } from 'vitest'
import { runMigrations, type MigrationPool } from './migrate.ts'

function fakePool(applied: string[], failOn?: string) {
  const queries: string[] = []
  const release = vi.fn()
  const client = {
    query: vi.fn(async (sql: string) => {
      queries.push(sql)
      if (failOn && sql.includes(failOn)) throw new Error('boom')
      if (/select id from analytics\.schema_migrations/.test(sql)) return { rows: applied.map((id) => ({ id })) }
      return { rows: [] }
    }),
    release,
  }
  return { pool: { connect: async () => client } as unknown as MigrationPool, queries, release }
}

const migrations = [
  { id: '001_init', sql: 'create table analytics.a (x int);' },
  { id: '002_more', sql: 'create table analytics.b (x int);' },
]

describe('runMigrations', () => {
  test('applies pending migrations in order, each in a transaction, under a lock', async () => {
    const { pool, queries, release } = fakePool([])
    expect(await runMigrations(pool, migrations)).toEqual(['001_init', '002_more'])
    const joined = queries.join('\n')
    expect(queries[0]).toMatch(/pg_advisory_lock/)
    expect(joined).toMatch(/create schema if not exists analytics/)
    expect(joined).toMatch(/create table if not exists analytics\.schema_migrations/)
    expect(joined.indexOf('analytics.a')).toBeLessThan(joined.indexOf('analytics.b'))
    expect(queries.filter((q) => q === 'begin')).toHaveLength(2)
    expect(queries.filter((q) => q === 'commit')).toHaveLength(2)
    expect(queries.at(-1)).toMatch(/pg_advisory_unlock/)
    expect(release).toHaveBeenCalled()
  })

  test('skips migrations already applied', async () => {
    const { pool, queries } = fakePool(['001_init'])
    expect(await runMigrations(pool, migrations)).toEqual(['002_more'])
    expect(queries.join('\n')).not.toMatch(/analytics\.a /)
  })

  test('nothing pending: applies nothing', async () => {
    const { pool } = fakePool(['001_init', '002_more'])
    expect(await runMigrations(pool, migrations)).toEqual([])
  })

  test('a failing migration is rolled back, the error is raised, the lock released', async () => {
    const { pool, queries, release } = fakePool([], 'analytics.b')
    await expect(runMigrations(pool, migrations)).rejects.toThrow(/002_more.*boom/)
    expect(queries).toContain('rollback')
    expect(queries.at(-1)).toMatch(/pg_advisory_unlock/)
    expect(release).toHaveBeenCalled()
  })
})
