import Link from 'next/link';
import type { ReactNode } from 'react';
import RelatedTools from './RelatedTools';

export default function FileToolPage({ title, intro, category, children, explanation, steps, notes, faqs, related }: {
  title: string; intro: string; category: 'research' | 'utilities'; children: ReactNode;
  explanation: string; steps: string[]; notes: string; faqs: { question: string; answer: string }[]; related: string[];
}) {
  return <main className="min-h-screen bg-gray-950 px-4 py-8 text-white sm:px-8">
    <div className="mx-auto max-w-4xl">
      <Link href={`/${category}`} className="mb-6 inline-block py-2 text-sm text-blue-400 hover:text-blue-300">&larr; {category === 'research' ? 'Research & Academic Tools' : 'Utilities'}</Link>
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        <p className="mt-2 text-gray-400">{intro}</p>
        <p className="mt-3 text-sm text-emerald-400">Local browser processing. Your files are not uploaded or saved to an account.</p>
      </header>
      {children}
      <section aria-label={`${title} guide`} className="mt-10 space-y-6 text-sm leading-relaxed text-gray-400">
        <div><h2 className="mb-2 text-xl font-semibold text-gray-100">About this tool</h2><p>{explanation}</p></div>
        <div><h2 className="mb-2 text-lg font-semibold text-gray-100">How to use it</h2><ol className="list-decimal space-y-2 pl-5">{steps.map((step) => <li key={step}>{step}</li>)}</ol></div>
        <div><h2 className="mb-2 text-lg font-semibold text-gray-100">Format and compatibility notes</h2><p>{notes}</p></div>
        <div><h2 className="mb-2 text-lg font-semibold text-gray-100">Privacy</h2><p>Processing happens on this device. Files are not sent to a conversion service or stored in the database or localStorage. Reset or leave the page to release the tool&apos;s file references. Downloaded files remain wherever you save them.</p></div>
        <div><h2 className="mb-3 text-lg font-semibold text-gray-100">Frequently asked questions</h2><div className="space-y-4">{faqs.map((faq) => <div key={faq.question}><h3 className="font-medium text-gray-200">{faq.question}</h3><p>{faq.answer}</p></div>)}</div></div>
      </section>
      <RelatedTools ids={related} />
    </div>
  </main>;
}
