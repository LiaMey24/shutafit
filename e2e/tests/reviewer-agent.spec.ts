// The feature reviewer must stay unable to change anything. Reads the file only, no browser.
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const agent = readFileSync(new URL('../../.claude/agents/feature-reviewer.md', import.meta.url), 'utf8').replace(/\r/g, '');
const header = agent.match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? '';

test('the feature reviewer is named and has read-only tools only', () => {
  // Other keys can widen what an agent may do (memory turns file writing on, hooks run commands).
  expect(header.match(/^[\w-]+(?=:)/gm)).toEqual(['name', 'description', 'tools']);
  expect(header).toContain('name: feature-reviewer\n');
  expect(header.match(/^tools: (.*)$/m)?.[1]).toBe('Read, Grep, Glob');
});
