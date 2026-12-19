// Service Worker de Fantasy VCV
// Escucha notificaciones Push nativas (RFC 8291 / RFC 8292)
// HTML/CSS/JS: network-first (cambios inmediatos y sin desajuste de versiones)
// Imágenes y fuentes: stale-while-revalidate (carga ultrarrápida)

const STATIC_CACHE_NAME = 'vcv-static-v3';

self.addEventListener('install', function(event) {
    self.skipWaiting();
});

self.addEventListener('activate', function(event) {
    event.waitUntil(
        caches.keys().then(function(keys) {
            return Promise.all(
                keys.filter(k => k.startsWith('vcv-static-') && k !== STATIC_CACHE_NAME)
                    .map(k => caches.delete(k))
            );
        }).then(() => clients.claim())
    );
});

self.addEventListener('fetch', function(event) {
    const req = event.request;
    if (!req || req.method !== 'GET') return;

    let url;
    try {
        url = new URL(req.url);
    } catch (_) {
        return;
    }

    if (url.origin !== self.location.origin) return;
    if (url.pathname.startsWith('/api/')) return;

    // Documentos HTML: red primero con respaldo en caché si no hay conexión
    if (req.mode === 'navigate' || url.pathname === '/' || url.pathname.endsWith('.html')) {
        event.respondWith(
            fetch(req).then(function(networkRes) {
                if (networkRes && networkRes.ok) {
                    const copy = networkRes.clone();
                    caches.open(STATIC_CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
                }
                return networkRes;
            }).catch(function() {
                return caches.match(req).then(cached => cached || caches.match('/'));
            })
        );
        return;
    }

    // CSS y JS: red primero con respaldo en caché (evita desajustes HTML nuevo vs JS viejo)
    const isCodeAsset = url.pathname.startsWith('/css/') || url.pathname.startsWith('/js/');
    if (isCodeAsset) {
        event.respondWith(
            caches.open(STATIC_CACHE_NAME).then(function(cache) {
                return fetch(req).then(function(networkRes) {
                    if (networkRes && networkRes.ok) {
                        cache.put(req, networkRes.clone()).catch(() => {});
                    }
                    return networkRes;
                }).catch(function() {
                    return cache.match(req);
                });
            })
        );
        return;
    }

    // Imágenes y fuentes: Stale-While-Revalidate
    const isMediaAsset = url.pathname.startsWith('/files/images/') ||
        url.pathname.startsWith('/files/fonts/');
    if (!isMediaAsset) return;

    event.respondWith(
        caches.open(STATIC_CACHE_NAME).then(function(cache) {
            return cache.match(req).then(function(cachedRes) {
                const fetchPromise = fetch(req).then(function(networkRes) {
                    if (networkRes && networkRes.ok) {
                        cache.put(req, networkRes.clone()).catch(() => {});
                    }
                    return networkRes;
                }).catch(() => cachedRes);

                return cachedRes || fetchPromise;
            });
        })
    );
});

function formatLocalHora(ts) {
    const n = Number(ts);
    if (!n || isNaN(n)) return null;
    const d = new Date(n);
    if (isNaN(d.getTime())) return null;
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
}

function applyLocalTimes(text, localTimes) {
    if (!text || !Array.isArray(localTimes)) return text;
    let out = String(text);
    for (let i = 0; i < localTimes.length; i++) {
        const item = localTimes[i];
        if (!item || !item.ts || !item.fallback) continue;
        const hhmm = formatLocalHora(item.ts);
        if (!hhmm) continue;
        const fb = String(item.fallback);
        const prefix = fb.toLowerCase().startsWith('las ') ? 'las ' : '';
        out = out.split(fb).join(prefix + hhmm);
    }
    return out;
}

self.addEventListener('push', function(event) {
    let title = '🏐 Fantasy VCV';
    let body = '¡Tienes una nueva actualización de partido en VCV Play!';
    let payloadData = { url: '/' };

    if (event.data) {
        try {
            const data = event.data.json();
            if (data.title) title = data.title;
            if (data.body) body = data.body;
            if (data.data) payloadData = data.data;
        } catch (e) {
            try {
                const text = event.data.text();
                if (text) body = text;
            } catch(e2) {}
        }
    }

    if (payloadData && Array.isArray(payloadData.local_times) && payloadData.local_times.length > 0) {
        title = applyLocalTimes(title, payloadData.local_times);
        body = applyLocalTimes(body, payloadData.local_times);
    }

    const notifTag = payloadData.tag || (payloadData.id_partido ? 'vcv-match-' + payloadData.id_partido : (payloadData.tipo ? 'vcv-' + payloadData.tipo : 'vcv-match-alert'));
    const options = {
        body: body,
        icon: 'files/images/icon_192.png',
        badge: 'files/images/icon_192.png',
        vibrate: [200, 100, 200, 100, 200, 100, 200],
        data: payloadData,
        tag: notifTag,
        renotify: true
    };

    event.waitUntil(
        self.registration.showNotification(title, options)
    );
});

self.addEventListener('notificationclick', function(event) {
    event.notification.close();
    const payloadData = event.notification.data || {};
    const targetUrl = payloadData.url || '/';

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clientList) {
            for (let i = 0; i < clientList.length; i++) {
                const client = clientList[i];
                if ('focus' in client) {
                    if (payloadData.action === 'abrirSolicitudesAdmin' || (payloadData.url && payloadData.url.includes('admin_tab=solicitudes'))) {
                        client.postMessage({ action: 'abrirSolicitudesAdmin' });
                    } else if (payloadData.action === 'abrirSolicitudesResetAdmin' || (payloadData.url && payloadData.url.includes('admin_tab=usuarios'))) {
                        client.postMessage({ action: 'abrirSolicitudesResetAdmin' });
                    } else if (payloadData.id_partido) {
                        client.postMessage({ action: 'scrollToPartido', id_partido: payloadData.id_partido });
                    }
                    return client.focus();
                }
            }
            if (clients.openWindow) {
                return clients.openWindow(targetUrl);
            }
        })
    );
});
