import { describe, expect, test, vi } from 'vitest'
import { runCli } from './cli.ts'

describe('runCli', () => {
  test('no command or help: prints usage, exit 0', async () => {
    const log = vi.fn()
    expect(await runCli([], log)).toBe(0)
    expect(await runCli(['help'], log)).toBe(0)
    expect(log.mock.calls[0][0]).toMatch(/npx analytics <command>[\s\S]*migrate/)
  })
  test('unknown command: prints usage, exit 1', async () => {
    expect(await runCli(['migrat'], vi.fn())).toBe(1)
  })
})
