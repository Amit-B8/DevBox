"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import CopyButton from '@/components/CopyButton';
import DownloadTextButton from '@/components/DownloadTextButton';

const Editor = dynamic(() => import('@monaco-editor/react'), {
  ssr: false,
  loading: () => <div className="flex h-full min-h-[220px] items-center justify-center bg-gray-950/60 p-4 text-sm text-gray-400">Loading editor...</div>,
});

const defaultInputText = '{\n  "projectName": "DevBox",\n  "status": "Active"\n}';

export default function JsonToMarkdown() {
  const [mode, setMode] = useState<'j2m' | 'm2j'>(() => {
    if (typeof window === 'undefined') {
      return 'j2m';
    }

    const savedMode = window.localStorage.getItem('devbox-json-md-mode');
    return savedMode === 'm2j' ? 'm2j' : 'j2m';
  });
  const [inputText, setInputText] = useState(() => {
    if (typeof window === 'undefined') {
      return defaultInputText;
    }

    const saved = window.localStorage.getItem('devbox-json-md-input');
    return saved || defaultInputText;
  });
  const [outputText, setOutputText] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('devbox-json-md-input', inputText);
      window.localStorage.setItem('devbox-json-md-mode', mode);
    }
  }, [inputText, mode]);

  const toggleMode = () => {
    setMode(prev => (prev === 'j2m' ? 'm2j' : 'j2m'));
    setInputText(outputText); // Move output to input for easy round-tripping
    setOutputText('');
    setError('');
  };

  const handleConvert = () => {
    setError('');
    setOutputText('');
    
    if (mode === 'j2m') {
      // JSON to Markdown
      try {
        const parsed = JSON.parse(inputText);
        let markdown = `### JSON Payload\n\n`;
        markdown += `| Key | Value |\n|---|---|\n`;
        
        for (const [key, value] of Object.entries(parsed)) {
          const formattedValue = typeof value === 'object' ? JSON.stringify(value) : String(value);
          markdown += `| **${key}** | \`${formattedValue}\` |\n`;
        }
        setOutputText(markdown);
      } catch {
        setError('Invalid JSON format. Please check your syntax.');
      }
    } else {
      // Markdown to JSON
      try {
        const lines = inputText.split('\n');
        const resultObj: Record<string, unknown> = {};
        
        for (let line of lines) {
          line = line.trim();
          // Find table rows
          if (line.startsWith('|') && line.endsWith('|')) {
            if (line.includes('---')) continue; // Skip header separator
            
            const parts = line.split('|').map(s => s.trim()).filter(Boolean);
            if (parts.length >= 2) {
              // Skip the header text itself
              if (parts[0].toLowerCase() === 'key' && parts[1].toLowerCase() === 'value') continue;
              
              // Clean formatting (remove ** and backticks)
              const cleanKey = parts[0].replace(/\*\*/g, '').trim();
              const cleanVal = parts[1].replace(/^`|`$/g, '').trim();
              
              // Try to parse the value back to its original type (number, boolean, object)
              try {
                resultObj[cleanKey] = JSON.parse(cleanVal);
              } catch {
                resultObj[cleanKey] = cleanVal; // Keep as string if parsing fails
              }
            }
          }
        }
        
        if (Object.keys(resultObj).length === 0) {
          setError('No valid Markdown table found.');
          return;
        }
        
        setOutputText(JSON.stringify(resultObj, null, 2));
      } catch {
        setError('Failed to parse Markdown table.');
      }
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
            <p className="text-gray-400 mt-1">Convert JSON payloads into formatted Markdown tables and back.</p>
          </div>
          <button 
            type="button"
            onClick={toggleMode}
            className="min-h-11 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2"
          >
            <span>Swap Direction</span>
            <span aria-hidden="true">🔁</span>
          </button>
        </header>

        <div className="flex flex-col lg:flex-row gap-6 flex-grow min-h-[500px]">
          
          {/* Input Section */}
          <div className="flex-1 flex flex-col bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
            <div className="bg-gray-800 px-4 py-3 text-sm font-semibold text-gray-300 border-b border-gray-700 flex justify-between items-center">
              <span>Input: {inputLang.toUpperCase()}</span>
              <button 
                type="button"
                onClick={handleConvert}
                className="min-h-11 bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 rounded-md text-sm font-medium transition shadow-sm"
              >
                Convert &rarr;
              </button>
            </div>
            <div className="flex-grow pt-2">
              <Editor
                height="100%"
                language={inputLang}
                theme="vs-dark"
                value={inputText}
                onChange={(value) => { setInputText(value || ''); setOutputText(''); setError(''); }}
                options={{ minimap: { enabled: false }, fontSize: 14, wordWrap: "on" }}
              />
            </div>
          </div>

          {/* Output Section */}
          <div className="flex-1 flex flex-col bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
            <div className="flex flex-wrap items-center gap-3 bg-gray-800 px-4 py-3 text-sm font-semibold text-gray-300 border-b border-gray-700">
              <span>Output: {outputLang.toUpperCase()}</span>
              <CopyButton text={outputText} disabled={!!error} />
              <DownloadTextButton text={outputText} disabled={!!error} filename={mode === 'j2m' ? 'devbox-table.md' : 'devbox-data.json'} type={mode === 'j2m' ? 'text/markdown;charset=utf-8' : 'application/json'} />
            </div>
            {error ? (
              <div role="alert" className="p-4 text-red-400 text-sm bg-red-950/20 h-full border-t-2 border-red-900/50">
                ⚠️ {error}
              </div>
            ) : (
              <div className="flex-grow pt-2">
                <Editor
                  height="100%"
                  language={outputLang}
                  theme="vs-dark"
                  value={outputText}
                  options={{ readOnly: true, minimap: { enabled: false }, fontSize: 14, wordWrap: "on" }}
                />
              </div>
            )}
          </div>

        </div>
      </div>
    </main>
  );
}
