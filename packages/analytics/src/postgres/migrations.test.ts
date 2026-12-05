import { describe, expect, test } from 'vitest'
import { MIGRATIONS } from './migrations.ts'

describe('MIGRATIONS', () => {
  test('ids are unique, numbered and in order', () => {
    const ids = MIGRATIONS.map((m) => m.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.every((id) => /^\d{3}_[a-z_]+$/.test(id))).toBe(true)
    expect([...ids].sort()).toEqual(ids)
  })

  test('everything lives in the analytics schema, never public', () => {
    for (const m of MIGRATIONS) {
      expect(m.sql).not.toMatch(/\bpublic\./i)
      for (const [, name] of m.sql.matchAll(/create (?:table|index)[^;]*? on ([\w.]+)|create table (?:if not exists )?([\w.]+)/gi)) {
        if (name) expect(name.startsWith('analytics.')).toBe(true)
      }
    }
  })

  test('001 creates events and identities', () => {
    expect(MIGRATIONS[0].sql).toMatch(/create table analytics\.events/)
    expect(MIGRATIONS[0].sql).toMatch(/create table analytics\.identities/)
  })
})
