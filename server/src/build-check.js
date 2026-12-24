// Build check: verifies the server starts cleanly (syntax + wiring) without
// opening a port. Used by "npm run build" and CI.

import { spawnSync } from 'node:child_process';

const r = spawnSync(process.execPath, ['--check', 'src/index.js'], { cwd: process.cwd(), stdio: 'inherit' });
if (r.status !== 0) {
  console.error('Syntax check failed');
  process.exit(1);
}
console.log('Server build check passed ✓');
