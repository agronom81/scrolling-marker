import { AnnotationEditorParamsType, AnnotationEditorType } from '../vendor/pdfjs/build/pdf.min.mjs';

export function setupPdfToolbar(viewer, eventBus) {
	const control = (name) => document.getElementById(`pdf-${name}`);
	const navigation = control('navigation');
	const page = control('page-number');
	const pageCount = control('page-count');
	const zoom = control('zoom');
	const fitWidth = control('fit-width');
	const fitPage = control('fit-page');
	const annotations = control('annotations');
	const editorOptions = control('editor-options');
	const undo = control('undo');
	const redo = control('redo');
	const remove = control('delete-annotation');
	const tools = new Map([
		[AnnotationEditorType.FREETEXT, ['text', 'text-options']],
		[AnnotationEditorType.INK, ['draw', 'draw-options']],
		[AnnotationEditorType.HIGHLIGHT, ['highlight', 'highlight-options']],
	]);
	const params = new Map([
		[AnnotationEditorParamsType.FREETEXT_SIZE, control('text-size')],
		[AnnotationEditorParamsType.FREETEXT_COLOR, control('text-color')],
		[AnnotationEditorParamsType.INK_THICKNESS, control('draw-size')],
		[AnnotationEditorParamsType.INK_COLOR, control('draw-color')],
		[AnnotationEditorParamsType.HIGHLIGHT_COLOR, control('highlight-color')],
	]);

	function formattedZoom() {
		return Math.round(viewer.currentScale * 100);
	}

	function bindNumber(input, onChange) {
		input.addEventListener('keydown', (event) => {
			if (event.key === 'Enter') input.blur();
		});
		input.addEventListener('change', () => onChange(input.valueAsNumber));
	}

	function syncScale({ presetValue = viewer.currentScaleValue } = {}) {
		zoom.value = formattedZoom();
		fitWidth.setAttribute('aria-pressed', presetValue === 'page-width');
		fitPage.setAttribute('aria-pressed', presetValue === 'page-fit');
	}

	bindNumber(page, (value) => {
		if (Number.isInteger(value)) {
			viewer.currentPageNumber = Math.min(viewer.pagesCount, Math.max(1, value));
		}
		page.value = viewer.currentPageNumber;
	});
	bindNumber(zoom, (value) => {
		if (Number.isFinite(value)) viewer.currentScale = Math.min(25, Math.max(0.1, value / 100));
		syncScale();
	});
	control('zoom-out').addEventListener('click', () => viewer.decreaseScale());
	control('zoom-in').addEventListener('click', () => viewer.increaseScale());
	fitWidth.addEventListener('click', () => { viewer.currentScaleValue = 'page-width'; });
	fitPage.addEventListener('click', () => { viewer.currentScaleValue = 'page-fit'; });
	control('rotate').addEventListener('click', () => {
		const currentPage = viewer.currentPageNumber;
		viewer.pagesRotation += 90;
		viewer.currentPageNumber = currentPage;
	});

	eventBus.on('pagesinit', () => {
		navigation.disabled = false;
		page.max = viewer.pagesCount;
		page.value = viewer.currentPageNumber;
		pageCount.textContent = `/ ${viewer.pagesCount}`;
		page.setAttribute('aria-label', `Page number (1 to ${viewer.pagesCount})`);
		syncScale();
	});
	eventBus.on('pagechanging', ({ pageNumber }) => { page.value = pageNumber; });
	eventBus.on('scalechanging', syncScale);
	new ResizeObserver(() => {
		if (!navigation.disabled && ['page-width', 'page-fit'].includes(viewer.currentScaleValue)) {
			viewer.currentScaleValue = viewer.currentScaleValue;
		}
	}).observe(viewer.container);

	function setEditorMode(mode) {
		editorOptions.hidden = !tools.has(mode);
		for (const [toolMode, [button, options]] of tools) {
			const active = mode === toolMode;
			control(button).setAttribute('aria-pressed', active);
			control(options).hidden = !active;
		}
	}
	for (const [mode, [button]] of tools) {
		control(button).addEventListener('click', () => {
			viewer.annotationEditorMode = {
				mode: viewer.annotationEditorMode === mode ? AnnotationEditorType.NONE : mode,
			};
		});
	}
	for (const [type, input] of params) {
		input.addEventListener('change', () => {
			let value = input.value;
			if (input.type === 'number') {
				if (!Number.isFinite(input.valueAsNumber)) {
					input.value = input.defaultValue;
				}
				value = Math.min(Number(input.max), Math.max(Number(input.min), input.valueAsNumber));
				input.value = value;
			}
			eventBus.dispatch('switchannotationeditorparams', { type, value });
		});
	}
	for (const [button, name] of [[undo, 'undo'], [redo, 'redo'], [remove, 'delete']]) {
		button.addEventListener('click', () => eventBus.dispatch('editingaction', { name }));
	}

	eventBus.on('annotationeditoruimanager', () => { annotations.disabled = false; });
	eventBus.on('switchannotationeditormode', (options) => { viewer.annotationEditorMode = options; });
	eventBus.on('annotationeditormodechanged', ({ mode }) => setEditorMode(mode));
	eventBus.on('annotationeditorparamschanged', ({ details }) => {
		for (const [type, value] of details) {
			const input = params.get(type);
			if (input && (input.type !== 'color' || /^#[\da-f]{6}$/i.test(value))) input.value = value;
		}
	});
	eventBus.on('editingstateschanged', ({ details }) => {
		undo.disabled = !details.hasSomethingToUndo;
		redo.disabled = !details.hasSomethingToRedo;
		remove.disabled = !details.hasSelectedEditor;
	});

	return () => {
		navigation.disabled = true;
		page.value = '';
		pageCount.textContent = '';
		zoom.value = '';
		fitWidth.setAttribute('aria-pressed', false);
		fitPage.setAttribute('aria-pressed', false);
		annotations.disabled = true;
		undo.disabled = redo.disabled = remove.disabled = true;
		setEditorMode(AnnotationEditorType.NONE);
	};
}
