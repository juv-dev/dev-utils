import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildAllProjects } from '../../src/main';

const writeProject = (root: string, name: string, buildScript: string): void => {
  const dir = path.join(root, name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({ name, version: '1.0.0', scripts: { build: buildScript } }),
  );
};

test.describe('buildAllProjects', () => {
  let root: string;

  test.beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-utils-e2e-'));
  });

  test.afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  test('builds every sub-project and collects its dist folder', () => {
    const emit = `node -e "require('fs').mkdirSync('dist',{recursive:true});require('fs').writeFileSync('dist/out.txt','ok')"`;
    writeProject(root, 'alpha', emit);
    writeProject(root, 'beta', emit);

    buildAllProjects({ root, outputPath: path.join(root, 'collected') });

    for (const name of ['alpha', 'beta']) {
      const collected = path.join(root, 'collected', name, 'dist', 'out.txt');
      expect(fs.readFileSync(collected, 'utf8')).toBe('ok');
    }
  });

  test('keeps going when one project fails to build', () => {
    const emit = `node -e "require('fs').mkdirSync('dist',{recursive:true});require('fs').writeFileSync('dist/out.txt','ok')"`;
    writeProject(root, 'broken', 'node -e "process.exit(1)"');
    writeProject(root, 'healthy', emit);

    buildAllProjects({ root, outputPath: path.join(root, 'collected') });

    expect(fs.existsSync(path.join(root, 'collected', 'broken'))).toBe(false);
    expect(fs.existsSync(path.join(root, 'collected', 'healthy', 'dist', 'out.txt'))).toBe(true);
  });

  test('skips directories listed in skipDirs', () => {
    const emit = `node -e "require('fs').mkdirSync('dist',{recursive:true});require('fs').writeFileSync('dist/out.txt','ok')"`;
    writeProject(root, 'ignored', emit);
    writeProject(root, 'kept', emit);
    fs.mkdirSync(path.join(root, 'ignored', 'dist'), { recursive: true });
    fs.writeFileSync(path.join(root, 'ignored', 'dist', 'out.txt'), 'stale');

    buildAllProjects({ root, outputPath: path.join(root, 'collected'), skipDirs: ['ignored', 'collected'] });

    expect(fs.readFileSync(path.join(root, 'ignored', 'dist', 'out.txt'), 'utf8')).toBe('stale');
    expect(fs.existsSync(path.join(root, 'collected', 'ignored'))).toBe(false);
    expect(fs.existsSync(path.join(root, 'collected', 'kept', 'dist', 'out.txt'))).toBe(true);
  });
});
