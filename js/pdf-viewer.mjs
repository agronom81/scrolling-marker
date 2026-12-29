import { AnnotationEditorType, getDocument, GlobalWorkerOptions, PasswordResponses } from '../vendor/pdfjs/build/pdf.min.mjs';
import { DownloadManager, EventBus, PDFLinkService, PDFViewer } from '../vendor/pdfjs/web/pdf_viewer.mjs';
import { printPdf } from './pdf-print.mjs';
import { setupPdfToolbar } from './pdf-toolbar.mjs';
import { setupPdfSidebar } from './pdf-sidebar.mjs';

GlobalWorkerOptions.workerSrc = pdfAssetUrl('build/pdf.worker.min.mjs');

const chooseFile = document.getElementById('pdf-choose');
const fileInput = document.getElementById('pdf-local');
const documentName = document.getElementById('pdf-name');
const status = document.getElementById('pdf-viewer-status');
const container = document.getElementById('pdf-scroll');
const output = document.getElementById('pdf-output');
const downloadManager = new DownloadManager();
const eventBus = new EventBus();
const linkService = new PDFLinkService({ eventBus, externalLinkTarget: 2 });
const viewer = new PDFViewer({
	container,
	eventBus,
	linkService,
	annotationEditorMode: AnnotationEditorType.NONE,
	annotationEditorHighlightColors: 'yellow=#fff066,green=#70e6a1,blue=#80dfff,pink=#ffbce1',
	imageResourcesPath: pdfAssetUrl('web/images/'),
});
linkService.setViewer(viewer);
let loadingTask;
let editorManager;
let initialHash = '';

eventBus.on('pagesinit', () => {
	viewer.currentScaleValue = 'page-width';
	if (initialHash) linkService.setHash(initialHash);
	status.textContent = '';
	output.disabled = false;
	container.focus({ preventScroll: true });
});
eventBus.on('annotationeditoruimanager', ({ uiManager }) => { editorManager = uiManager; });
const resetToolbar = setupPdfToolbar(viewer, eventBus);
setupPdfSidebar(viewer, eventBus);
eventBus.on('pagerendered', ({ error }) => {
	if (error) showError(error);
});

async function openDocument(source) {
	const { version, ready } = await getPdfCacheStatus();
	if (!ready) throw new Error('Enable PDF.js in the extension settings first.');

	output.disabled = true;
	editorManager = null;
	viewer.setDocument(null);
	linkService.setDocument(null);
	resetToolbar();
	await loadingTask?.destroy();
	const cache = await caches.open(pdfCacheName(version));
	class CachedBinaryDataFactory {
		async fetch({ kind, filename }) {
			const directories = { cMapUrl: 'cmaps', standardFontDataUrl: 'standard_fonts', wasmUrl: 'wasm' };
			const path = `${directories[kind]}/${filename}`;
			const response = await cache.match(pdfAssetCacheKey(path)) ?? await fetch(pdfAssetUrl(path));
			if (!response.ok) throw new Error(`Missing PDF.js resource: ${filename}`);
			return new Uint8Array(await response.arrayBuffer());
		}
	}

	documentName.textContent = source.name;
	document.title = source.name;
	status.textContent = 'Loading PDF…';
	initialHash = source.hash ?? '';
	loadingTask = getDocument({
		...(source.data ? { data: source.data } : { url: source.url, withCredentials: true }),
		cMapUrl: pdfAssetUrl('cmaps/'),
		standardFontDataUrl: pdfAssetUrl('standard_fonts/'),
		wasmUrl: pdfAssetUrl('wasm/'),
		iccUrl: pdfAssetUrl('iccs/'),
		useWorkerFetch: false,
		BinaryDataFactory: CachedBinaryDataFactory,
	});
	loadingTask.onPassword = (submit, reason) => {
		const password = window.prompt(reason === PasswordResponses.INCORRECT_PASSWORD
			? 'Incorrect password. Enter the PDF password.'
			: 'Enter the PDF password.');
		if (password === null) submit(new Error('Opening the password-protected PDF was cancelled.'));
		else submit(password);
	};
	const pdf = await loadingTask.promise;
	linkService.setDocument(pdf, source.url);
	viewer.setDocument(pdf);
}

function showError(error) {
	console.error(error);
	status.textContent = error.message || 'Could not open this PDF.';
}

async function runOutputAction(message, action) {
	const pdf = viewer.pdfDocument;
	if (!pdf || output.disabled) return;

	output.disabled = chooseFile.disabled = true;
	status.textContent = message;
	try {
		editorManager?.endCurrentEditing();
		await action(pdf);
		status.textContent = '';
	} catch (error) {
		showError(error);
	} finally {
		output.disabled = chooseFile.disabled = false;
	}
}

document.getElementById('pdf-save').addEventListener('click', () => {
	runOutputAction('Saving PDF…', async (pdf) => {
		const filename = documentName.textContent.replace(/\.pdf$/i, '') + '-annotated.pdf';
		const data = await (pdf.annotationStorage.size ? pdf.saveDocument() : pdf.getData());
		downloadManager.downloadData(data, filename, 'application/pdf');
	});
});
document.getElementById('pdf-print').addEventListener('click', () => {
	runOutputAction('Preparing PDF for printing…', (pdf) => printPdf(pdf, viewer.pagesRotation));
});

chooseFile.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', async () => {
	const [file] = fileInput.files;
	if (!file) return;
	fileInput.value = '';
	chooseFile.disabled = true;
	try {
		history.replaceState(null, '', location.pathname);
		await openDocument({ name: file.name, data: new Uint8Array(await file.arrayBuffer()) });
	} catch (error) {
		showError(error);
	} finally {
		chooseFile.disabled = false;
	}
});

async function openInitialPdf() {
	const params = new URLSearchParams(location.hash.slice(1));
	if (params.has('id')) {
		const source = await takeSelectedPdf(params.get('id'));
		history.replaceState(null, '', location.pathname);
		await openDocument(source);
		return;
	}
	if (params.has('url')) {
		const url = new URL(params.get('url'));
		if (!['http:', 'https:', 'file:'].includes(url.protocol)) throw new Error('Select a PDF file to open it.');
		if (url.protocol === 'file:' && !await chrome.extension.isAllowedFileSchemeAccess()) {
			throw new Error('Allow access to file URLs in the extension details, or choose the PDF file above.');
		}
		const hash = url.hash.slice(1);
		url.hash = '';
		await openDocument({ name: url.pathname.split('/').pop() || 'PDF with marker', url: url.href, hash });
		return;
	}
	status.textContent = 'Choose a PDF file to begin.';
}

chooseFile.disabled = true;
openInitialPdf().catch(showError).finally(() => {
	chooseFile.disabled = false;
});
