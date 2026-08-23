const C = {
  red: (s) => `\x1b[31m${s}\x1b[0m`,
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  dim: (s) => `\x1b[2m${s}\x1b[0m`,
  bold: (s) => `\x1b[1m${s}\x1b[0m`,
};

function colorFor(enabled, fn, s) {
  return enabled ? fn(s) : s;
}

export function formatHuman(result, { color = true } = {}) {
  const lines = [];
  const c = (fn, s) => colorFor(color, fn, s);
  const pad = (s, n) => String(s).padEnd(n);

  lines.push(c(C.bold, `agentdrift — audited ${result.filesAudited.length} agent context file(s)`));
  if (result.filesAudited.length > 0) {
    lines.push(c(C.dim, result.filesAudited.map((f) => `  ${f}`).join('\n')));
  }
  lines.push('');

  const conflicts = result.findings.filter((f) => f.rule === 'conflict');
  const stale = result.findings.filter((f) => f.rule.startsWith('stale-'));
  const hygiene = result.findings.filter(
    (f) => !f.rule.startsWith('stale-') && f.rule !== 'conflict'
  );

  const sections = [
    ['conflicts', conflicts, C.red],
    ['stale references', stale, C.yellow],
    ['hygiene', hygiene, C.yellow],
  ];

  for (const [title, items, sevColor] of sections) {
    if (items.length === 0) continue;
    lines.push(c(sevColor, `${items.length} ${title}:`));
    for (const f of items) {
      if (f.rule === 'conflict') {
        lines.push(`  ${c(sevColor, '✖')} ${f.message}`);
        for (const d of f.detail) {
          for (const o of d.occurrences) {
            lines.push(
              `      ${pad(`${o.file}:${o.line}`, 40)} ${c(C.dim, `→ ${d.value}`)}  ${c(C.dim, o.text)}`
            );
          }
        }
        if (f.hint) lines.push(c(C.dim, `      hint: ${f.hint}`));
      } else {
        const loc = f.line ? `${f.file}:${f.line}` : f.file;
        lines.push(`  ${c(sevColor, '⚠')} ${pad(loc, 40)} ${f.message}`);
        if (f.hint) lines.push(c(C.dim, `      hint: ${f.hint}`));
      }
    }
    lines.push('');
  }

  if (result.findings.length === 0) {
    lines.push(c(C.green, '✓ No drift detected. All agent context files are consistent.'));
    lines.push('');
  }

  const s = result.summary;
  const parts = [];
  if (s.errors) parts.push(c(C.red, `${s.errors} error(s)`));
  if (s.warnings) parts.push(c(C.yellow, `${s.warnings} warning(s)`));
  if (s.info) parts.push(c(C.dim, `${s.info} note(s)`));
  lines.push(parts.length ? `Summary: ${parts.join(', ')}` : c(C.green, 'Summary: clean'));

  return lines.join('\n');
}

export function exitCodeFor(summary) {
  if (summary.errors > 0) return 2;
  if (summary.warnings > 0) return 1;
  return 0;
}
