'use client';

import Link from 'next/link';
import { calculateIvDripRate, getMedicalInputError } from '@/lib/calculator-validation';
import { useMemo, useState } from 'react';
import { ArrowLeft, HeartPulse } from 'lucide-react';

export default function IVDripRateCalculator() {
  const [volume, setVolume] = useState('500');
  const [timeHours, setTimeHours] = useState('4');
  const [dropFactor, setDropFactor] = useState('15');

  const fieldErrors = {
    'iv-volume': getMedicalInputError(volume, 'Volume'),
    'iv-duration': getMedicalInputError(timeHours, 'Duration'),
    'iv-drop-factor': getMedicalInputError(dropFactor, 'Drop factor'),
  };

  const { value: results, error } = useMemo(() => {
    try {
      return { value: calculateIvDripRate(volume, timeHours, dropFactor), error: null };
    } catch (cause) {
      return { value: null, error: cause instanceof Error ? cause.message : 'Unable to calculate these values.' };
    }
  }, [dropFactor, timeHours, volume]);

  return (
    <main className="min-h-screen bg-gray-950 text-white">
      <div className="mx-auto max-w-2xl px-6 py-12">
        <Link
          href="/medical"
          className="inline-flex items-center text-slate-400 hover:text-slate-200 transition-colors mb-8 text-sm font-medium"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Medical Tools
        </Link>

        <header className="mb-10 border-b border-gray-800 pb-6">
          <div className="flex items-center gap-3 mb-3">
            <HeartPulse className="w-7 h-7 text-slate-300" />
            <h1 className="text-3xl font-bold tracking-tight">IV Drip Rate Calculator</h1>
          </div>
          <p className="text-gray-400">Quickly estimate infusion rate in mL/hr and drops per minute for nursing and clinical workflows.</p>
        </header>

        <div className="space-y-8">
          {error && (
            <p id="iv-error" role="alert" className="rounded-lg border border-red-900/60 bg-red-950/30 px-4 py-3 text-sm text-red-300">
              {Object.values(fieldErrors).some(Boolean)
                ? Object.entries(fieldErrors).map(([id, message]) => message && (
                  <span key={id} id={`${id}-error`} className="block">{message}</span>
                ))
                : error}
            </p>
          )}
          <div className="space-y-4 p-6 bg-gray-900 rounded-lg border border-gray-800">
            <div>
              <label htmlFor="iv-volume" className="block text-sm font-medium text-gray-300 mb-2">Volume (mL)</label>
              <input
                id="iv-volume"
                required
                aria-invalid={Boolean(fieldErrors['iv-volume'])}
                aria-describedby={fieldErrors['iv-volume'] ? 'iv-volume-error' : undefined}
                type="number"
                min="0"
                step="1"
                value={volume}
                onChange={(e) => setVolume(e.target.value)}
                className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label htmlFor="iv-duration" className="block text-sm font-medium text-gray-300 mb-2">Duration (hours)</label>
              <input
                id="iv-duration"
                required
                aria-invalid={Boolean(fieldErrors['iv-duration'])}
                aria-describedby={fieldErrors['iv-duration'] ? 'iv-duration-error' : undefined}
                type="number"
                min="0"
                step="0.1"
                value={timeHours}
                onChange={(e) => setTimeHours(e.target.value)}
                className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label htmlFor="iv-drop-factor" className="block text-sm font-medium text-gray-300 mb-2">Drop Factor (gtt/mL)</label>
              <input
                id="iv-drop-factor"
                required
                aria-invalid={Boolean(fieldErrors['iv-drop-factor'])}
                aria-describedby={fieldErrors['iv-drop-factor'] ? 'iv-drop-factor-error' : undefined}
                type="number"
                min="0"
                step="1"
                value={dropFactor}
                onChange={(e) => setDropFactor(e.target.value)}
                className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          {results && (
            <div className="p-6 bg-gray-900 rounded-lg border border-gray-800">
              <p className="text-sm text-gray-400 mb-3">Estimated Infusion Rate</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-gray-800 rounded-lg border border-gray-700">
                  <p className="text-sm text-gray-400">mL/hr</p>
                  <p className="mt-2 text-3xl font-bold text-blue-400">{results.mlPerHour.toFixed(2)}</p>
                </div>
                <div className="p-4 bg-gray-800 rounded-lg border border-gray-700">
                  <p className="text-sm text-gray-400">gtt/min</p>
                  <p className="mt-2 text-3xl font-bold text-blue-400">{results.gttPerMinute.toFixed(2)}</p>
                </div>
              </div>
            </div>
          )}

          <section aria-labelledby="iv-formula-title" className="space-y-3 text-sm text-gray-400 leading-relaxed">
            <h2 id="iv-formula-title" className="text-lg font-semibold text-gray-100">How drip rate is calculated</h2>
            <p>The calculator estimates the gravity infusion rate from the volume, tubing drop factor, and duration, converting hours to minutes.</p>
            <p className="rounded-lg border border-gray-800 bg-gray-900 p-4 font-mono text-gray-200">Drops/min = (Volume (mL) × Drop Factor (gtt/mL)) / Time (min)</p>
            <p>Macrodrip sets commonly use 10, 15, or 20 gtt/mL, while microdrip sets use 60 gtt/mL. Always check the drop factor printed on your tubing package.</p>
          </section>

          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-5 text-sm text-amber-100 leading-relaxed">
            This estimate is intended for basic educational or workflow support. Clinical infusion decisions should be verified by licensed clinical staff and the institution’s protocols.
          </div>
        </div>
      </div>
    </main>
  );
}
