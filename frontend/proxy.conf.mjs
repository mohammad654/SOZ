/**
 * The dev server sends /api, /sitemap.xml and /robots.txt to the API next door. The address comes
 * from SOZ_API_ORIGIN, so the API can listen somewhere else when 8080 is taken. The variable is
 * read from the environment first and otherwise from the project's own .env, so `npm start` finds
 * the API without anyone having to export anything.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Reads one name from the project's .env, one line at a time. Missing file means nothing set. */
function fromDotEnv(name) {
  const file = join(dirname(dirname(fileURLToPath(import.meta.url))), '.env');
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    return undefined;
  }
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (match && match[1] === name) {
      return match[2].trim().replace(/^["']|["']$/g, '') || undefined;
    }
  }
  return undefined;
}

const target = process.env['SOZ_API_ORIGIN'] ?? fromDotEnv('SOZ_API_ORIGIN') ?? 'http://localhost:8080';

export default {
  '/api': { target, secure: false, changeOrigin: false },
  '/sitemap.xml': { target, secure: false },
  '/robots.txt': { target, secure: false },
};
