import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface MarkdownMessageProps {
  content: string;
  isDark: boolean;
}

const CodeBlock: React.FC<{ code: string; language: string; isDark: boolean }> = ({
  code,
  language,
  isDark,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div
      className={`my-3 rounded-xl overflow-hidden border ${
        isDark
          ? 'bg-[#040914] border-slate-700/70'
          : 'bg-slate-900 border-slate-300'
      }`}
    >
      <div className="flex items-center justify-between px-3.5 py-2 bg-slate-800/70 border-b border-slate-700/70 text-[11px] text-slate-300">
        <span className="uppercase tracking-wider font-mono text-cyan-300">
          {language || 'diagram / code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-700/60 hover:bg-slate-600/70 text-slate-200 transition-colors"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[12.5px] leading-relaxed font-mono text-slate-100 whitespace-pre">
        <code>{code}</code>
      </pre>
    </div>
  );
};

function sanitizeUrl(raw: string): string | null {
  try {
    const trimmed = raw.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return null;
  } catch {
    return null;
  }
}

function renderInline(text: string, isDark: boolean, keyPrefix: string): React.ReactNode[] {
  // Match links [label](url), inline code `code`, bold **text**, italic *text*, strike ~~text~~
  const pattern = /(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|`[^`]+`|\*\*[^*]+\*\*|~~[^~]+~~|\*[^*\n]+\*)/g;
  const parts = text.split(pattern);

  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (!part) return null;

    if (part.startsWith('[') && part.includes('](') && part.endsWith(')')) {
      const m = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (m) {
        const safe = sanitizeUrl(m[2]);
        if (safe) {
          return (
            <a
              key={key}
              href={safe}
              target="_blank"
              rel="noopener noreferrer"
              className={`underline underline-offset-2 font-medium transition-colors ${
                isDark
                  ? 'text-cyan-300 hover:text-cyan-200'
                  : 'text-blue-600 hover:text-blue-800'
              }`}
            >
              {m[1]}
            </a>
          );
        }
      }
    }

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={key}
          className={`px-1.5 py-0.5 rounded font-mono text-[0.88em] ${
            isDark
              ? 'bg-slate-800/90 text-cyan-200 border border-slate-700/60'
              : 'bg-slate-200/80 text-slate-900 border border-slate-300/70'
          }`}
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong
          key={key}
          className={isDark ? 'font-semibold text-white' : 'font-semibold text-slate-950'}
        >
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith('~~') && part.endsWith('~~') && part.length > 4) {
      return (
        <del key={key} className="opacity-70 line-through">
          {part.slice(2, -2)}
        </del>
      );
    }

    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={key} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }

    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  return /^\|?[\s:-]+\|[\s|:-]+\|?$/.test(trimmed);
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

/**
 * XSS-safe React Markdown renderer (zero dangerouslySetInnerHTML).
 * Supports headings, bold/italic/strike, inline code, fenced code/ASCII diagrams,
 * GitHub tables, ordered/unordered lists, blockquotes, horizontal rules, and links.
 */
export const MarkdownMessage: React.FC<MarkdownMessageProps> = ({ content, isDark }) => {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Empty line
    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      elements.push(
        <CodeBlock key={`code-${i}`} code={codeLines.join('\n')} language={lang} isDark={isDark} />,
      );
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      elements.push(
        <hr
          key={`hr-${i}`}
          className={`my-4 ${isDark ? 'border-slate-700/70' : 'border-slate-300'}`}
        />,
      );
      i += 1;
      continue;
    }

    // Heading
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const cls =
        level === 1
          ? `text-lg sm:text-xl font-semibold mt-4 mb-2 ${isDark ? 'text-white' : 'text-slate-950'}`
          : level === 2
            ? `text-base sm:text-lg font-semibold mt-4 mb-1.5 ${isDark ? 'text-cyan-200' : 'text-slate-900'}`
            : `text-sm sm:text-[15px] font-semibold mt-3 mb-1 ${isDark ? 'text-slate-100' : 'text-slate-800'}`;
      elements.push(
        <div key={`h-${i}`} className={cls}>
          {renderInline(text, isDark, `h-${i}`)}
        </div>,
      );
      i += 1;
      continue;
    }

    // GitHub Markdown Table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim().length > 0) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      elements.push(
        <div
          key={`tbl-${i}`}
          className={`my-3 overflow-x-auto rounded-xl border ${
            isDark ? 'border-slate-700/80' : 'border-slate-300'
          }`}
        >
          <table className="w-full text-left text-[13px] border-collapse">
            <thead className={isDark ? 'bg-slate-800/85 text-cyan-200' : 'bg-slate-100 text-slate-800'}>
              <tr>
                {headers.map((h, hIdx) => (
                  <th
                    key={hIdx}
                    className={`px-3.5 py-2 font-semibold border-b whitespace-nowrap ${
                      isDark ? 'border-slate-700' : 'border-slate-300'
                    }`}
                  >
                    {renderInline(h, isDark, `th-${i}-${hIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className={isDark ? 'divide-y divide-slate-800' : 'divide-y divide-slate-200'}>
              {rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className={
                    isDark
                      ? 'hover:bg-slate-800/40'
                      : 'hover:bg-slate-50'
                  }
                >
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="px-3.5 py-2 align-top">
                      {renderInline(row[cIdx] ?? '', isDark, `td-${i}-${rIdx}-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      elements.push(
        <blockquote
          key={`q-${i}`}
          className={`my-2.5 pl-3.5 py-1 border-l-2 italic ${
            isDark
              ? 'border-cyan-400/70 text-slate-300 bg-cyan-500/5 rounded-r-lg pr-3'
              : 'border-blue-500/70 text-slate-700 bg-blue-50 rounded-r-lg pr-3'
          }`}
        >
          {quoteLines.map((ql, idx) => (
            <p key={idx} className="leading-relaxed">
              {renderInline(ql, isDark, `q-${i}-${idx}`)}
            </p>
          ))}
        </blockquote>,
      );
      continue;
    }

    // Unordered list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i += 1;
      }
      elements.push(
        <ul key={`ul-${i}`} className="my-2 pl-5 list-disc space-y-1.5 marker:text-cyan-400">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item, isDark, `ul-${i}-${idx}`)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      elements.push(
        <ol key={`ol-${i}`} className="my-2 pl-5 list-decimal space-y-1.5 marker:text-cyan-400 marker:font-medium">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item, isDark, `ol-${i}-${idx}`)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    // Paragraph (gather consecutive plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('>') &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim()) &&
      !(lines[i].trim().includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    elements.push(
      <p key={`p-${i}`} className="my-2 leading-[1.65] whitespace-pre-wrap">
        {renderInline(paraLines.join('\n'), isDark, `p-${i}`)}
      </p>,
    );
  }

  return <div className="text-[14.5px] break-words space-y-0.5">{elements}</div>;
};
