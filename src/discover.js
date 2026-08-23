import fs from 'node:fs';
import path from 'node:path';

const KNOWN_FILES = [
  { file: 'AGENTS.md', agent: 'agents' },
  { file: 'CLAUDE.md', agent: 'claude' },
  { file: 'GEMINI.md', agent: 'gemini' },
  { file: '.cursorrules', agent: 'cursor' },
  { file: '.windsurfrules', agent: 'windsurf' },
  { file: '.windsurf/rules', dir: true, agent: 'windsurf' },
  { file: '.github/copilot-instructions.md', agent: 'copilot' },
  { file: '.cursor/rules', dir: true, agent: 'cursor' },
];

const MD_EXT = /\.(md|mdc|markdown)$/i;

export const DEFAULT_IGNORES = [
  '**/node_modules/**',
  '**/.git/**',
  '**/vendor/**',
  '**/dist/**',
];

export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        re += '.*';
        i++;
        if (glob[i + 1] === '/') i++;
      } else {
        re += '[^/]*';
      }
    } else if (c === '?') {
      re += '[^/]';
    } else {
      re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${re}$`);
}

export function isIgnored(relPath, ignoreGlobs) {
  return ignoreGlobs.some((g) => globToRegExp(g).test(relPath));
}

export function discover(root, config = {}) {
  const ignores = [...DEFAULT_IGNORES, ...(config.ignore || [])];
  const found = [];

  for (const entry of KNOWN_FILES) {
    const abs = path.join(root, entry.file);
    if (entry.dir) {
      if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) continue;
      for (const name of fs.readdirSync(abs)) {
        if (!MD_EXT.test(name)) continue;
        const rel = `${entry.file}/${name}`;
        if (isIgnored(rel, ignores)) continue;
        found.push({ path: rel, abs, agent: entry.agent });
      }
    } else {
      if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) continue;
      if (isIgnored(entry.file, ignores)) continue;
      found.push({ path: entry.file, abs, agent: entry.agent });
    }
  }

  for (const extra of config.extraFiles || []) {
    const abs = path.join(root, extra);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      found.push({ path: extra, abs, agent: 'custom' });
    }
  }

  return found.sort((a, b) => a.path.localeCompare(b.path));
}
