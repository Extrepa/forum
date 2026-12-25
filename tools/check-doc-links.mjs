#!/usr/bin/env node
// Dependency-free markdown link checker.
//
// Scans tracked *.md files (via `git ls-files`, falling back to a directory
// walk) and verifies every relative link to a file extension we can resolve
// on disk (md, ts, tsx, js, mjs, json, html, css, sh, sql). External URLs,
// mailto:, data:, and pure in-page anchors (#...) are skipped. Exit code 1
// when any link is broken so CI or local checks can gate on it.

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';

const CHECKED_EXTS = new Set(['.md', '.ts', '.tsx', '.js', '.mjs', '.json', '.html', '.css', '.sh', '.sql']);

function listMarkdownFiles() {
  try {
    const out = execFileSync('git', ['ls-files', '*.md'], { encoding: 'utf8' });
    const files = out.split('\n').filter(Boolean);
    if (files.length > 0) return files;
  } catch {
    // Not a git checkout — fall back to walking the tree.
  }
  const found = [];
  const skip = new Set(['node_modules', '.next', '.open-next', '.git', '05-Logs']);
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      if (skip.has(entry)) continue;
      const full = resolve(dir, entry);
      const stat = statSync(full);
      if (stat.isDirectory()) walk(full);
      else if (extname(entry) === '.md') found.push(full);
    }
  };
  walk(process.cwd());
  return found;
}

const LINK_RE = /\]\(([^)#\s]+(?:#[^)]*)?)\)/g;
const broken = [];

for (const file of listMarkdownFiles()) {
  const text = readFileSync(file, 'utf8');
  for (const match of text.matchAll(LINK_RE)) {
    const url = match[1];
    if (/^(https?:|mailto:|data:)/.test(url)) continue;
    if (!CHECKED_EXTS.has(extname(url.split('#')[0]).toLowerCase())) continue;
    const target = resolve(dirname(file), decodeURIComponent(url.split('#')[0]));
    if (!existsSync(target)) broken.push(`${file} -> ${url}`);
  }
}

if (broken.length > 0) {
  console.error(`Broken markdown links (${broken.length}):`);
  for (const entry of broken) console.error(`  ${entry}`);
  process.exit(1);
}
console.log('All tracked markdown links resolve.');
