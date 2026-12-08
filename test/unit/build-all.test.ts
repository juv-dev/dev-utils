import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const execSync = vi.hoisted(() => vi.fn());

vi.mock('child_process', () => ({ execSync }));

import { buildAllProjects } from '../../src/main';

const emitDist = (cwd: string): void => {
  fs.mkdirSync(path.join(cwd, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(cwd, 'dist', 'out.txt'), `built:${path.basename(cwd)}`);
};

describe('buildAllProjects', () => {
  let root: string;

  const project = (name: string): string => {
    const dir = path.join(root, name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'package.json'), '{}');
    return dir;
  };

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-utils-unit-'));
    vi.clearAllMocks();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    execSync.mockImplementation((_cmd: string, opts: { cwd: string }) => emitDist(opts.cwd));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('should create the default dist output directory inside the root', () => {
    buildAllProjects({ root });

    expect(fs.statSync(path.join(root, 'dist')).isDirectory()).toBe(true);
  });

  it('should default the root to the current working directory', () => {
    vi.spyOn(process, 'cwd').mockReturnValue(root);
    project('app');

    buildAllProjects();

    expect(fs.readFileSync(path.join(root, 'dist', 'app', 'dist', 'out.txt'), 'utf8')).toBe('built:app');
  });

  it('should use the custom output path when provided', () => {
    const outputPath = path.join(root, 'custom', 'output');
    project('app');

    buildAllProjects({ root, outputPath });

    expect(fs.readFileSync(path.join(outputPath, 'app', 'dist', 'out.txt'), 'utf8')).toBe('built:app');
    expect(fs.existsSync(path.join(root, 'dist'))).toBe(false);
  });

  it('should skip default directories and plain files', () => {
    for (const name of ['node_modules', '.git']) project(name);
    fs.writeFileSync(path.join(root, 'README.md'), 'readme');
    const project1 = project('project1');

    buildAllProjects({ root });

    expect(execSync).toHaveBeenCalledTimes(1);
    expect(execSync).toHaveBeenCalledWith('pnpm run build', { cwd: project1, stdio: 'inherit' });
    expect(fs.readdirSync(path.join(root, 'dist'))).toEqual(['project1']);
  });

  it('should honor a custom skipDirs list', () => {
    const modules = project('node_modules');
    project('legacy');

    buildAllProjects({ root, skipDirs: ['legacy'] });

    expect(execSync).toHaveBeenCalledTimes(1);
    expect(execSync).toHaveBeenCalledWith('pnpm run build', { cwd: modules, stdio: 'inherit' });
    expect(fs.existsSync(path.join(root, 'dist', 'legacy'))).toBe(false);
  });

  it('should not build directories without a package.json', () => {
    fs.mkdirSync(path.join(root, 'docs'));

    buildAllProjects({ root });

    expect(execSync).not.toHaveBeenCalled();
  });

  it('should report a failed build and keep building the others', () => {
    project('failing');
    project('healthy');
    execSync.mockImplementationOnce(() => {
      throw new Error('Build failed');
    });

    buildAllProjects({ root });

    expect(console.error).toHaveBeenCalledWith('❌ Failed to build failing:', 'Build failed');
    expect(execSync).toHaveBeenCalledTimes(2);
    expect(console.log).toHaveBeenCalledWith('✅ Built: healthy');
    expect(fs.existsSync(path.join(root, 'dist', 'failing'))).toBe(false);
    expect(fs.existsSync(path.join(root, 'dist', 'healthy', 'dist', 'out.txt'))).toBe(true);
  });

  it('should copy each dist directory into the output path', () => {
    project('project1');
    project('project2');

    buildAllProjects({ root });

    for (const name of ['project1', 'project2']) {
      const copied = path.join(root, 'dist', name, 'dist', 'out.txt');
      expect(fs.readFileSync(copied, 'utf8')).toBe(`built:${name}`);
    }
    expect(console.log).toHaveBeenCalledWith('📦 Collected: project2');
  });

  it('should not copy anything when no project produced a dist directory', () => {
    project('project1');
    execSync.mockImplementation(() => {});

    buildAllProjects({ root });

    expect(fs.readdirSync(path.join(root, 'dist'))).toEqual([]);
    expect(console.log).toHaveBeenCalledWith('🎉 All builds and collections completed!');
  });
});
