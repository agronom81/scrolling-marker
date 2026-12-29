document.getElementById('settings').addEventListener('click', async () => {
	await chrome.runtime.openOptionsPage();
	window.close();
});

const markerMode = document.getElementById('marker-mode');
const markerModeStatus = document.getElementById('marker-mode-status');
let savedMode = markerDefaults.mode;

function showMarkerMode(mode) {
	savedMode = mode;
	document.getElementById(mode === 'manual' ? 'mode-manual' : 'mode-auto').checked = true;
}

chrome.storage.local.get({ mode: markerDefaults.mode }).then(({ mode }) => {
	showMarkerMode(mode);
	markerMode.disabled = false;
}).catch(() => {
	markerModeStatus.textContent = 'Could not load the marker mode. Reopen the popup to try again.';
});

markerMode.addEventListener('change', async (event) => {
	markerModeStatus.textContent = '';
	try {
		await chrome.storage.local.set({ mode: event.target.value });
	} catch {
		showMarkerMode(savedMode);
		markerModeStatus.textContent = 'Could not save the marker mode. Try again.';
	}
});

const openPdf = document.getElementById('open-pdf');
const pdfFile = document.getElementById('pdf-file');
const pdfPopupStatus = document.getElementById('pdf-popup-status');
let currentPdfUrl;

async function findOpenPdf() {
	const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
	if (!tab?.url || !/^(https?|file):/.test(tab.url)) return;

	try {
		const [{ result }] = await chrome.scripting.executeScript({
			target: { tabId: tab.id },
			func: () => {
				if (document.contentType === 'application/pdf') return true;
				const embed = document.body?.firstElementChild;
				return document.body?.childElementCount === 1 && embed.matches(
					'embed[type="application/pdf"], embed[type="application/x-google-chrome-pdf"], iframe[name="plugin"]'
				);
			},
		});
		if (result) return tab.url;
	} catch {
		// Chrome can block script injection into the native viewer.
		if (/\.pdf$/i.test(new URL(tab.url).pathname)) return tab.url;
	}
}

async function refreshPdfButton() {
	openPdf.disabled = true;
	const { ready } = await getPdfCacheStatus();
	currentPdfUrl = ready ? await findOpenPdf() : undefined;
	pdfPopupStatus.textContent = ready ? '' : 'Enable PDF.js in Settings to open PDFs with the marker.';
	openPdf.disabled = !ready;
}

async function openPdfViewer(params) {
	const viewer = new URL(chrome.runtime.getURL('pdf.html'));
	viewer.hash = new URLSearchParams(params);
	await chrome.tabs.create({ url: viewer.href });
	window.close();
}

openPdf.addEventListener('click', () => {
	if (currentPdfUrl) {
		openPdfViewer({ url: currentPdfUrl }).catch(showPdfError);
	} else {
		pdfFile.click();
	}
});

pdfFile.addEventListener('change', async () => {
	const [file] = pdfFile.files;
	if (!file) return;
	pdfFile.value = '';
	openPdf.disabled = true;
	let id;
	try {
		id = await saveSelectedPdf(file);
		await openPdfViewer({ id });
	} catch (error) {
		if (id) await caches.open(pdfHandoffCache).then((cache) => cache.delete(pdfHandoffUrl(id))).catch(console.error);
		showPdfError(error);
		openPdf.disabled = false;
	}
});

function showPdfError(error) {
	console.error(error);
	pdfPopupStatus.textContent = 'Could not open the PDF viewer. Try again.';
}

chrome.storage.local.onChanged.addListener((changes) => {
	if (Object.hasOwn(changes, 'mode')) showMarkerMode(changes.mode.newValue ?? markerDefaults.mode);
	if (Object.hasOwn(changes, pdfEnabledKey)) refreshPdfButton().catch(showPdfError);
});
refreshPdfButton().catch(showPdfError);
