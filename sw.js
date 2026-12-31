// Keeps a copy of each page file, used only when there is no connection. Recordings are not kept.
const FILES = ['./', 'style.css', 'data.js', 'mark.js', 'audio/times.js', 'study.js', 'app.js', 'guide.js'];
addEventListener('install', e => e.waitUntil(caches.open('ielts').then(c => c.addAll(FILES))));
addEventListener('activate', e => e.waitUntil(clients.claim())); // so pages opened on the first visit are kept too
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (u.origin !== location.origin || e.request.method !== 'GET' || u.pathname.endsWith('.mp3')) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open('ielts').then(c => c.put(e.request, copy))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
