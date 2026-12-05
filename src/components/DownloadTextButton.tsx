'use client';

import { useState } from 'react';

export default function DownloadTextButton({ text, filename, type = 'text/plain;charset=utf-8', disabled = false }: {
  text: string; filename: string; type?: string; disabled?: boolean;
}) {
  const [feedback, setFeedback] = useState<{ text: string; message: string } | null>(null);
  return <div>
    <button type="button" disabled={disabled || !text} className="min-h-11 rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-gray-200 hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-40" onClick={() => {
      let url: string | undefined;
      let link: HTMLAnchorElement | undefined;
      try {
        url = URL.createObjectURL(new Blob([text], { type }));
        link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        setFeedback({ text, message: 'Download started.' });
      } catch { setFeedback({ text, message: 'Download could not start. Try copying the result instead.' }); }
      finally {
        link?.remove();
        if (url) { const downloadUrl = url; window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000); }
      }
    }}>Download .{filename.split('.').pop()}</button>
    <p role="status" className="mt-1 text-xs text-gray-400">{feedback?.text === text ? feedback.message : ''}</p>
  </div>;
}
