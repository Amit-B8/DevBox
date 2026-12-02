import Link from 'next/link';
import { tools } from '@/data/tools';

export default function RelatedTools({ ids }: { ids: string[] }) {
  return <nav aria-label="Related tools" className="mt-10 border-t border-gray-800 pt-6">
    <h2 className="text-lg font-semibold text-gray-100">Related tools</h2>
    <ul className="mt-3 grid gap-3 sm:grid-cols-2">
      {ids.map((id) => {
        const tool = tools.find((item) => item.id === id);
        return tool ? <li key={id}><Link href={tool.href} className="block rounded-lg border border-gray-700 bg-gray-900 p-4 text-sm hover:border-blue-400">
          <span className="font-medium text-blue-300">{tool.name}</span>
          <span className="mt-1 block text-gray-400">{tool.description}</span>
        </Link></li> : null;
      })}
    </ul>
  </nav>;
}
