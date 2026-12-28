"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { readLocalValue, writeLocalValue } from '@/lib/browser-storage';
import CopyButton from '@/components/CopyButton';

const defaultValues = {
  dec: '',
  hex: '',
  bin: '',
  oct: '',
};

export default function BaseConverter() {
  const [values, setValues] = useState(defaultValues);
  const [ready, setReady] = useState(false);
  const [storageNotice, setStorageNotice] = useState('');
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
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid saved values');
          const record = parsed as Record<string, unknown>;
          const keys = ['dec', 'hex', 'bin', 'oct'] as const;
          const patterns = [/^\d+$/, /^[0-9a-f]+$/i, /^[01]+$/, /^[0-7]+$/];
          const bases = [10, 16, 2, 8];
          if (!keys.every((key) => typeof record[key] === 'string')) throw new Error('Invalid saved values');
          const restored = Object.fromEntries(keys.map((key) => [key, record[key]])) as typeof defaultValues;
          if (!keys.every((key) => restored[key] === '')) {
            const numbers = keys.map((key, index) => patterns[index].test(restored[key]) ? parseInt(restored[key], bases[index]) : NaN);
            if (!numbers.every((number) => Number.isFinite(number) && number === numbers[0])) throw new Error('Inconsistent saved values');
          }
          setValues(restored);
        } catch {
          setStorageNotice('Saved values were invalid. Enter a number to start a new conversion.');
        }
      }
      setReady(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!ready || !shouldSave.current) return;
    const saved = writeLocalValue('devbox-base-converter', JSON.stringify(values));
    queueMicrotask(() => setStorageNotice(saved ? '' : 'Values could not be saved. Conversion still works; keep a copy before leaving.'));
  }, [values, ready]);

  const handleInputChange = (base: 'dec' | 'hex' | 'bin' | 'oct', val: string) => {
    shouldSave.current = true;
    // Remove spaces for easier parsing
    const cleanVal = val.replace(/\s/g, '');
    
    if (cleanVal === '') {
      setValues({ dec: '', hex: '', bin: '', oct: '' });
      return;
    }

    try {
      let decimalValue: number;

      // Parse input based on the field being typed in
      switch (base) {
        case 'dec':
          if (!/^\d+$/.test(cleanVal)) return; // Only numbers
          decimalValue = parseInt(cleanVal, 10);
          break;
        case 'hex':
          if (!/^[0-9A-Fa-f]+$/.test(cleanVal)) return; // Valid hex chars
          decimalValue = parseInt(cleanVal, 16);
          break;
        case 'bin':
          if (!/^[01]+$/.test(cleanVal)) return; // Only 0s and 1s
          decimalValue = parseInt(cleanVal, 2);
          break;
        case 'oct':
          if (!/^[0-7]+$/.test(cleanVal)) return; // Valid octal chars
          decimalValue = parseInt(cleanVal, 8);
          break;
      }

      if (isNaN(decimalValue)) return;

      // Update all fields instantly
      setValues({
        dec: decimalValue.toString(10),
        hex: decimalValue.toString(16).toUpperCase(),
        bin: decimalValue.toString(2),
        oct: decimalValue.toString(8)
      });
    } catch {
      // Ignore invalid intermediate typing states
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
        <p role="status" className="mb-4 text-sm text-gray-400">{storageNotice}</p>

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-8 space-y-6 shadow-xl">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => { shouldSave.current = true; setValues({ ...defaultValues }); }}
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
              value={values.dec}
              onChange={(e) => handleInputChange('dec', e.target.value)}
              className="w-full bg-gray-950 border border-gray-700 rounded-lg px-4 py-3 text-lg font-mono focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition"
              placeholder="e.g. 255"
            />
            <div className="mt-2"><CopyButton text={values.dec} label="Copy decimal" /></div>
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
              value={values.hex}
              onChange={(e) => handleInputChange('hex', e.target.value)}
              className="w-full bg-gray-950 border border-gray-700 rounded-lg px-4 py-3 text-lg font-mono focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition"
              placeholder="e.g. FF"
            />
            <div className="mt-2"><CopyButton text={values.hex} label="Copy hexadecimal" /></div>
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
              value={values.bin}
              onChange={(e) => handleInputChange('bin', e.target.value)}
              className="w-full bg-gray-950 border border-gray-700 rounded-lg px-4 py-3 text-lg font-mono focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition"
              placeholder="e.g. 11111111"
            />
            <div className="mt-2"><CopyButton text={values.bin} label="Copy binary" /></div>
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
              value={values.oct}
              onChange={(e) => handleInputChange('oct', e.target.value)}
              className="w-full bg-gray-950 border border-gray-700 rounded-lg px-4 py-3 text-lg font-mono focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition"
              placeholder="e.g. 377"
            />
            <div className="mt-2"><CopyButton text={values.oct} label="Copy octal" /></div>
          </div>

        </div>
      </div>
    </main>
  );
}
