# Testing Document Scanner

Route: `/research/document-scanner/`. No camera or photos are accessed until the user chooses to open the camera or upload files. All image and PDF work stays in the browser; no microphone, OCR service, uploads, or persistent scan storage are used.

## Computer

1. Run `npm run dev` and open `http://localhost:3000/research/document-scanner/`.
2. Choose two document photos. Edit one: trim edges, rotate, and try grayscale/document contrast. Save it; reopen it to check the settings. Cancel a second edit and confirm it is discarded.
3. Move pages, remove one, and add another. Export A4, Letter, and Fit to photo. Check the downloaded PDF for page order, crop, rotation, legibility, and a sensible filename.
4. Tap Open camera. Check that the browser asks for camera permission if it has not been granted already. Capture a page with a webcam. The webcam indicator should turn off after capture.
5. Reopen the camera, close it, hide the tab, and navigate away in separate trials. Each should stop the camera. Deny permission and confirm photo uploads still work. Cancel while the permission prompt is pending; if permission is granted later, the stream should stop immediately.
6. Edit or remove a page after creating a PDF. Its old download should disappear. Clear all pages and confirm previews/downloads disappear. Refreshing should not restore scans.

## Phone

Live camera needs HTTPS. `http://192.168.x.x:3000` on Wi-Fi normally cannot use the live camera; desktop `localhost` is treated differently ([browser security requirements](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia#privacy_and_security)). Test camera behavior on an HTTPS branch preview or a trusted local HTTPS setup. Do not publish a preview without reviewing the feature first.

- Test iOS Safari and Android Chrome on actual devices: rear camera selection, portrait/landscape capture, permission denied, switching cameras where supported, backgrounding the browser, returning to it, and download/share behavior.
- Check that sliders, page actions, and Save page remain reachable at 375px width. Zoom and scroll as needed; there are no hover-only actions.
- Take a photo of small printed text and inspect the PDF. Try poor lighting and skewed paper so the manual limitations are clear. There is no automatic perspective correction or edge detection.
- JPEG, PNG, and WebP are supported. HEIC photos must be exported as JPEG first. Very large photos can exceed the 24-megapixel input limit. Capture/upload normal-size photos rather than high-resolution 48MP originals.

## Automated checks

`npm run test:file-tools` covers crop dimensions, rotation geometry, filter pixels, and invalid edits. After `npm run build`, run `npm run test:e2e -- tests/e2e/document-scanner.spec.ts`. Browser tests use generated image fixtures and simulated camera streams to check PDF geometry/order, editing, cancellation, permission failure, late permission, stream cleanup, and mobile overflow. Simulated cameras cannot verify real phone permissions, camera selection, image orientation, focus quality, or the OS download interface; manual phone checks remain necessary.
