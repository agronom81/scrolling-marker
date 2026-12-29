const pdfHandoffCache = 'marker-pdf-file-handoff';

function pdfHandoffUrl(id) {
	return new URL(encodeURIComponent(id), 'https://marker-scrolling.invalid/pdf-file/').href;
}

async function saveSelectedPdf(file) {
	const id = crypto.randomUUID();
	const cache = await caches.open(pdfHandoffCache);
	const cutoff = Date.now() - 60 * 60 * 1000;
	for (const request of await cache.keys()) {
		const response = await cache.match(request);
		if (Number(response?.headers.get('X-Saved-At')) < cutoff) await cache.delete(request);
	}
	await cache.put(pdfHandoffUrl(id), new Response(file, {
		headers: {
			'Content-Type': 'application/pdf',
			'X-File-Name': encodeURIComponent(file.name),
			'X-Saved-At': String(Date.now()),
		},
	}));
	return id;
}

async function takeSelectedPdf(id) {
	const cache = await caches.open(pdfHandoffCache);
	const key = pdfHandoffUrl(id);
	const response = await cache.match(key);
	if (!response) throw new Error('Select the local PDF again.');
	await cache.delete(key);
	return {
		name: decodeURIComponent(response.headers.get('X-File-Name')),
		data: new Uint8Array(await response.arrayBuffer()),
	};
}
