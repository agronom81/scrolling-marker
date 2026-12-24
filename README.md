# Marker scrolling

Marker scrolling is a Chrome extension that helps you pick up where you left off when scrolling a web page. A red line marks the previous bottom edge when scrolling down and the previous top edge when scrolling up. After two seconds without scrolling, the line resets to the viewport edge.

The extension uses Manifest V3 and runs on HTTP and HTTPS pages. It does not track your activity or send data over the network.

## Load the extension locally

1. Clone or download this repository.
2. In Chrome, open `chrome://extensions` and enable **Developer mode**.
3. Select **Load unpacked** and choose the repository folder containing `manifest.json`.
4. Open a long web page and scroll in both directions to try the marker.

After editing the source, reload the extension on `chrome://extensions`, then refresh the page you are testing. The source runs directly in Chrome with no build step or dependencies to install.
