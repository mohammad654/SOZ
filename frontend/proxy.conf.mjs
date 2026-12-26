/**
 * The dev server sends /api, /sitemap.xml and /robots.txt to the API next door. The address comes
 * from SOZ_API_ORIGIN, so the API can listen somewhere else when 8080 is taken.
 */
const target = process.env['SOZ_API_ORIGIN'] ?? 'http://localhost:8080';

export default {
  '/api': { target, secure: false, changeOrigin: false },
  '/sitemap.xml': { target, secure: false },
  '/robots.txt': { target, secure: false },
};
