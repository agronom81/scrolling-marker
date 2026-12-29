const previewWidth = 116;
const previewHeight = 136;

export function setupPdfSidebar(viewer, eventBus) {
	const toggle = document.getElementById('pdf-toggle-sidebar');
	const sidebar = document.getElementById('pdf-sidebar');
	const list = document.getElementById('pdf-thumbnails');
	const overlayLayout = matchMedia('(max-width: 40rem)');
	const thumbnails = [];
	const renderTasks = new Set();
	let currentThumbnail;

	const observer = new IntersectionObserver((entries) => {
		for (const { target, isIntersecting } of entries) {
			if (!isIntersecting || sidebar.hidden || !list.contains(target)) continue;
			observer.unobserve(target);
			renderThumbnail(target, viewer.pdfDocument, viewer.pagesRotation);
		}
	}, { root: sidebar, rootMargin: '136px 0px' });

	async function renderThumbnail(button, pdf, rotation) {
		try {
			const page = await pdf.getPage(Number(button.dataset.page));
			if (!list.contains(button)) return;

			const pageRotation = (page.rotate + rotation) % 360;
			const original = page.getViewport({ scale: 1, rotation: pageRotation });
			const scale = Math.min(previewWidth / original.width, previewHeight / original.height);
			const pixelRatio = Math.min(window.devicePixelRatio, 2);
			const viewport = page.getViewport({ scale: scale * pixelRatio, rotation: pageRotation });
			const canvas = document.createElement('canvas');
			canvas.width = Math.ceil(viewport.width);
			canvas.height = Math.ceil(viewport.height);
			canvas.style.width = `${viewport.width / pixelRatio}px`;

			const task = page.render({ canvas, viewport });
			renderTasks.add(task);
			try {
				await task.promise;
				if (list.contains(button)) button.firstElementChild.append(canvas);
			} finally {
				renderTasks.delete(task);
			}
		} catch (error) {
			if (list.contains(button)) console.error('Could not render a page thumbnail.', error);
		}
	}

	function selectThumbnail(pageNumber = viewer.currentPageNumber) {
		currentThumbnail?.removeAttribute('aria-current');
		currentThumbnail = thumbnails[pageNumber - 1];
		currentThumbnail?.setAttribute('aria-current', 'page');
		if (!sidebar.hidden) currentThumbnail?.scrollIntoView({ block: 'nearest' });
	}

	function clearThumbnails() {
		observer.disconnect();
		list.replaceChildren();
		for (const task of renderTasks) task.cancel();
		thumbnails.length = 0;
		currentThumbnail = undefined;
	}

	function showThumbnails() {
		if (!thumbnails.length) {
			const items = document.createDocumentFragment();
			for (let pageNumber = 1; pageNumber <= viewer.pagesCount; pageNumber++) {
				const item = document.createElement('li');
				const button = document.createElement('button');
				button.type = 'button';
				button.className = 'pdf-thumbnail';
				button.dataset.page = pageNumber;
				button.setAttribute('aria-label', `Page ${pageNumber}`);

				const preview = document.createElement('span');
				preview.className = 'pdf-thumbnail-preview';
				preview.setAttribute('aria-hidden', 'true');
				button.append(preview, String(pageNumber));
				item.append(button);
				items.append(item);
				thumbnails.push(button);
				observer.observe(button);
			}
			list.append(items);
		}
		selectThumbnail();
	}

	function closeSidebar() {
		sidebar.hidden = true;
		toggle.setAttribute('aria-expanded', 'false');
	}

	toggle.addEventListener('click', () => {
		if (!sidebar.hidden) {
			closeSidebar();
			return;
		}
		sidebar.hidden = false;
		toggle.setAttribute('aria-expanded', 'true');
		showThumbnails();
		if (overlayLayout.matches) currentThumbnail?.focus({ preventScroll: true });
	});
	list.addEventListener('click', (event) => {
		const button = event.target.closest('button[data-page]');
		if (!button) return;
		viewer.currentPageNumber = Number(button.dataset.page);
		if (overlayLayout.matches) {
			closeSidebar();
			viewer.container.focus({ preventScroll: true });
		}
	});
	sidebar.addEventListener('keydown', (event) => {
		if (event.key !== 'Escape') return;
		closeSidebar();
		toggle.focus();
	});
	viewer.container.addEventListener('focusin', () => {
		if (overlayLayout.matches && !sidebar.hidden) closeSidebar();
	});
	eventBus.on('pagechanging', ({ pageNumber }) => selectThumbnail(pageNumber));
	eventBus.on('pagesdestroy', clearThumbnails);
	eventBus.on('pagesinit', () => {
		if (!sidebar.hidden) showThumbnails();
	});
	eventBus.on('rotationchanging', () => {
		clearThumbnails();
		if (!sidebar.hidden) showThumbnails();
	});
}
