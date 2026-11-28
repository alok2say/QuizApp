import { isValidCode, normalizeCode } from './codes'

export const MAX_IMPORT_ROWS = 2000

type Row = { code: string; password: string; line: number }
type Invalid = { line: number; reason: string }

// Parses a "code,password" CSV as Excel saves it (BOM, CRLF, blank lines).
// No quoting support: a password containing a comma is a 3-column row.
export function parseCodesCsv(text: string): { rows: Row[]; invalid: Invalid[] } {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/)
  const header = lines[0]?.split(',').map((cell) => cell.trim().toLowerCase())
  if (header?.join(',') !== 'code,password') return { rows: [], invalid: [{ line: 1, reason: 'Header must be code,password' }] }

  // line numbers are 1-based and count the header, so they match the file
  const data = lines.map((content, index) => ({ content, line: index + 1 })).slice(1).filter(({ content }) => content.trim())
  if (data.length > MAX_IMPORT_ROWS) return { rows: [], invalid: [{ line: 0, reason: `More than ${MAX_IMPORT_ROWS} rows` }] }

  const rows: Row[] = []
  const invalid: Invalid[] = []
  for (const { content, line } of data) {
    const cells = content.split(',').map((cell) => cell.trim())
    const reason =
      cells.length !== 2
        ? 'Expected 2 columns'
        : !cells[0]
          ? 'Missing code'
          : cells[0].includes('@')
            ? "Code can't contain @"
            : !isValidCode(cells[0])
              ? 'Code has spaces or is too long'
              : !cells[1]
                ? 'Missing password'
                : null
    if (reason) invalid.push({ line, reason })
    else rows.push({ code: normalizeCode(cells[0]), password: cells[1], line })
  }
  return { rows, invalid }
}
