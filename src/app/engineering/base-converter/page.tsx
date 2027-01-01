"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { readLocalValue, writeLocalValue } from '@/lib/browser-storage';
import CopyButton from '@/components/CopyButton';
import { convertBaseInteger, emptyBaseValues, restoreBaseValues, type IntegerBase } from '@/lib/base-converter';

const defaultValues = emptyBaseValues;

export default function BaseConverter() {
  const [values, setValues] = useState(defaultValues);
  const [ready, setReady] = useState(false);
  const [storageNotice, setStorageNotice] = useState('');
  const [validation, setValidation] = useState<{ base: IntegerBase; message: string } | null>(null);
  const shouldSave = useRef(false);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const saved = readLocalValue('devbox-base-converter');
      if (!saved.ok) {
        setStorageNotice('Browser storage is unavailable. Conversion still works; values may not survive a reload.');
      } else if (saved.value !== null) {
        try {
          const parsed: unknown = JSON.parse(saved.value);
          setValues(restoreBaseValues(parsed));
        } catch {
          setStorageNotice('Saved values were invalid. Enter a number to start a new conversion.');
        }
      }
      setReady(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!ready || !shouldSave.current || validation) return;
    const saved = writeLocalValue('devbox-base-converter', JSON.stringify(values));
    queueMicrotask(() => setStorageNotice(saved ? '' : 'Values could not be saved. Conversion still works; keep a copy before leaving.'));
  }, [values, ready, validation]);

  const handleInputChange = (base: IntegerBase, val: string) => {
    shouldSave.current = true;
    try {
      setValues(convertBaseInteger(val, base));
      setValidation(null);
    } catch (cause) {
      // Keep the editable input but remove stale conversions and disable copy.
      setValues({ ...defaultValues, [base]: val });
      setValidation({ base, message: cause instanceof Error ? cause.message : 'Enter a valid whole number.' });
    }
  };

  return (
    <main className="min-h-screen p-8 bg-gray-950 text-white flex flex-col">
      <div className="max-w-4xl mx-auto w-full flex-grow">
        
        <Link href="/engineering" className="text-blue-400 hover:text-blue-300 text-sm mb-6 inline-block">
          &larr; Back to Engineering Tools
        </Link>
        
        <header className="mb-10">
          <h1 className="text-3xl font-bold tracking-tight">Base Converter</h1>
          <p className="text-gray-400 mt-1">Real-time conversion between Decimal, Hexadecimal, Binary, and Octal formats.</p>
        </header>
        <p id="base-input-help" className="mb-4 text-sm text-gray-400">Whole numbers only; a leading minus sign is allowed and whitespace is ignored. Maximum magnitude: 4,096 binary digits. Only valid conversions are saved.</p>
        <p role="status" className="mb-4 text-sm text-gray-400">{storageNotice}</p>
        {validation && <p id="base-conversion-error" role="alert" className="mb-4 text-sm text-red-400">{validation.message}</p>}

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-8 space-y-6 shadow-xl">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => { shouldSave.current = true; setValues({ ...defaultValues }); setValidation(null); }}
              disabled={!ready || Object.values(values).every((value) => value === '')}
              className="min-h-11 rounded-lg border border-gray-700 bg-gray-800 px-4 py-2 text-sm font-medium text-gray-200 hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
            >
              Clear all
            </button>
          </div>
          
          {/* Decimal Input */}
          <div>
            <label htmlFor="base-decimal" className="block text-sm font-semibold text-gray-400 mb-2 uppercase tracking-wider">
              Decimal (Base 10)
            </label>
            <input
              disabled={!ready}
              type="text"
              id="base-decimal"
              aria-invalid={validation?.base === 'dec'}
              aria-describedby={`base-input-help${validation?.base === 'dec' ? ' base-conversion-error' : ''}`}
              value={values.dec}
              onChange={(e) => handleInputChange('dec', e.target.value)}
              className="w-full bg-gray-950 border border-gray-700 rounded-lg px-4 py-3 text-lg font-mono focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition"
              placeholder="e.g. 255"
            />
            <div className="mt-2"><CopyButton text={values.dec} label="Copy decimal" disabled={!!validation} /></div>
          </div>

          {/* Hexadecimal Input */}
          <div>
            <label htmlFor="base-hexadecimal" className="block text-sm font-semibold text-gray-400 mb-2 uppercase tracking-wider">
              Hexadecimal (Base 16)
            </label>
            <input
              disabled={!ready}
              type="text"
              id="base-hexadecimal"
              aria-invalid={validation?.base === 'hex'}
              aria-describedby={`base-input-help${validation?.base === 'hex' ? ' base-conversion-error' : ''}`}
              value={values.hex}
              onChange={(e) => handleInputChange('hex', e.target.value)}
              className="w-full bg-gray-950 border border-gray-700 rounded-lg px-4 py-3 text-lg font-mono focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition"
              placeholder="e.g. FF"
            />
            <div className="mt-2"><CopyButton text={values.hex} label="Copy hexadecimal" disabled={!!validation} /></div>
          </div>

          {/* Binary Input */}
          <div>
            <label htmlFor="base-binary" className="block text-sm font-semibold text-gray-400 mb-2 uppercase tracking-wider">
              Binary (Base 2)
            </label>
            <input
              disabled={!ready}
              type="text"
              id="base-binary"
              aria-invalid={validation?.base === 'bin'}
              aria-describedby={`base-input-help${validation?.base === 'bin' ? ' base-conversion-error' : ''}`}
              value={values.bin}
              onChange={(e) => handleInputChange('bin', e.target.value)}
              className="w-full bg-gray-950 border border-gray-700 rounded-lg px-4 py-3 text-lg font-mono focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition"
              placeholder="e.g. 11111111"
            />
            <div className="mt-2"><CopyButton text={values.bin} label="Copy binary" disabled={!!validation} /></div>
          </div>

          {/* Octal Input */}
          <div>
            <label htmlFor="base-octal" className="block text-sm font-semibold text-gray-400 mb-2 uppercase tracking-wider">
              Octal (Base 8)
            </label>
            <input
              disabled={!ready}
              type="text"
              id="base-octal"
              aria-invalid={validation?.base === 'oct'}
              aria-describedby={`base-input-help${validation?.base === 'oct' ? ' base-conversion-error' : ''}`}
              value={values.oct}
              onChange={(e) => handleInputChange('oct', e.target.value)}
              className="w-full bg-gray-950 border border-gray-700 rounded-lg px-4 py-3 text-lg font-mono focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition"
              placeholder="e.g. 377"
            />
            <div className="mt-2"><CopyButton text={values.oct} label="Copy octal" disabled={!!validation} /></div>
          </div>

        </div>
      </div>
    </main>
  );
}
