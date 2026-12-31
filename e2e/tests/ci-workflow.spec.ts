// Guards the promises of the CI workflow. Reads the file only, no browser.
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const workflow = readFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8').replace(/\r/g, '');

test('runs on pull requests to Dev and master only', () => {
  expect(workflow).toContain('on:\n  pull_request:\n    branches: [Dev, master]\n');
  expect(workflow).not.toContain('pull_request_target');
});

test('can only read the repository and uses no secrets', () => {
  expect(workflow).toContain('permissions:\n  contents: read\n\n');
  expect(workflow.match(/permissions:/g)).toHaveLength(1);
  expect(workflow).not.toMatch(/secrets\.|DATABASE_URL|: write/);
});

test('installs, tests and builds both apps and runs the end-to-end tests', () => {
  expect(workflow).toContain('app: [frontend, backend]');
  expect(workflow).toContain('- run: npm ci\n      - run: npm test\n      - run: npm run build\n');
  for (const dir of ['backend', 'frontend', 'e2e']) expect(workflow).toContain(`- run: npm ci\n        working-directory: ${dir}\n`);
  expect(workflow).toContain('- run: npm test\n        working-directory: e2e\n');
});
