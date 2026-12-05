import { readdirSync } from 'node:fs';
import { join } from 'node:path';

// Usage: npm run find <glob>
// Lists files matching the glob pattern. Supports * (no slash), ** (any depth), ? (single char).

const args = process.argv.slice(2);
const pattern = args[0];
if (!pattern) {
  console.error('Usage: npm run find <glob>');
  process.exit(1);
}

const root = process.cwd();

function globToRegExp(pattern: string): RegExp {
  let re = '^';
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === '*') {
      if (pattern[i + 1] === '*') {
        // "**/" matches zero or more directories (absorb the trailing slash).
        // A trailing "**" matches every file below, at any depth.
        if (pattern[i + 2] === '/') {
          // "**/" matches zero or more directories (absorb the trailing slash).
          re += '(?:[^/]+/)*';
        } else if (i + 2 === pattern.length) {
          // A trailing "**" matches every file below, at any depth.
          re += '(?:[^/]+/)*[^/]*';
        } else {
          re += '(?:[^/]+/)*';
        }
        i += 2;
      } else {
        re += '[^/]*';
      }
    } else if (c === '?') {
      re += '[^/]';
    } else {
      re += c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(re + '$');
}

const regex = globToRegExp(pattern);
const IGNORE = new Set(['node_modules', 'dist', '.git']);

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
    } else {
      const rel = path.startsWith(root + '/') ? path.slice(root.length + 1) : path;
      if (regex.test(rel)) {
        console.log(rel);
      }
    }
  }
}

walk(root);
