const pdfAssetRoot = chrome.runtime.getURL('vendor/pdfjs/');
const pdfEnabledKey = 'pdfEnabledVersion';
const pdfCachePrefix = 'marker-pdfjs-';
const pdfAssets = fetch(new URL('assets.json', pdfAssetRoot)).then(async (response) => {
	if (!response.ok) throw new Error('The PDF.js file list could not be loaded.');
	return response.json();
});

function pdfCacheName(version) {
	return pdfCachePrefix + version;
}

function pdfAssetUrl(path) {
	return new URL(path, pdfAssetRoot).href;
}

// Cache Storage accepts HTTP(S) keys. These reserved URLs are never fetched.
function pdfAssetCacheKey(path) {
	return new URL(path, 'https://marker-scrolling.invalid/pdfjs/').href;
}

async function getPdfCacheStatus() {
	const { version, files } = await pdfAssets;
	const name = pdfCacheName(version);
	const stored = await chrome.storage.local.get(pdfEnabledKey);
	const requests = await caches.has(name) ? await (await caches.open(name)).keys() : [];
	const cached = new Set(requests.map((request) => request.url));
	const saved = files.filter((path) => cached.has(pdfAssetCacheKey(path)));
	const enabled = stored[pdfEnabledKey] === version;
	return { version, files, saved, enabled, ready: enabled && saved.length === files.length };
}
