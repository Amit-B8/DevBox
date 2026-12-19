# Testing Document Scanner

Route: `/research/document-scanner/`. No camera or photos are accessed until the user chooses to open the camera or upload files. All image and PDF work stays in the browser; no microphone, OCR service, uploads, or persistent scan storage are used.

## Computer

1. Run `npm run dev` and open `http://localhost:3000/research/document-scanner/`.
2. Tap Choose photos to import two pages. Tap a thumbnail to edit it, then drag the crop box corners directly on the photo. Rotate it and confirm the crop stays aligned. Filters and Reset edits are under More options. Save and check the PDF matches the selection. Cancel a second edit and confirm it is discarded. Focus a corner and use arrow keys (Shift for larger steps) to test keyboard cropping.
3. Tap Add another page after importing enough pages to scroll the screen. Camera/gallery choices should scroll into view automatically, without losing existing pages. Retake a page using camera or gallery and confirm its position and the other pages stay unchanged. A failed or cancelled retake must preserve the old page.
4. Use Up/Down controls on touch or keyboard. On desktop, drag a page using its Drag to move handle and drop it on another page. Moves should insert the page in the target position, not swap unrelated pages. Remove a page; check that focus stays useful.
5. Open PDF options for A4, Letter, Fit to photo, and filename controls. Create the PDF. Check the actual downloaded document for page count, order, crop, rotation, legibility, and filename (default `devbox-scan.pdf`).
6. Tap Open camera. Check that the browser asks for camera permission if it has not been granted already. Use the circular shutter to capture a page with a webcam. The webcam indicator should turn off after capture. Add another page and capture again; both pages should remain in one document.
7. Reopen the camera, close it, hide the tab, and navigate away in separate trials. Each should stop the camera. Deny permission and confirm photo uploads still work. Cancel while the permission prompt is pending; if permission is granted later, the stream should stop immediately.
8. Share PDF should pass a real PDF attachment to the native share sheet when file sharing is supported. Try sharing twice, cancelling, and using a device without file sharing. No backend or `mailto:` attachment trick is used. When unsupported, download the PDF and attach it manually.
9. Download PDF should leave the scanner available in its original tab. Download behavior varies: a browser may show a PDF preview; use its Share/Save control and return to the scanner. The UI reports a download request, never a confirmed save or email delivery.
10. Edit or remove a page after creating a PDF. Its old save/share controls should disappear. Clear all pages must ask for confirmation: No or Escape preserves the pages and PDF; Yes removes them. Refreshing should not restore scans.

## Phone

Live camera needs HTTPS. `http://192.168.x.x:3000` on Wi-Fi normally cannot use the live camera; desktop `localhost` is treated differently ([browser security requirements](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia#privacy_and_security)). Test camera behavior on an HTTPS branch preview or a trusted local HTTPS setup. Do not publish a preview without reviewing the feature first.

- Test iOS Safari and Android Chrome on actual devices: rear camera selection, portrait/landscape capture, permission denied, switching cameras where supported, backgrounding the browser, returning to it, and the circular shutter. Confirm the PDF matches the visible image orientation (no extra mirroring or rotation).
- Capture several pages, tap Add another page between captures, reorder them, and generate one PDF. Tap Share PDF and choose Mail/Gmail, Messages, or AirDrop if installed/available. Check the received attachment's bytes, page order, filename, and readability; cancel the share sheet and confirm the scanner still has every page.
- Test unsupported file sharing, blocked permission, and a share sheet with no suitable email app. The fallback is Download PDF followed by manual attachment, with no false claim of sending mail. iOS may open a PDF preview instead of saving automatically. Confirm Save to Files from the preview works and the original scanner tab remains available.
- Check the camera, thumbnail grid, draggable crop corners, page actions, PDF options, clear confirmation, and Save/Cancel row at 320px, 375px, 390px, and 430px widths. Dragging a crop corner should resize the selection without scrolling. Zoom and scroll outside the handles as needed. Page ordering can use desktop dragging or Up/Down controls on touch/keyboard.
- Take a photo of small printed text and inspect the PDF. Try poor lighting and skewed paper so the manual limitations are clear. There is no automatic perspective correction or edge detection.
- JPEG, PNG, and WebP are supported. HEIC photos must be exported as JPEG first. Very large photos can exceed the 24-megapixel input limit. Capture/upload normal-size photos rather than high-resolution 48MP originals.

## Automated checks

`npm run test:file-tools` covers crop dimensions, rotation geometry, filter pixels, invalid edits, filename safety, and file-sharing capability checks. After `npm run build`, run `npm run test:e2e -- tests/e2e/document-scanner.spec.ts`. Browser tests use generated images and simulated camera/share APIs to check multipage capture, gallery/retake behavior, ordering, actual PDF bytes/page geometry, downloads, canceled/failed/unsupported sharing, permission denial and late permission, camera cleanup, keyboard controls, and phone widths. Real-camera focus/orientation and native Mail/Gmail/AirDrop/Save to Files integration are not proven by simulated Chromium tests; perform the real-device checks above.

Browser references: [file sharing and user activation](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share), [file capability detection](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/canShare), and [browser download behavior](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/a#download).
