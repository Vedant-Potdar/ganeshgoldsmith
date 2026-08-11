// This is the Service Worker that makes the App Installable
self.addEventListener('install', (e) => {
    console.log('[Service Worker] Installed successfully.');
});

self.addEventListener('fetch', (e) => {
    // Leave blank. Required to pass PWA installation criteria.
});