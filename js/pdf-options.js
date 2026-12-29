const pdfControls = document.getElementById('pdf-controls');
const pdfToggle = document.getElementById('pdf-toggle');
const pdfReload = document.getElementById('pdf-reload');
const pdfProgress = document.getElementById('pdf-progress');
const pdfStatus = document.getElementById('pdf-status');
const pdfFileList = document.getElementById('pdf-files');
let pdfReady = false;

function showPdfStatus({ version, files, saved, enabled, ready }) {
	pdfReady = ready;
	pdfToggle.textContent = ready ? 'Disable PDF.js and clear cache' : 'Enable PDF.js';
	pdfReload.disabled = !enabled;
	pdfProgress.max = files.length;
	pdfProgress.value = saved.length;
	const cached = new Set(saved);
	pdfFileList.replaceChildren(...files.map((path) => {
		const item = document.createElement('li');
		item.textContent = `${cached.has(path) ? 'Saved' : 'Missing'} — ${path}`;
		return item;
	}));
	const summary = `PDF.js ${version}`;
	pdfStatus.textContent = ready
		? `${summary} is ready. All ${files.length} files are in the cache.`
		: `${summary} is off. ${saved.length} of ${files.length} files in the cache.`;
}

async function updatePdfCache(action) {
	pdfControls.disabled = true;
	try {
		const result = await navigator.locks.request('marker-pdfjs-settings', async () => {
			const current = await getPdfCacheStatus();
			const { version, files, saved, enabled, ready } = current;
			const name = pdfCacheName(version);
			if (action === 'disable') {
				await chrome.storage.local.remove(pdfEnabledKey);
				await caches.delete(name);
				return getPdfCacheStatus();
			}
			const reload = action === 'reload';
			if (reload ? !enabled : ready) return current;

			const cache = await caches.open(name);
			const cached = new Set(reload ? [] : saved);
			pdfProgress.max = files.length;
			pdfProgress.value = cached.size;
			const operation = reload ? 'Reloading' : 'Saving';
			for (const path of files) {
				if (cached.has(path)) continue;
				pdfStatus.textContent = `${operation} PDF.js files… ${cached.size} of ${files.length}`;
				const response = await fetch(pdfAssetUrl(path), { cache: reload ? 'reload' : 'default' });
				if (!response.ok) throw new Error(`Missing PDF.js file: ${path}`);
				await cache.put(pdfAssetCacheKey(path), response);
				cached.add(path);
				pdfProgress.value = cached.size;
			}
			pdfStatus.textContent = 'Checking saved PDF.js files…';
			const verified = await getPdfCacheStatus();
			if (verified.saved.length !== files.length) throw new Error('Some files are missing.');
			for (const oldCache of await caches.keys()) {
				if (oldCache.startsWith(pdfCachePrefix) && oldCache !== name) await caches.delete(oldCache);
			}
			await chrome.storage.local.set({ [pdfEnabledKey]: version });
			return getPdfCacheStatus();
		});
		showPdfStatus(result);
		if (action === 'reload' && result.ready) {
			pdfStatus.textContent = `Cache reloaded. All ${result.files.length} PDF.js files are ready.`;
		}
	} catch (error) {
		console.error(error);
		await getPdfCacheStatus().then(showPdfStatus).catch(console.error);
		pdfStatus.textContent = 'Could not update the PDF.js cache. Try again.';
	} finally {
		pdfControls.disabled = false;
	}
}

pdfToggle.addEventListener('click', () => updatePdfCache(pdfReady ? 'disable' : 'enable'));
pdfReload.addEventListener('click', () => updatePdfCache('reload'));
chrome.storage.local.onChanged.addListener((changes) => {
	if (!pdfControls.disabled && Object.hasOwn(changes, pdfEnabledKey)) {
		getPdfCacheStatus().then(showPdfStatus).catch(console.error);
	}
});
getPdfCacheStatus().then((status) => {
	showPdfStatus(status);
	pdfControls.disabled = false;
}).catch((error) => {
	console.error(error);
	pdfStatus.textContent = 'Could not read the PDF.js file list.';
});
