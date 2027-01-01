"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { jsonToMarkdown, markdownToJson } from '@/lib/json-markdown';
import { readLocalValue, writeLocalValue, removeLocalValue } from '@/lib/browser-storage';
import CopyButton from '@/components/CopyButton';
import DownloadTextButton from '@/components/DownloadTextButton';

const Editor = dynamic(() => import('@monaco-editor/react'), {
  ssr: false,
  loading: () => <div className="flex h-full min-h-[220px] items-center justify-center bg-gray-950/60 p-4 text-sm text-gray-400">Loading editor...</div>,
});

const defaultInputText = '{\n  "projectName": "DevBox",\n  "status": "Active"\n}';

export default function JsonToMarkdown() {
  const [mode, setMode] = useState<'j2m' | 'm2j'>('j2m');
  const [inputText, setInputText] = useState(defaultInputText);
  const [outputText, setOutputText] = useState('');
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [storageNotice, setStorageNotice] = useState('');
  const shouldSave = useRef(false);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const current = readLocalValue('devbox-json-md-draft');
      let restored = false;
      if (current.value !== null) {
        try {
          const parsed: unknown = JSON.parse(current.value);
          if (!parsed || typeof parsed !== 'object' || !('version' in parsed) || parsed.version !== 1
            || !('input' in parsed) || typeof parsed.input !== 'string'
            || !('mode' in parsed) || (parsed.mode !== 'j2m' && parsed.mode !== 'm2j')) throw new Error('Invalid saved draft');
          setInputText(parsed.input);
          setMode(parsed.mode);
          restored = true;
        } catch {
          setStorageNotice('The saved draft record was invalid. Any older draft has been kept below.');
        }
      }
      if (!restored) {
        const draft = readLocalValue('devbox-json-md-input');
        const direction = readLocalValue('devbox-json-md-mode');
        if (draft.value !== null) setInputText(draft.value);
        if (direction.value === 'm2j') setMode('m2j');
        if (!current.ok || !draft.ok || !direction.ok) {
          setStorageNotice('Browser storage is unavailable. Editing and conversion still work; this draft may not survive a reload.');
        } else if (direction.value !== null && direction.value !== 'j2m' && direction.value !== 'm2j') {
          setStorageNotice('The saved direction was invalid. Your draft was kept; JSON input is selected.');
        }
      }
      setReady(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!ready || !shouldSave.current) return;
    const saved = writeLocalValue('devbox-json-md-draft', JSON.stringify({ version: 1, mode, input: inputText }));
    queueMicrotask(() => setStorageNotice(saved ? '' : 'The draft could not be saved. Editing and conversion still work; keep a copy before leaving.'));
  }, [inputText, mode, ready]);

  const changeInput = (value: string | undefined) => {
    shouldSave.current = true;
    setInputText(value ?? '');
    setOutputText('');
    setError('');
  };

  const toggleMode = () => {
    shouldSave.current = true;
    setMode(prev => (prev === 'j2m' ? 'm2j' : 'j2m'));
    if (!error && outputText.trim()) setInputText(outputText);
    setOutputText('');
    setError('');
  };

  const clearSavedDraft = () => {
    shouldSave.current = false;
    const removedCurrent = removeLocalValue('devbox-json-md-draft');
    const removedInput = removeLocalValue('devbox-json-md-input');
    const removedMode = removeLocalValue('devbox-json-md-mode');
    setStorageNotice(removedCurrent && removedInput && removedMode
      ? 'Saved draft cleared. The open text is unchanged. Saving resumes when you edit or swap direction.'
      : 'The saved draft could not be fully removed because browser storage is unavailable. Open text is unchanged; autosaving is paused.');
  };

  const handleConvert = () => {
    setError('');
    setOutputText('');
    try {
      setOutputText(mode === 'j2m' ? jsonToMarkdown(inputText) : markdownToJson(inputText));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Conversion failed. Your input has been kept.');
    }
  };

  const inputLang = mode === 'j2m' ? 'json' : 'markdown';
  const outputLang = mode === 'j2m' ? 'markdown' : 'json';

  return (
    <main className="min-h-screen px-4 py-8 sm:p-8 bg-gray-950 text-white flex flex-col">
      <div className="max-w-7xl mx-auto w-full flex-grow flex flex-col">
        
        <Link href="/engineering" className="text-blue-400 hover:text-blue-300 text-sm mb-6 inline-block">
          &larr; Back to Engineering Tools
        </Link>
        
        <header className="mb-8 flex flex-wrap justify-between items-end gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">JSON ⇄ Markdown</h1>
            <p className="text-gray-400 mt-1">Convert JSON to a Markdown code block and back without changing its values.</p>
          </div>
          <button 
            type="button"
            onClick={toggleMode}
            disabled={!ready}
            className="min-h-11 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2"
          >
            <span>Swap Direction</span>
            <span aria-hidden="true">🔁</span>
          </button>
        </header>

        <div className="mb-4 space-y-2 text-sm text-gray-400">
          <p>Lossless conversion supports JSON values, objects, and arrays in a single fenced json code block. Markdown tables and other Markdown layouts are not supported.</p>
          <p>Drafts may be saved locally in this browser. Clearing a saved draft keeps the open text and pauses saving until your next edit or direction change.</p>
          <button type="button" disabled={!ready} onClick={clearSavedDraft} className="min-h-11 text-blue-400 hover:text-blue-300 underline underline-offset-4 disabled:opacity-40">Clear saved draft</button>
          <p role="status">{storageNotice}</p>
        </div>

        <div className="flex flex-col lg:flex-row gap-6 flex-grow min-h-[500px]">
          
          {/* Input Section */}
          <div className="flex-1 flex flex-col bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
            <div className="bg-gray-800 px-4 py-3 text-sm font-semibold text-gray-300 border-b border-gray-700 flex justify-between items-center">
              <span>Input: {inputLang.toUpperCase()}</span>
              <button 
                type="button"
                onClick={handleConvert}
                disabled={!ready}
                className="min-h-11 bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 rounded-md text-sm font-medium transition shadow-sm"
              >
                Convert &rarr;
              </button>
            </div>
            <div className="h-80 shrink-0 pt-2 lg:h-auto lg:shrink lg:grow">
              <Editor
                height="100%"
                language={inputLang}
                theme="vs-dark"
                value={inputText}
                onChange={changeInput}
                options={{ ariaLabel: "Converter input", readOnly: !ready, minimap: { enabled: false }, fontSize: 14, wordWrap: "on" }}
              />
            </div>
          </div>

          {/* Output Section */}
          <div className="flex-1 flex flex-col bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
            <div className="flex flex-wrap items-center gap-3 bg-gray-800 px-4 py-3 text-sm font-semibold text-gray-300 border-b border-gray-700">
              <span>Output: {outputLang.toUpperCase()}</span>
              <CopyButton text={outputText} disabled={!outputText || !!error} />
              <DownloadTextButton text={outputText} disabled={!outputText || !!error} filename={mode === 'j2m' ? 'devbox-data.md' : 'devbox-data.json'} type={mode === 'j2m' ? 'text/markdown;charset=utf-8' : 'application/json'} />
            </div>
            {error ? (
              <div role="alert" className="p-4 text-red-400 text-sm bg-red-950/20 h-full border-t-2 border-red-900/50">
                ⚠️ {error}
              </div>
            ) : (
              <div className="h-80 shrink-0 pt-2 lg:h-auto lg:shrink lg:grow">
                <Editor
                  height="100%"
                  language={outputLang}
                  theme="vs-dark"
                  value={outputText}
                  options={{ ariaLabel: "Converter output", readOnly: true, minimap: { enabled: false }, fontSize: 14, wordWrap: "on" }}
                />
              </div>
            )}
          </div>

        </div>
      </div>
    </main>
  );
}
