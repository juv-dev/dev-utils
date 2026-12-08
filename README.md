# Dev Utils

Utility that builds every sub-project found in a directory (`pnpm run build`) and collects each `dist` folder into a single output directory.

## Usage

```ts
import { buildAllProjects } from './src/main';

buildAllProjects({ root: process.cwd(), outputPath: 'dist', skipDirs: ['node_modules'] });
```

## Scripts

- `pnpm run test:coverage` runs the unit tests in `test/unit` with a 90% coverage gate.
- `pnpm run test:e2e` runs the Playwright end to end tests in `test/e2e`.
- `pnpm run typecheck` runs the TypeScript compiler without emitting.

## CI

Pull requests, releases and security scans call the shared pipeline in `juv-dev/workflows@v1` from `.github/workflows`.
