// Guards the repo tooling: git files, hourly deploy workflow, update.cmd, AGENTS.md size. Reads the project root files as text.
import { describe, expect, it } from 'vitest';
import agents from '../../AGENTS.md?raw';
import deploy from '../../.github/workflows/deploy.yml?raw';
import fetchScript from '../scripts/fetch-data.mjs?raw';
import gitattributes from '../../.gitattributes?raw';
import gitignore from '../../.gitignore?raw';
import readme from '../../README.md?raw';
import updateCmd from '../../update.cmd?raw';

describe('repo tooling', () => {
  it('.gitignore keeps build output, logs, secrets, downloaded data and private harness files out', () => {
    const lines = gitignore.split(/\r?\n/);
    for (const entry of ['node_modules/', 'dist/', '*.log', '.env', '.harness/*', '!.harness/skills/', '!.harness/rules/maps/', 'data/prices/*', 'data/game/*']) {
      expect(lines).toContain(entry);
    }
  });

  it('.gitattributes keeps update.cmd on Windows line endings', () => {
    expect(gitattributes).toMatch(/\*\.cmd\s+text\s+eol=crlf/);
  });

  it('update.cmd pulls safely, installs only when needed, builds, and uses Windows line endings', () => {
    expect(updateCmd).toContain('git pull --ff-only');
    expect(updateCmd).toContain('git status --porcelain');
    expect(updateCmd).toContain('package-lock.json');
    expect(updateCmd).toContain('npm.cmd ci');
    expect(updateCmd).toContain('npm.cmd run build');
    expect(updateCmd).not.toContain('&&');
    expect(updateCmd.split('\n').length - 1).toBe(updateCmd.split('\r\n').length - 1);
  });

  it('deploy.yml deploys on push to main and every hour, keeps the last good data and has time limits', () => {
    expect(deploy).toContain('branches:');
    expect(deploy).toContain('- main');
    expect(deploy).not.toContain("- 'v*'");
    expect(deploy).toContain("cron: '17 * * * *'");
    expect(deploy).toContain('Restore last published data');
    expect(deploy).toContain('timeout-minutes: 15');
    expect(deploy).toContain('timeout-minutes: 10');
    expect(deploy).toContain('pages: write');
    expect(deploy).toContain('cancel-in-progress: false');
    expect(deploy).toContain('--force');
  });

  it('fetch-data.mjs names the app and a contact, sends ETags and keeps the last copy of a failed list', () => {
    expect(fetchScript).toContain("'User-Agent': userAgent");
    expect(fetchScript).toContain('contact: ${contact}');
    expect(fetchScript).toContain('If-None-Match');
    expect(fetchScript).toContain('kept the previous copy');
  });

  it('AGENTS.md starts with the project map line and stays under 7,000 characters', () => {
    expect(agents.split(/\r?\n/)[0]).toBe('# POE2APP: project map');
    expect(agents.length).toBeLessThan(7000);
  });

  it('README credits poe.ninja and explains update.cmd', () => {
    expect(readme).toContain('https://poe.ninja');
    expect(readme).toContain('update.cmd');
    expect(readme).toContain('https://jr683.github.io/POE2APP/');
  });
});
