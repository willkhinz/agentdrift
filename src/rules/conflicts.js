export function checkConflicts(files) {
  const findings = [];

  const byKey = new Map();
  for (const file of files) {
    for (const claim of file.claims) {
      if (!byKey.has(claim.key)) byKey.set(claim.key, []);
      byKey.get(claim.key).push({ ...claim, file: file.path });
    }
  }

  for (const [key, claims] of byKey) {
    const values = new Map();
    for (const c of claims) {
      if (!values.has(c.value)) values.set(c.value, []);
      values.get(c.value).push(c);
    }

    if (values.size < 2) {
      const only = [...values.values()][0];
      if (only.length > 1) continue;
      continue;
    }

    const label = claims[0].label;
    const detail = [...values.entries()]
      .sort((a, b) => a[1][0].file.localeCompare(b[1][0].file))
      .map(([value, occ]) => ({
        value,
        occurrences: occ.map((o) => ({ file: o.file, line: o.line, text: o.text })),
      }));

    findings.push({
      rule: 'conflict',
      severity: 'error',
      key,
      message: `Conflicting ${label} instructions across agent context files`,
      hint: 'Agents reading different files may follow contradictory guidance. Pick one canonical value and align every file.',
      detail,
    });
  }

  return findings.sort((a, b) => a.key.localeCompare(b.key));
}
