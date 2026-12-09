import { useState } from 'react';

/** What the scan saw, so it can be shared to fix the parser. Holds no names or addresses. */
export function Diagnostic({ text, summary = 'What the scan saw' }: { text: string; summary?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
  };
  return (
    <details className="diag">
      <summary>{summary}</summary>
      <pre>{text}</pre>
      <button className="btn outline small" onClick={copy}>{copied ? 'Copied' : 'Copy details'}</button>
    </details>
  );
}

// ---------- Receipt ----------
