import fs from 'node:fs';
import path from 'node:path';

function resolveRef(root, raw) {
  return path.join(root, raw.replace(/^\.\//, ''));
}

export function checkStaleness(root, files, packageJsonScripts = null) {
  const findings = [];

  for (const file of files) {
    for (const ref of file.references) {
      if (ref.script !== undefined) {
        if (!packageJsonScripts) continue;
        if (!(ref.script in packageJsonScripts)) {
          findings.push({
            rule: 'stale-npm-script',
            severity: 'warning',
            file: file.path,
            line: ref.line,
            message: `References npm script "${ref.script}" which does not exist in package.json`,
          });
        }
        continue;
      }

      const abs = resolveRef(root, ref.raw);
      let exists = false;
      try {
        exists = fs.existsSync(abs);
      } catch {
        exists = false;
      }
      if (!exists) {
        findings.push({
          rule: 'stale-path',
          severity: 'warning',
          file: file.path,
          line: ref.line,
          message: `References "${ref.raw}" but that path does not exist in the repository`,
        });
      }
    }
  }

  return findings.sort((a, b) =>
    a.file === b.file ? a.line - b.line : a.file.localeCompare(b.file)
  );
}

export function loadPackageJsonScripts(root) {
  const pkgPath = path.join(root, 'package.json');
  if (!fs.existsSync(pkgPath)) return null;
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    return pkg.scripts && typeof pkg.scripts === 'object' ? pkg.scripts : {};
  } catch {
    return null;
  }
}
