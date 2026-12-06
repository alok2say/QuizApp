import pg from 'pg'

type Env = Record<string, string | undefined>

// ANALYTICS_DATABASE_URL lets analytics use its own (or a shared) database;
// otherwise it sits in the app's own database
export function resolveConnectionString(env: Env = process.env): string {
  const url = env.ANALYTICS_DATABASE_URL?.trim() || env.DATABASE_URL?.trim()
  if (!url) throw new Error('Analytics needs a database: set ANALYTICS_DATABASE_URL or DATABASE_URL')
  return url
}

// Small on purpose: a hosted Postgres (e.g. Supabase) caps connections, and the app needs most of them.
// Gives up connecting after 2 s and closes idle connections before a pooler
// would cut them.
export function createPool(connectionString = resolveConnectionString()): pg.Pool {
  const pool = new pg.Pool({ connectionString, max: 3, connectionTimeoutMillis: 2000, idleTimeoutMillis: 10_000 })
  // An idle connection dropped by the server is emitted as 'error' on the pool;
  // with no listener Node would crash the whole app. Report it; the pool reconnects.
  pool.on('error', (error) => console.warn(`[analytics] database connection lost: ${error.message}`))
  return pool
}
