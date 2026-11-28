import { describe, expect, test } from 'vitest'
import { parseCodesCsv } from './csv'

describe('parseCodesCsv', () => {
  test('handles an Excel export: BOM, CRLF, header case, blank lines', () => {
    expect(parseCodesCsv('﻿Code,Password\r\nabc,pw1\r\n\r\n')).toEqual({
      rows: [{ code: 'ABC', password: 'pw1', line: 2 }],
      invalid: [],
    })
  })

  test('trims cells', () => {
    expect(parseCodesCsv('code,password\n  x1 ,  pw  \n').rows).toEqual([{ code: 'X1', password: 'pw', line: 2 }])
  })

  test('needs the header', () => {
    expect(parseCodesCsv('abc,pw1\n')).toEqual({ rows: [], invalid: [{ line: 1, reason: 'Header must be code,password' }] })
  })

  test('reports bad rows by line and keeps the good ones', () => {
    const result = parseCodesCsv('code,password\nx@y,pw\nabc,\ngood,pw\na,b,c\n')
    expect(result.rows).toEqual([{ code: 'GOOD', password: 'pw', line: 4 }])
    expect(result.invalid).toEqual([
      { line: 2, reason: "Code can't contain @" },
      { line: 3, reason: 'Missing password' },
      { line: 5, reason: 'Expected 2 columns' },
    ])
  })

  test('refuses more than 2000 rows', () => {
    const csv = ['code,password', ...Array.from({ length: 2001 }, (_, i) => `C${i},pw`)].join('\n')
    expect(parseCodesCsv(csv)).toEqual({ rows: [], invalid: [{ line: 0, reason: 'More than 2000 rows' }] })
  })
})
