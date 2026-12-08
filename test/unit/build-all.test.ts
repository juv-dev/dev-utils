import path from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const fsMock = vi.hoisted(() => ({
  mkdirSync: vi.fn(),
  readdirSync: vi.fn(),
  existsSync: vi.fn(),
  cpSync: vi.fn(),
}));
const execSync = vi.hoisted(() => vi.fn());

vi.mock('fs', () => ({ default: fsMock, ...fsMock }));
vi.mock('child_process', () => ({ execSync }));

import { buildAllProjects } from '../../src/main';

const root = path.resolve('workspace');
const dir = (name: string) => ({ isDirectory: () => true, name });
const file = (name: string) => ({ isDirectory: () => false, name });

describe('buildAllProjects', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fsMock.readdirSync.mockReturnValue([]);
    fsMock.existsSync.mockReturnValue(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create the default dist output directory inside the root', () => {
    buildAllProjects({ root });

    expect(fsMock.mkdirSync).toHaveBeenCalledWith(path.join(root, 'dist'), { recursive: true });
  });

  it('should default the root to the current working directory', () => {
    buildAllProjects();

    expect(fsMock.mkdirSync).toHaveBeenCalledWith(path.join(process.cwd(), 'dist'), { recursive: true });
  });

  it('should use the custom output path when provided', () => {
    buildAllProjects({ root, outputPath: '/custom/output' });

    expect(fsMock.mkdirSync).toHaveBeenCalledWith('/custom/output', { recursive: true });
  });

  it('should skip default directories and plain files', () => {
    fsMock.readdirSync.mockReturnValue([dir('node_modules'), dir('dist'), dir('.git'), file('README.md'), dir('project1')]);
    fsMock.existsSync.mockImplementation((p: string) => p.endsWith('package.json'));

    buildAllProjects({ root });

    expect(execSync).toHaveBeenCalledTimes(1);
    expect(execSync).toHaveBeenCalledWith('pnpm run build', { cwd: path.join(root, 'project1'), stdio: 'inherit' });
  });

  it('should honor a custom skipDirs list', () => {
    fsMock.readdirSync.mockReturnValue([dir('node_modules'), dir('legacy')]);
    fsMock.existsSync.mockImplementation((p: string) => p.endsWith('package.json'));

    buildAllProjects({ root, skipDirs: ['legacy'] });

    expect(execSync).toHaveBeenCalledTimes(1);
    expect(execSync).toHaveBeenCalledWith('pnpm run build', { cwd: path.join(root, 'node_modules'), stdio: 'inherit' });
  });

  it('should not build directories without a package.json', () => {
    fsMock.readdirSync.mockReturnValue([dir('docs')]);

    buildAllProjects({ root });

    expect(execSync).not.toHaveBeenCalled();
  });

  it('should report a failed build and keep building the others', () => {
    fsMock.readdirSync.mockReturnValue([dir('failing'), dir('healthy')]);
    fsMock.existsSync.mockImplementation((p: string) => p.endsWith('package.json'));
    execSync.mockImplementationOnce(() => {
      throw new Error('Build failed');
    });

    buildAllProjects({ root });

    expect(console.error).toHaveBeenCalledWith('❌ Failed to build failing:', 'Build failed');
    expect(execSync).toHaveBeenCalledTimes(2);
    expect(console.log).toHaveBeenCalledWith('✅ Built: healthy');
  });

  it('should copy each dist directory into the output path', () => {
    fsMock.readdirSync.mockReturnValue([dir('project1'), dir('project2')]);
    fsMock.existsSync.mockImplementation((p: string) => p.endsWith('package.json') || p.endsWith('dist'));

    buildAllProjects({ root });

    expect(fsMock.mkdirSync).toHaveBeenCalledWith(path.join(root, 'dist', 'project1'), { recursive: true });
    expect(fsMock.cpSync).toHaveBeenCalledTimes(2);
    expect(fsMock.cpSync).toHaveBeenCalledWith(
      path.join(root, 'project1', 'dist'),
      path.join(root, 'dist', 'project1', 'dist'),
      { recursive: true },
    );
    expect(console.log).toHaveBeenCalledWith('📦 Collected: project2');
  });

  it('should not copy anything when no project produced a dist directory', () => {
    fsMock.readdirSync.mockReturnValue([dir('project1')]);
    fsMock.existsSync.mockImplementation((p: string) => p.endsWith('package.json'));

    buildAllProjects({ root });

    expect(fsMock.cpSync).not.toHaveBeenCalled();
    expect(console.log).toHaveBeenCalledWith('🎉 All builds and collections completed!');
  });
});
