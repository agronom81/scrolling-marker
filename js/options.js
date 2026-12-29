const form = document.getElementById('settings');
const controls = document.getElementById('controls');
const thickness = document.getElementById('thickness');
const gradientMode = document.getElementById('gradient');
const color = document.getElementById('color');
const colorLabel = document.getElementById('colorLabel');
const gradientEndRow = document.getElementById('gradientEndRow');
const gradientEndColor = document.getElementById('gradientEndColor');
const opacity = document.getElementById('opacity');
const opacityValue = document.getElementById('opacityValue');
const delaySeconds = document.getElementById('delaySeconds');
const preview = document.getElementById('preview');
const statusMessage = document.getElementById('status');

function readSettings() {
	return {
		thickness: thickness.valueAsNumber,
		color: color.value,
		useGradient: gradientMode.checked,
		gradientEndColor: gradientEndColor.value,
		opacity: opacity.valueAsNumber,
		delaySeconds: delaySeconds.valueAsNumber,
	};
}

function updatePreview() {
	const settings = readSettings();
	colorLabel.textContent = settings.useGradient ? 'Start color' : 'Line color';
	gradientEndRow.hidden = !settings.useGradient;
	opacityValue.value = `${settings.opacity}%`;
	opacity.setAttribute('aria-valuetext', opacityValue.value);
	applyMarkerAppearance(preview, {
		...settings,
		thickness: thickness.validity.valid ? settings.thickness : markerDefaults.thickness,
	});
}

chrome.storage.local.get(markerDefaults).then((settings) => {
	thickness.value = settings.thickness;
	color.value = settings.color;
	document.getElementById(settings.useGradient ? 'gradient' : 'solid').checked = true;
	gradientEndColor.value = settings.gradientEndColor;
	opacity.value = settings.opacity;
	delaySeconds.value = settings.delaySeconds;
	controls.disabled = false;
	updatePreview();
}).catch(() => {
	statusMessage.textContent = 'Could not load settings. Reload this page to try again.';
});

form.addEventListener('input', () => {
	statusMessage.textContent = '';
	updatePreview();
});

form.addEventListener('submit', async (event) => {
	event.preventDefault();
	const settings = readSettings();

	controls.disabled = true;
	statusMessage.textContent = '';
	try {
		await chrome.storage.local.set(settings);
		statusMessage.textContent = 'Settings saved.';
	} catch {
		statusMessage.textContent = 'Could not save settings. Try again.';
	} finally {
		controls.disabled = false;
	}
});
