'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, History } from 'lucide-react';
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
  const [expanded, setExpanded] = useState(false);
  const [notice, setNotice] = useState('');

  if (!ids.length) {
    return notice ? (
      <p role="status" className="basis-full text-sm text-gray-400">
        {notice}
      </p>
    ) : null;
  }

  return (
    <>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls="recent-tools-panel"
        onClick={() => {
          setNotice('');
          setExpanded((current) => !current);
        }}
        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm font-medium text-gray-200 transition-colors hover:border-slate-500 hover:bg-gray-800 hover:text-white"
      >
        <History aria-hidden="true" className="h-4 w-4 text-slate-400" />
        <span>Recently used ({ids.length})</span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 text-gray-400 transition-transform duration-150 ${expanded ? 'rotate-180' : ''}`}
        />
      </button>

      {expanded && (
        <section
          id="recent-tools-panel"
          aria-label="Recently used tools"
          onKeyDown={(event) => {
            if (event.key === 'Escape') setExpanded(false);
          }}
          className="basis-full rounded-xl border border-gray-800 bg-gray-900/70 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-gray-400">
              Only tool names are remembered in this browser—not your inputs or files.
            </p>
            <button
              type="button"
              onClick={() => {
                setExpanded(false);
                setNotice(save([]) ? 'Recent tools cleared.' : 'Cleared for this visit. Browser storage is unavailable.');
              }}
              className="min-h-11 rounded-lg px-3 text-sm text-gray-300 transition-colors hover:bg-gray-800 hover:text-white"
            >
              Clear recent tools
            </button>
          </div>

          <ul className="mt-3 flex flex-wrap gap-2">
            {ids.map((id) => {
              const tool = tools.find((item) => item.id === id);
              if (!tool) return null;
              return (
                <li key={id}>
                  <Link
                    href={tool.href}
                    className="inline-flex min-h-11 items-center rounded-lg border border-gray-700 bg-gray-950/60 px-3 py-2 text-sm text-blue-300 transition-colors hover:border-blue-400 hover:bg-gray-800"
                  >
                    {tool.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
