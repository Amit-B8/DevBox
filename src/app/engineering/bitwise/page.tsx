"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { calculateBitwise, type BitwiseOperation } from '@/lib/bitwise';
import CopyButton from '@/components/CopyButton';

export default function BitwiseCalculator() {
  const [num1, setNum1] = useState('');
  const [num2, setNum2] = useState('');
  const [operation, setOperation] = useState<BitwiseOperation>('AND');
  const shifting = operation === 'LSHIFT' || operation === 'RSHIFT';
  let result: ReturnType<typeof calculateBitwise> = null;
  let error = '';
  try { result = calculateBitwise(num1, num2, operation); }
  catch (caught) { error = caught instanceof Error ? caught.message : 'Check your inputs.'; }

  return (
    <main className="min-h-screen p-8 bg-gray-950 text-white flex flex-col">
      <div className="max-w-4xl mx-auto w-full flex-grow">
        
        <Link href="/engineering" className="text-blue-400 hover:text-blue-300 text-sm mb-6 inline-block">
          &larr; Back to Engineering Tools
        </Link>
        
        <header className="mb-10">
          <h1 className="text-3xl font-bold tracking-tight">Bitwise Calculator</h1>
          <p className="text-gray-400 mt-1">Perform bit-level operations on decimal values instantly.</p>
        </header>

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-8 shadow-xl">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end mb-8">
            
            {/* Input 1 */}
            <div>
              <label htmlFor="bitwise-first" className="block text-sm font-semibold text-gray-400 mb-2 uppercase tracking-wider">Value 1 (Dec)</label>
              <input
                id="bitwise-first"
                type="number"
                step={1}
                aria-describedby="bitwise-error"
                value={num1}
                onChange={(e) => setNum1(e.target.value)}
                className="w-full bg-gray-950 border border-gray-700 rounded-lg px-4 py-3 font-mono focus:border-blue-500 outline-none"
                placeholder="e.g. 12"
              />
            </div>

            {/* Operator Dropdown */}
            <div>
              <label htmlFor="bitwise-operation" className="block text-sm font-semibold text-gray-400 mb-2 uppercase tracking-wider">Operation</label>
              <select
                id="bitwise-operation"
                value={operation}
                onChange={(e) => setOperation(e.target.value as BitwiseOperation)}
                className="w-full bg-gray-950 border border-gray-700 rounded-lg px-4 py-3 font-mono focus:border-blue-500 outline-none appearance-none cursor-pointer"
              >
                <option value="AND">AND (&)</option>
                <option value="OR">OR (|)</option>
                <option value="XOR">XOR (^)</option>
                <option value="NOT">NOT (~)</option>
                <option value="LSHIFT">Left Shift (&lt;&lt;)</option>
                <option value="RSHIFT">Right Shift (&gt;&gt;)</option>
              </select>
            </div>

            {/* Input 2 */}
            <div className={operation === 'NOT' ? 'opacity-30 pointer-events-none' : ''}>
              <label htmlFor="bitwise-second" className="block text-sm font-semibold text-gray-400 mb-2 uppercase tracking-wider">{shifting ? 'Shift count (0–31)' : 'Value 2 (Dec)'}</label>
              <input
                id="bitwise-second"
                type="number"
                step={1}
                aria-describedby="bitwise-error"
                value={num2}
                onChange={(e) => setNum2(e.target.value)}
                className="w-full bg-gray-950 border border-gray-700 rounded-lg px-4 py-3 font-mono focus:border-blue-500 outline-none"
                placeholder="e.g. 4"
                disabled={operation === 'NOT'}
              />
            </div>

          </div>

          {/* Result Area */}
          <div className="bg-gray-950 border border-gray-800 rounded-lg p-6">
            <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Result</h3>
            <p id="bitwise-error" role="alert" className="text-sm text-red-300">{error}</p>
            {result ? <>
            <div className="space-y-4">
              <div>
                <span className="text-gray-500 w-24 inline-block">Decimal:</span>
                <span className="text-2xl font-mono">{result.dec}</span>
              </div>
              <div>
                <span className="text-gray-500 w-24 inline-block">Binary:</span>
                <span className="text-2xl font-mono text-blue-400 break-words">{result.bin.match(/.{4}/g)?.join(' ')}</span>
              </div>
              <div>
                <span className="text-gray-500 w-24 inline-block">Hex:</span>
                <span className="text-2xl font-mono text-emerald-400 break-all">0x{result.hex}</span>
              </div>
            </div>
            <p className="mt-4 text-sm text-gray-400">Binary and HEX show the unsigned 32-bit representation; decimal is signed.</p>
            <div className="mt-4"><CopyButton label="Copy binary" text={result.bin} /></div>
            </> : !error && <p className="text-sm text-gray-400">{operation === 'NOT' ? 'Enter Value 1 to see the result.' : 'Enter both values to see the result.'}</p>}
          </div>

        </div>
      </div>
    </main>
  );
}
