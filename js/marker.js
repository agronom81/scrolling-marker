function attachScrollMarker(viewport = window) {
	const isPage = viewport === window;
	const getScrollTop = () => isPage ? window.scrollY : viewport.scrollTop;
	const getHeight = () => isPage ? window.innerHeight : viewport.clientHeight;
	let settings = { ...markerDefaults };
	const marker = document.createElement('div');
	marker.setAttribute('aria-hidden', 'true');
	Object.assign(marker.style, {
		position: 'absolute',
		left: '0',
		right: '0',
		zIndex: '2147483647',
		pointerEvents: 'none',
		display: 'none',
	});
	applyMarkerAppearance(marker, settings);
	if (isPage) {
		marker.style.position = 'fixed';
		document.documentElement.append(marker);
	} else {
		// The overlay is a sibling of the scrolling element, so it stays in place.
		viewport.parentElement.querySelector('[data-marker-overlay]').append(marker);
	}

	let anchorScrollY = getScrollTop();
	let previousScrollY = anchorScrollY;
	let manualAnchorY;
	let resetTimer;

	function resetMarker() {
		window.clearTimeout(resetTimer);
		anchorScrollY = getScrollTop();
		previousScrollY = anchorScrollY;
		manualAnchorY = undefined;
		marker.style.display = 'none';
	}

	function updateManualMarker() {
		if (manualAnchorY === undefined) return;
		const top = manualAnchorY - getScrollTop();
		marker.style.top = `${top}px`;
		marker.style.display = top + settings.thickness > 0 && top < getHeight() ? 'block' : 'none';
	}

	function handleResize() {
		if (settings.mode === 'manual') {
			updateManualMarker();
		} else {
			resetMarker();
		}
	}

	function applySettings(updatedSettings) {
		const hasChanges = Object.keys(updatedSettings).some((key) => updatedSettings[key] !== settings[key]);
		if (!hasChanges) return;

		const previousMode = settings.mode;
		settings = { ...settings, ...updatedSettings };
		applyMarkerAppearance(marker, settings);
		if (settings.mode === 'manual' && previousMode === 'manual') {
			updateManualMarker();
		} else {
			resetMarker();
		}
	}

	chrome.storage.local.get(markerDefaults).then(applySettings).catch(console.error);
	chrome.storage.local.onChanged.addListener((changes) => {
		const updatedSettings = {};
		for (const key of Object.keys(markerDefaults)) {
			if (Object.hasOwn(changes, key)) {
				updatedSettings[key] = changes[key].newValue ?? markerDefaults[key];
			}
		}
		applySettings(updatedSettings);
	});

	viewport.addEventListener('click', (event) => {
		if (settings.mode !== 'manual' || event.button !== 0 || event.detail === 0) return;
		const viewportTop = isPage ? 0 : viewport.getBoundingClientRect().top + viewport.clientTop;
		manualAnchorY = getScrollTop() + event.clientY - viewportTop;
		updateManualMarker();
	}, { capture: true, passive: true });

	viewport.addEventListener('scroll', () => {
		if (settings.mode === 'manual') {
			updateManualMarker();
			return;
		}

		const scrollY = getScrollTop();
		if (scrollY === previousScrollY) return;

		const scrollingDown = scrollY > previousScrollY;
		previousScrollY = scrollY;

		// Keep the line at the edge of the reference viewport as the page moves.
		const height = getHeight();
		const edge = scrollingDown ? height : -settings.thickness;
		const top = anchorScrollY - scrollY + edge;

		if (top + settings.thickness <= 0 || top >= height) {
			resetMarker();
			return;
		}

		marker.style.top = `${top}px`;
		marker.style.display = 'block';
		window.clearTimeout(resetTimer);
		resetTimer = window.setTimeout(resetMarker, settings.delaySeconds * 1000);
	}, { passive: true });

	if (isPage) {
		window.addEventListener('resize', handleResize);
	} else {
		new ResizeObserver(handleResize).observe(viewport);
	}
	return resetMarker;
}

if (location.protocol === 'chrome-extension:') {
	attachScrollMarker(document.getElementById('pdf-scroll'));
} else {
	attachScrollMarker();
}
