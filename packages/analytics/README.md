# @alok2say/analytics

Small, pluggable event analytics for our apps. Design:
`docs/ANALYTICS_FRAMEWORK.md` in the quiz app repo.

## Boundary (keep it pluggable)

- Imports only its own files, `node:` built-ins and the dependencies in this
  `package.json`. Never anything from a host app (`@/…`, `../../src`).
  `src/boundary.test.ts` and an ESLint rule in the host repo enforce it.
- Everything public is exported from `src/index.ts`.
- Shipped as TypeScript source for now; the host app compiles it
  (`transpilePackages` in `next.config.ts`). A build step comes when it is
  published.

## Commands

From the repo root:

- `npm test -w @alok2say/analytics`
- `npm run typecheck -w @alok2say/analytics`

Moving it to its own repo later is a straight copy of this folder.
