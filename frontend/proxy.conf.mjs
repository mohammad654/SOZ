// The dev server owns the pages; everything the API answers for goes to the backend.
//
// The address comes from the one .env in the project root, the same file the API and
// docker-compose read, so `npm start` works on its own. An SOZ_API_ORIGIN already in the
// environment wins over it.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function fromEnvFile(name) {
  try {
    for (const line of readFileSync(join(root, '.env'), 'utf8').split('\n')) {
      const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
      if (match && match[1] === name) {
        return match[2].replace(/^["']|["']$/g, '');
      }
    }
  } catch {
    // No .env on this machine: fall back to the default below.
  }
  return undefined;
}

const target = process.env['SOZ_API_ORIGIN'] || fromEnvFile('SOZ_API_ORIGIN') || 'http://localhost:8080';

console.log(`API calls go to ${target}`);

export default {
  '/api': { target, secure: false, changeOrigin: false },
  '/sitemap.xml': { target, secure: false, changeOrigin: false },
  '/robots.txt': { target, secure: false, changeOrigin: false },
};
