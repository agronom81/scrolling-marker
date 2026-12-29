import { AnnotationMode } from '../vendor/pdfjs/build/pdf.min.mjs';

export async function printPdf(pdf, rotation) {
	const pages = document.getElementById('pdf-print-pages');
	const pageStyles = document.createElement('style');
	const canvas = document.createElement('canvas');
	const imageUrls = [];
	const pageSizes = new Map();
	const printOptions = {
		intent: 'print',
		annotationMode: AnnotationMode.ENABLE_STORAGE,
		printAnnotationStorage: pdf.annotationStorage.print,
		optionalContentConfigPromise: pdf.getOptionalContentConfig({ intent: 'print' }),
	};

	try {
		for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
			const page = await pdf.getPage(pageNumber);
			const pageRotation = (page.rotate + rotation) % 360;
			const viewport = page.getViewport({ scale: 1, rotation: pageRotation });
			const scale = Math.min(150 / 72, 4096 / Math.max(viewport.width, viewport.height));
			const printViewport = page.getViewport({ scale, rotation: pageRotation });
			canvas.width = Math.ceil(printViewport.width);
			canvas.height = Math.ceil(printViewport.height);
			await page.render({ canvas, viewport: printViewport, ...printOptions }).promise;

			const blob = await new Promise((resolve) => canvas.toBlob(resolve));
			if (!blob) throw new Error(`Could not prepare page ${pageNumber} for printing.`);
			const url = URL.createObjectURL(blob);
			imageUrls.push(url);
			const image = new Image();
			image.src = url;
			await image.decode();

			const size = `${viewport.width}pt ${viewport.height}pt`;
			if (!pageSizes.has(size)) pageSizes.set(size, `pdf-sheet-${pageSizes.size}`);
			const sheet = document.createElement('div');
			sheet.style.page = pageSizes.get(size);
			// Leave room for the browser to round the paper size down.
			sheet.style.height = `calc(${viewport.height}pt - 1px)`;
			sheet.append(image);
			pages.append(sheet);
		}

		pageStyles.textContent = [...pageSizes].map(([size, name]) =>
			`@page ${name} { size: ${size}; margin: 0; }`
		).join('\n');
		document.head.append(pageStyles);
		document.body.classList.add('pdf-printing');
		window.print();
	} finally {
		document.body.classList.remove('pdf-printing');
		pageStyles.remove();
		pages.replaceChildren();
		for (const url of imageUrls) URL.revokeObjectURL(url);
		canvas.width = canvas.height = 0;
	}
}
