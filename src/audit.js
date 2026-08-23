import fs from 'node:fs';
import { discover } from './discover.js';
import { extractClaims, extractReferences, extractHygieneSignals } from './parse.js';
import { checkConflicts } from './rules/conflicts.js';
import { checkStaleness, loadPackageJsonScripts } from './rules/staleness.js';
import { checkHygiene } from './rules/hygiene.js';

export function loadConfig(root, configPath) {
  const p = configPath || `${root}/.agentdriftrc.json`;
  if (!fs.existsSync(p)) return {};
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (e) {
    throw new Error(`Invalid config at ${p}: ${e.message}`);
  }
}

export function audit(root, options = {}) {
  const config = options.config ?? loadConfig(root, options.configPath);
  const discovered = discover(root, config);

  const files = discovered.map((entry) => {
    const content = fs.readFileSync(entry.abs, 'utf8');
    return {
      ...entry,
      content,
      claims: extractClaims(content),
      references: extractReferences(content),
      hygiene: extractHygieneSignals(content),
    };
  });

  const conflicts = checkConflicts(files);
  const scripts = loadPackageJsonScripts(root);
  const staleness = checkStaleness(root, files, scripts);
  const hygiene = checkHygiene(files, config);

  const findings = [...conflicts, ...staleness, ...hygiene];

  return {
    root,
    filesAudited: files.map((f) => f.path),
    findings,
    summary: {
      errors: findings.filter((f) => f.severity === 'error').length,
      warnings: findings.filter((f) => f.severity === 'warning').length,
      info: findings.filter((f) => f.severity === 'info').length,
    },
  };
}
