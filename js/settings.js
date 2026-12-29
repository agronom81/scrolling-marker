const markerDefaults = Object.freeze({
	mode: 'auto',
	thickness: 5,
	color: '#ff0000',
	useGradient: false,
	gradientEndColor: '#ff9500',
	opacity: 100,
	delaySeconds: 2,
});

function applyMarkerAppearance(marker, settings) {
	marker.style.height = `${settings.thickness}px`;
	marker.style.background = settings.useGradient
		? `linear-gradient(to right, ${settings.color}, ${settings.gradientEndColor})`
		: settings.color;
	marker.style.opacity = settings.opacity / 100;
}
