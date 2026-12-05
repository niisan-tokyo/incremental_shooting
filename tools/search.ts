import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Usage: npm run search <pattern> [dir]
// Recursively searches file contents for the pattern (regex) and prints
// "file:line: content". Ignores node_modules, dist and .git by default.

const args = process.argv.slice(2);
const pattern = args[0];
if (!pattern) {
  console.error('Usage: npm run search <pattern> [dir]');
  process.exit(1);
}

let regex: RegExp;
try {
  regex = new RegExp(pattern);
} catch (err) {
  console.error(`Invalid regex: ${pattern}`);
  process.exit(1);
}

const root = args[1] ? args[1] : process.cwd();
const IGNORE = new Set(['node_modules', 'dist', '.git']);
const TEXT_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.json', '.md', '.html', '.css']);

function hasTextExtension(name: string): boolean {
  const idx = name.lastIndexOf('.');
  if (idx < 0) return false;
  return TEXT_EXT.has(name.slice(idx));
}

const results: string[] = [];

function walk(dir: string): void {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (IGNORE.has(entry.name)) continue;
      walk(path);
    } else if (hasTextExtension(entry.name)) {
      const content = readFileSync(path, 'utf8');
      const lines = content.split('\n');
      for (let i = 0; i < lines.length; i++) {
        if (regex.test(lines[i])) {
          const rel = path.startsWith(root + '/') ? path.slice(root.length + 1) : path;
          results.push(`${rel}:${i + 1}: ${lines[i].trim()}`);
        }
      }
    }
  }
}

walk(root);
for (const r of results) {
  console.log(r);
}
