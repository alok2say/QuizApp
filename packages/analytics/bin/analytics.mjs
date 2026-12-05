#!/usr/bin/env node
// `npx analytics migrate`. Runs the TypeScript source directly (Node 23.6+
// strips types); a published version would ship compiled JS instead.
import { existsSync } from 'node:fs'

if (existsSync('.env')) process.loadEnvFile('.env')
const { runCli } = await import('../src/cli.ts')
process.exitCode = await runCli(process.argv.slice(2))
