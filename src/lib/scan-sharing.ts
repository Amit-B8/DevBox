export function scanFilename(name: string) {
  const stem = name.trim().replace(/\.pdf$/i, '').replace(/[^a-zA-Z0-9 _-]/g, '-').slice(0, 80).trim();
  return `${stem || 'devbox-scan'}.pdf`;
}

type FileShareNavigator = Pick<Navigator, 'share' | 'canShare'>;

export function canShareScan(file: File, browser: Partial<FileShareNavigator>) {
  if (typeof browser.share !== 'function' || typeof browser.canShare !== 'function') return false;
  try { return browser.canShare({ files: [file] }); }
  catch { return false; }
}

export function isShareCancelled(error: unknown) {
  return error instanceof Error && error.name === 'AbortError';
}
