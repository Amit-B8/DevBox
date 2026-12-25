'use client';

import Link from 'next/link';
import { calculateIolPower, getMedicalInputError } from '@/lib/calculator-validation';
import { useMemo, useState } from 'react';
import { ArrowLeft, Eye } from 'lucide-react';

export default function IOLPowerCalculator() {
  const [axialLength, setAxialLength] = useState('23.5');
  const [keratometry, setKeratometry] = useState('43.5');
  const [targetRefraction, setTargetRefraction] = useState('-0.25');
  const [aConstant, setAConstant] = useState('118.8');

  const fieldErrors = {
    'iol-axial-length': getMedicalInputError(axialLength, 'Axial length'),
    'iol-keratometry': getMedicalInputError(keratometry, 'Keratometry'),
    'iol-refraction': getMedicalInputError(targetRefraction, 'Target refraction', false),
    'iol-constant': getMedicalInputError(aConstant, 'A-constant'),
  };

  const { value: results, error } = useMemo(() => {
    try {
      return { value: calculateIolPower(axialLength, keratometry, targetRefraction, aConstant), error: null };
    } catch (cause) {
      return { value: null, error: cause instanceof Error ? cause.message : 'Unable to calculate these values.' };
    }
  }, [aConstant, axialLength, keratometry, targetRefraction]);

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
            <Eye className="w-7 h-7 text-slate-300" />
            <h1 className="text-3xl font-bold tracking-tight">IOL Power & Focal Length Calculator</h1>
          </div>
          <p className="text-gray-400">
            An educational illustration of approximate intraocular lens power and equivalent focal length.
          </p>
        </header>

        <div className="space-y-8">
          {error && (
            <p id="iol-error" role="alert" className="rounded-lg border border-red-900/60 bg-red-950/30 px-4 py-3 text-sm text-red-300">
              {Object.values(fieldErrors).some(Boolean)
                ? Object.entries(fieldErrors).map(([id, message]) => message && (
                  <span key={id} id={`${id}-error`} className="block">{message}</span>
                ))
                : error}
            </p>
          )}
          <div className="space-y-4 p-6 bg-gray-900 rounded-lg border border-gray-800">
            <div>
              <label htmlFor="iol-axial-length" className="block text-sm font-medium text-gray-300 mb-2">Axial Length (mm)</label>
              <input
                id="iol-axial-length"
                required
                aria-invalid={Boolean(fieldErrors['iol-axial-length'])}
                aria-describedby={fieldErrors['iol-axial-length'] ? 'iol-axial-length-error' : 'iol-constraints'}
                type="number"
                step="0.1"
                value={axialLength}
                onChange={(e) => setAxialLength(e.target.value)}
                className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label htmlFor="iol-keratometry" className="block text-sm font-medium text-gray-300 mb-2">Keratometry (D)</label>
              <input
                id="iol-keratometry"
                required
                aria-invalid={Boolean(fieldErrors['iol-keratometry'])}
                aria-describedby={fieldErrors['iol-keratometry'] ? 'iol-keratometry-error' : 'iol-constraints'}
                type="number"
                step="0.1"
                value={keratometry}
                onChange={(e) => setKeratometry(e.target.value)}
                className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label htmlFor="iol-refraction" className="block text-sm font-medium text-gray-300 mb-2">Target Refraction (D)</label>
              <input
                id="iol-refraction"
                required
                aria-invalid={Boolean(fieldErrors['iol-refraction'])}
                aria-describedby={fieldErrors['iol-refraction'] ? 'iol-refraction-error' : 'iol-constraints'}
                type="number"
                step="0.01"
                value={targetRefraction}
                onChange={(e) => setTargetRefraction(e.target.value)}
                className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label htmlFor="iol-constant" className="block text-sm font-medium text-gray-300 mb-2">A-Constant</label>
              <input
                id="iol-constant"
                required
                aria-invalid={Boolean(fieldErrors['iol-constant'])}
                aria-describedby={fieldErrors['iol-constant'] ? 'iol-constant-error' : 'iol-constraints'}
                type="number"
                step="0.1"
                value={aConstant}
                onChange={(e) => setAConstant(e.target.value)}
                className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          <p id="iol-constraints" className="text-sm text-gray-400">
            Enter positive axial length, keratometry, and A-constant; target refraction may be zero or signed.
            These are mathematical limits, not validated clinical ranges. This model supports only positive power and focal length that remain positive at the displayed precision (0.01 D and 0.1 mm).
          </p>

          {results && (
            <div className="p-6 bg-gray-900 rounded-lg border border-gray-800">
              <p className="text-sm text-gray-400 mb-3">Estimated Results</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-gray-800 rounded-lg border border-gray-700">
                  <p className="text-sm text-gray-400">Approx. IOL Power</p>
                  <p className="mt-2 text-3xl font-bold text-blue-400">{results.approximatePower.toFixed(2)} D</p>
                </div>
                <div className="p-4 bg-gray-800 rounded-lg border border-gray-700">
                  <p className="text-sm text-gray-400">Equivalent Focal Length</p>
                  <p className="mt-2 text-3xl font-bold text-blue-400">{results.focalLengthMm} mm</p>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-5 text-sm text-amber-100 leading-relaxed">
            This simplified formula and focal-length estimate are for education only and have not been clinically validated. Do not use them to select an implant or plan treatment; use a validated clinical tool with a qualified ophthalmic professional.
          </div>
        </div>
      </div>
    </main>
  );
}
