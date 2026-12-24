(() => {
	const markerHeight = 5;
	const resetDelay = 2000;
	const marker = document.createElement('div');
	marker.setAttribute('aria-hidden', 'true');
	Object.assign(marker.style, {
		position: 'fixed',
		left: '0',
		right: '0',
		height: `${markerHeight}px`,
		backgroundColor: 'red',
		zIndex: '2147483647',
		pointerEvents: 'none',
		display: 'none',
	});
	document.documentElement.append(marker);

	let anchorScrollY = window.scrollY;
	let previousScrollY = anchorScrollY;
	let resetTimer;

	function resetMarker() {
		window.clearTimeout(resetTimer);
		anchorScrollY = window.scrollY;
		previousScrollY = anchorScrollY;
		marker.style.display = 'none';
	}

	window.addEventListener('scroll', () => {
		const scrollY = window.scrollY;
		if (scrollY === previousScrollY) return;

		const scrollingDown = scrollY > previousScrollY;
		previousScrollY = scrollY;

		// Keep the line at the edge of the reference viewport as the page moves.
		const edge = scrollingDown ? window.innerHeight : -markerHeight;
		const top = anchorScrollY - scrollY + edge;

		if (top + markerHeight <= 0 || top >= window.innerHeight) {
			resetMarker();
			return;
		}

		marker.style.top = `${top}px`;
		marker.style.display = 'block';
		window.clearTimeout(resetTimer);
		resetTimer = window.setTimeout(resetMarker, resetDelay);
	}, { passive: true });

	window.addEventListener('resize', resetMarker);
})();
