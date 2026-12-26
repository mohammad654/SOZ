// The dev server owns the pages; everything the API answers for goes to the backend.
// SOZ_API_ORIGIN lets a developer point at another API without touching this file.
const target = process.env['SOZ_API_ORIGIN'] ?? 'http://localhost:8080';

export default {
  '/api': { target, secure: false, changeOrigin: false },
  '/sitemap.xml': { target, secure: false, changeOrigin: false },
  '/robots.txt': { target, secure: false, changeOrigin: false },
};
