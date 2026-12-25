import { describe, expect, it } from 'vitest';
import {
  alertLine,
  deploys,
  inLayer,
  nextSteps,
  pinOf,
} from '../../plugins/cardan/scripts/release-status.mjs';

const released = {
  tag: 'release-1.0.1',
  versioned: true,
  release: { failed: false },
  changed: false,
  pin: '2.10.0',
  waiting: 0,
};

describe('release-status', () => {
  it('has nothing to do for a released project on the newest layer', () => {
    expect(nextSteps(released, '2.10.0')).toEqual([]);
  });

  it.each([
    [{ release: undefined }, 'publish the GitHub Release release-1.0.1'],
    [{ release: { failed: true } }, 'marked as failed'],
    [{ changed: true }, 'main changed after release-1.0.1'],
    [{ pin: '2.9.3' }, 'move the pin: 2.9.3 → 2.10.0'],
    [{ pin: undefined }, 'move the pin: none → 2.10.0'],
    [{ waiting: 3 }, 'release develop: 3 merges wait'],
  ])('names what is left for %o', (change, step) => {
    expect(nextSteps({ ...released, ...change }, '2.10.0')).toEqual([
      expect.stringContaining(step),
    ]);
  });

  it('asks no GitHub Release of a project from before its first version', () => {
    const state = { ...released, versioned: false, release: undefined };
    expect(nextSteps(state, '2.10.0')).toEqual([]);
  });

  it('asks no pin of Cardan UI itself', () => {
    expect(nextSteps({ ...released, pin: undefined }, false)).toEqual([]);
  });

  it('reads the pin of the base and the auth layer, not a local layer', () => {
    expect(pinOf("extends: ['github:cardan-a11y/cardan-ui#2.10.0']")).toBe(
      '2.10.0',
    );
    expect(pinOf("extends: ['github:cardan-a11y/cardan-ui/auth#2.10.0']")).toBe(
      '2.10.0',
    );
    expect(pinOf("extends: ['../cardan-ui']")).toBeUndefined();
  });

  it('tells a file that deploys a project from documentation and setup', () => {
    const files = ['app/app.vue', 'package.json', 'content/changelog/1.md'];
    expect(files.filter(deploys)).toEqual(files);
    expect(
      [
        'CHANGELOG.md',
        'content/CLAUDE.md',
        'docs/a.md',
        '.claude/settings.json',
        '.github/workflows/ci.yml',
      ].filter(deploys),
    ).toEqual([]);
  });

  it('names high and critical alerts in one line, with the branch they are on', () => {
    const alert = (name: string, severity: string, number: number) => ({
      dependency: { package: { name } },
      security_advisory: { severity },
      html_url: `https://github.com/o/r/security/dependabot/${number}`,
    });
    const alerts = [
      alert('tar', 'high', 1),
      alert('tar', 'high', 2),
      alert('h3', 'critical', 3),
    ];
    expect(alertLine(alerts, 'main')).toBe(
      'security alerts: tar (high), h3 (critical) (https://github.com/o/r/security/dependabot)',
    );
    expect(alertLine(alerts, 'develop')).toContain('alerts on develop: ');
  });

  it('is silent without alerts, and says so when GitHub refuses them', () => {
    expect(alertLine([], 'main')).toBeUndefined();
    expect(alertLine(undefined, 'main')).toContain('could not be read');
  });

  it('asks no version for a merge of only the lockfile and ranges', () => {
    expect(['package.json', 'pnpm-lock.yaml'].filter(inLayer)).toEqual([]);
  });

  it('tells a file of the layer from the plugin, CI and the playground', () => {
    const files = ['app/components/Button.vue', 'auth/nuxt.config.ts'];
    expect(files.filter(inLayer)).toEqual(files);
    expect(
      [
        'plugins/cardan/hooks/hooks.json',
        'test/claude-plugin/rules.test.ts',
        '.playground/pages/index.vue',
        'README.md',
      ].filter(inLayer),
    ).toEqual([]);
  });
});
