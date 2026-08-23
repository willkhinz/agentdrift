import crypto from 'node:crypto';

export function checkHygiene(files, config = {}) {
  const findings = [];
  const maxLines = config.maxLines ?? 400;

  for (const file of files) {
    const { totalLines, meaningfulLines, markers } = file.hygiene;

    if (meaningfulLines < 5) {
      findings.push({
        rule: 'near-empty',
        severity: 'warning',
        file: file.path,
        message: `File is nearly empty (${meaningfulLines} meaningful lines) — agents get little guidance from it`,
      });
    } else if (totalLines > maxLines) {
      findings.push({
        rule: 'too-long',
        severity: 'warning',
        file: file.path,
        message: `File is ${totalLines} lines (over ${maxLines}) — long context files dilute agent attention`,
        hint: 'Move detailed material into linked docs and keep the context file focused.',
      });
    }

    for (const marker of markers) {
      findings.push({
        rule: 'placeholder-marker',
        severity: 'info',
        file: file.path,
        line: marker.line,
        message: `Contains "${marker.token}" placeholder: ${marker.text}`,
      });
    }
  }

  const byContent = new Map();
  for (const file of files) {
    const hash = crypto.createHash('sha256').update(file.content).digest('hex').slice(0, 16);
    if (!byContent.has(hash)) byContent.set(hash, []);
    byContent.get(hash).push(file.path);
  }

  for (const group of byContent.values()) {
    if (group.length > 1) {
      findings.push({
        rule: 'duplicate-content',
        severity: 'info',
        file: group[0],
        message: `Identical content duplicated across ${group.length} files: ${group.join(', ')}`,
        hint: 'Duplicated files drift apart over time. Consider generating them from a single source.',
      });
    }
  }

  return findings.sort((a, b) =>
    a.file === b.file ? (a.line || 0) - (b.line || 0) : a.file.localeCompare(b.file)
  );
}
