const NEGATION_RE =
  /(?:don'?t|do not|never|avoid|instead of|rather than|no longer|stop using|not use|not to use|prefer(?!red)|without)\s*$/i;

const CLAIM_RULES = [
  {
    key: 'package_manager',
    label: 'package manager',
    patterns: [
      { re: /\bnpm\s+(?:ci|install|i)\b|\bpackage-lock\.json\b/i, value: 'npm' },
      { re: /\bpnpm\s+(?:install|i|add|run)\b|\bpnpm-lock\.yaml\b|\bpnpm workspace\b/i, value: 'pnpm' },
      { re: /\byarn\s+(?:install|add|run)\b|\byarn\.lock\b/i, value: 'yarn' },
      { re: /\bbun\s+(?:install|add|run)\b|\bbun\.lockb?\b/i, value: 'bun' },
    ],
  },
  {
    key: 'test_runner',
    label: 'test runner',
    patterns: [
      { re: /\bvitest\b/i, value: 'vitest' },
      { re: /\bjest\b/i, value: 'jest' },
      { re: /\bmocha\b/i, value: 'mocha' },
      { re: /\bpytest\b/i, value: 'pytest' },
      { re: /\bcargo test\b/i, value: 'cargo-test' },
    ],
  },
  {
    key: 'formatter',
    label: 'formatter',
    patterns: [
      { re: /\bprettier\b/i, value: 'prettier' },
      { re: /\bbiome(?:js)?\b.*format|format.*\bbiome(?:js)?\b/i, value: 'biome' },
      { re: /\bblack\b/i, value: 'black' },
      { re: /\bruff format\b/i, value: 'ruff-format' },
    ],
  },
  {
    key: 'linter',
    label: 'linter',
    patterns: [
      { re: /\beslint\b/i, value: 'eslint' },
      { re: /\bgolangci-lint\b/i, value: 'golangci-lint' },
      { re: /(?:\bruff (?:check|lint)\b)/i, value: 'ruff-check' },
    ],
  },
  {
    key: 'commit_style',
    label: 'commit convention',
    patterns: [{ re: /\bconventional commits?\b/i, value: 'conventional' }],
  },
];

const VERSION_RULES = [
  {
    key: 'node_version',
    label: 'Node version',
    re: /\bnode(?:\.js)?\s*(?:version\s*)?(?:>=?|at least|v)?\s*v?(\d{1,2})(?:\.\d+)?\b(?!\w)/gi,
  },
  {
    key: 'python_version',
    label: 'Python version',
    re: /\bpython3?\s*(?:version\s*)?(?:>=?|at least|v)?\s*v?(3\.\d{1,2})\b/gi,
  },
  {
    key: 'typescript_version',
    label: 'TypeScript version',
    re: /\btypescript\s*(?:>=?|v)?\s*v?(\d+\.\d+)\b/gi,
  },
];

export function extractClaims(content) {
  const lines = content.split(/\r?\n/);
  const claims = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNo = i + 1;
    if (line.trim().startsWith('<!--')) continue;

    for (const rule of CLAIM_RULES) {
      for (const p of rule.patterns) {
        p.re.lastIndex = 0;
        let m;
        while ((m = p.re.exec(line)) !== null) {
          const before = line.slice(Math.max(0, m.index - 30), m.index);
          const negated = NEGATION_RE.test(before);
          claims.push({
            key: rule.key,
            label: rule.label,
            value: p.value,
            negated,
            line: lineNo,
            text: line.trim().slice(0, 120),
          });
          if (p.re.lastIndex === m.index) p.re.lastIndex++;
        }
      }
    }

    for (const vr of VERSION_RULES) {
      vr.re.lastIndex = 0;
      let m;
      while ((m = vr.re.exec(line)) !== null) {
        claims.push({
          key: vr.key,
          label: vr.label,
          value: m[1],
          negated: false,
          line: lineNo,
          text: line.trim().slice(0, 120),
        });
        if (vr.re.lastIndex === m.index) vr.re.lastIndex++;
      }
    }
  }

  return claims.filter((c) => !c.negated);
}

const PATHY_EXT =
  /\.(ts|tsx|js|mjs|cjs|jsx|py|pyi|go|rs|rb|java|kt|swift|php|md|mdc|json|ya?ml|toml|sh|bash|zsh|css|scss|html|vue|svelte|sql|tf|hcl|env|txt)$/i;

export function extractReferences(content) {
  const lines = content.split(/\r?\n/);
  const refs = [];
  const seen = new Set();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNo = i + 1;

    const tickRe = /`([^`\n]+)`/g;
    let m;
    while ((m = tickRe.exec(line)) !== null) {
      const raw = m[1].trim();
      if (
        !raw ||
        raw.includes(' ') ||
        raw.startsWith('$') ||
        raw.startsWith('~') ||
        raw.startsWith('/') ||
        raw.startsWith('<') ||
        raw.includes('*') ||
        raw.includes('://')
      ) {
        continue;
      }
      if (!PATHY_EXT.test(raw) && !raw.endsWith('/')) continue;
      if (raw.split('/').some((seg) => seg === '..')) continue;
      const key = `${lineNo}:${raw}`;
      if (seen.has(key)) continue;
      seen.add(key);
      refs.push({ raw, line: lineNo });
    }

    const scriptRe = /\b(?:npm|pnpm|yarn|bun)\s+run\s+([a-zA-Z0-9:@_/-]+)/g;
    while ((m = scriptRe.exec(line)) !== null) {
      const key = `script:${m[1]}`;
      if (!seen.has(key)) {
        seen.add(key);
        refs.push({ script: m[1], line: lineNo });
      }
    }
  }

  return refs;
}

export function extractHygieneSignals(content) {
  const lines = content.split(/\r?\n/);
  const meaningful = lines.filter((l) => l.trim().length > 0).length;
  const markers = [];
  const markerRe = /\b(TODO|FIXME|TBD|XXX)\b[:\s]/g;

  for (let i = 0; i < lines.length; i++) {
    markerRe.lastIndex = 0;
    let m;
    while ((m = markerRe.exec(lines[i])) !== null) {
      markers.push({ line: i + 1, token: m[1], text: lines[i].trim().slice(0, 100) });
      if (markerRe.lastIndex === m.index) markerRe.lastIndex++;
    }
  }

  return { totalLines: lines.length, meaningfulLines: meaningful, markers };
}
