import { afterAll, describe, expect, test } from 'vitest'
import pg from 'pg'
import { runMigrations } from './migrate.ts'
import { MIGRATIONS } from './migrations.ts'
import { postgresDestination } from '../destinations/postgres.ts'

// Runs only against a database you name on purpose; npm test never touches real data
const url = process.env.ANALYTICS_TEST_DATABASE_URL
const APP = 'analytics-integration-test'

describe.skipIf(!url)('postgres (integration)', () => {
  const pool = new pg.Pool({ connectionString: url, max: 2 })
  afterAll(async () => {
    await pool.query('delete from analytics.events where app = $1', [APP])
    await pool.end()
  })

  test('migrate twice, insert, re-insert the same id: one row', async () => {
    await runMigrations(pool, MIGRATIONS)
    expect(await runMigrations(pool, MIGRATIONS)).toEqual([])
    const id = crypto.randomUUID()
    const event = {
      id, app: APP, name: 'quiz_submitted', userId: 'u1', anonymousId: null, sessionId: null,
      occurredAt: new Date(), path: null, device: null, props: { score: 7 },
    }
    const destination = postgresDestination({ pool })
    await destination.send([event])
    await destination.send([event])
    const { rows } = await pool.query('select props from analytics.events where id = $1', [id])
    expect(rows).toEqual([{ props: { score: 7 } }])
  })
})
