'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { tools, type Tool } from '@/data/tools';
import { FAVORITES_KEY, readToolIds, useStoredToolIds } from './useStoredToolIds';
import CopyButton from './CopyButton';
import { siteConfig } from '@/lib/site';
import { playUiSound } from '@/lib/ui-sounds';

function Actions({ tool }: { tool: Tool }) {
  const [favorites, save] = useStoredToolIds(FAVORITES_KEY);
  const [notice, setNotice] = useState('');
  const selected = favorites.includes(tool.id);
  return <div className="border-b border-gray-800 bg-gray-950">
    <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-5 py-3 text-sm ultrawide-container">
      <Link href="/" className="inline-flex min-h-11 items-center rounded-lg px-3 text-blue-300 hover:bg-gray-800">All tools</Link>
      <button type="button" aria-pressed={selected} aria-label={`${selected ? 'Remove' : 'Add'} ${tool.name} ${selected ? 'from' : 'to'} favorites`}
        className="min-h-11 rounded-lg border border-gray-700 px-3 text-amber-300 hover:bg-gray-800" onClick={() => {
          const current = readToolIds(FAVORITES_KEY);
          const removing = current.includes(tool.id);
          const saved = save(removing ? current.filter((id) => id !== tool.id) : [...current, tool.id]);
          void playUiSound();
          setNotice(saved ? removing ? 'Removed from favorites.' : 'Added to favorites.' : 'Updated for this visit. Browser storage is unavailable.');
        }}>{selected ? '★ Favorited' : '☆ Add to favorites'}</button>
      <CopyButton label="Copy tool link" text={`${siteConfig.siteUrl.replace(/\/$/, '')}${tool.href}/`} />
      <span className="text-xs text-gray-500">Shares the tool only, not your inputs.</span>
      <p role="status" className="text-gray-400">{notice}</p>
    </div>
  </div>;
}

export default function ToolActions() {
  const pathname = usePathname();
  const tool = tools.find((item) => item.href === pathname.replace(/\/$/, ''));
  return tool ? <Actions key={tool.id} tool={tool} /> : null;
}
