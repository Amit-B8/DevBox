'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { tools } from '@/data/tools';
import { RECENT_KEY, readToolIds, writeToolIds, useStoredToolIds } from './useStoredToolIds';

export function RecentToolsTracker() {
  const pathname = usePathname();
  useEffect(() => {
    const tool = tools.find((item) => item.href === pathname.replace(/\/$/, ''));
    if (tool) writeToolIds(RECENT_KEY, [tool.id, ...readToolIds(RECENT_KEY)]);
  }, [pathname]);
  return null;
}

export default function RecentTools() {
  const [ids, save] = useStoredToolIds(RECENT_KEY);
  const [notice, setNotice] = useState('');
  if (!ids.length) return notice ? <p role="status" className="mb-6 text-sm text-gray-400">{notice}</p> : null;
  return <section aria-labelledby="recent-tools-title" className="mb-8 rounded-xl border border-gray-800 bg-gray-900/50 p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="recent-tools-title" className="text-lg font-semibold">Recently used tools</h2>
      <button type="button" className="min-h-11 rounded-lg px-3 text-sm text-gray-300 hover:bg-gray-800" onClick={() => setNotice(save([]) ? 'Recent tools cleared.' : 'Cleared for this visit. Browser storage is unavailable.')}>Clear recent tools</button>
    </div>
    <p className="mt-1 text-sm text-gray-400">Only tool names are remembered in this browser—not your inputs or files.</p>
    <ul className="mt-3 flex flex-wrap gap-2">{ids.map((id) => {
      const tool = tools.find((item) => item.id === id)!;
      return <li key={id}><Link href={tool.href} className="inline-flex min-h-11 items-center rounded-lg border border-gray-700 px-3 py-2 text-sm text-blue-300 hover:bg-gray-800">{tool.name}</Link></li>;
    })}</ul>
  </section>;
}
