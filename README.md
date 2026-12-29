# Marker scrolling

Marker scrolling is a Chrome extension that helps you pick up where you left off when scrolling a web page. By default, a red, 5 px line marks the previous bottom edge when scrolling down and the previous top edge when scrolling up. The line disappears after two seconds without scrolling.

Click the toolbar icon and open **Settings** to choose a solid color or a two-color gradient, adjust line thickness and opacity, and set the time before the line disappears. You can preview the line before saving. Chrome stores your preferences locally and applies them to pages where the extension is already active.

The extension uses Manifest V3 and adds the marker to HTTP and HTTPS pages. It does not track your activity.

## Read PDFs with the marker

1. In **Settings**, select **Enable PDF.js** and wait for the cache check to finish. Expand **PDF.js cache files** to see the result for each file. Use **Reload cache** to refresh all the bundled files.
2. From the toolbar popup, select **Open PDF with marker**. If Chrome is displaying a PDF, the extension opens that document in a new tab. From any other page, select a local PDF in the file picker.

Enable **Allow access to file URLs** in the extension’s details to reopen a local PDF from Chrome’s native viewer. You can select a local file in the file picker without that permission.

The PDF viewer supports page selection, zoom, fit width, fit page, and rotation. Text notes, drawings, and highlights share Undo and Redo. Edits are kept in the viewer tab.

The packaged Mozilla PDF.js `pdfjs-dist` 6.5.438 files are cached locally at activation. PDF.js requests an online PDF from its original address and processes local files in the browser. **Disable PDF.js and clear cache** removes the asset cache.

## Load the extension locally

1. Clone or download this repository.
2. In Chrome, open `chrome://extensions` and enable **Developer mode**.
3. Select **Load unpacked** and choose the repository folder containing `manifest.json`.
4. Open a long web page and scroll in both directions to try the marker.

After editing the source, reload the extension on `chrome://extensions`, then refresh the page you are testing. The source runs directly in Chrome with no build step or dependencies to install.
