import { execSync } from 'node:child_process';

// The contract (OpenAPI 3) is compiled from TypeSpec by `mise run contract:build`,
// which `mise run web:sdk` depends on — see ../../contract.
execSync('pnpm exec openapi-ts', { stdio: 'inherit' });
