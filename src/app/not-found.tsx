import Link from 'next/link';

export default function NotFound() {
  return <main className="mx-auto max-w-3xl px-5 py-16 text-gray-100">
    <p className="text-sm font-medium text-blue-300">404 · Page not found</p>
    <h1 className="mt-3 text-3xl font-semibold">Let’s find the tool you need.</h1>
    <p className="mt-4 text-gray-400">This address may have changed or been typed incorrectly. Search DevBox or return to the full tool collection.</p>
    <form action="/" method="get" className="mt-6 flex flex-col gap-3 sm:flex-row">
      <label htmlFor="missing-tool-search" className="sr-only">Search DevBox tools</label>
      <input id="missing-tool-search" name="q" type="search" maxLength={200} required placeholder="Try PDF, images, or statistics" className="min-h-11 min-w-0 flex-1 rounded-lg border border-gray-600 bg-gray-900 px-4 py-3" />
      <button type="submit" className="min-h-11 rounded-lg bg-blue-600 px-5 py-3 font-medium hover:bg-blue-500">Search tools</button>
    </form>
    <Link href="/" className="mt-6 inline-flex min-h-11 items-center text-blue-300 underline">Browse all tools</Link>
  </main>;
}
