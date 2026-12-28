import React, { useMemo } from 'react';
import katex from 'katex';
import { cn } from '@/utils/cn';

export interface MathRendererProps {
  text: string;
  className?: string;
  /** Gunakan span (inline) jika dirender di dalam tombol/label inline */
  inline?: boolean;
}

interface ParsedSegment {
  type: 'text' | 'inline-math' | 'display-math';
  content: string;
}

/**
 * Memecah string campuran teks Bahasa Indonesia + LaTeX menjadi segmen:
 * - Display math: $$ ... $$
 * - Inline math : $ ... $
 * - Teks biasa  : menormalkan `\ldots` / `\dots` menjadi `…` dan `\$` menjadi `$`
 *
 * Aman terhadap simbol `$` tunggal yang tidak berpasangan (diperlakukan sebagai teks biasa).
 */
export function tokenizeMathText(input: string): ParsedSegment[] {
  if (!input) return [];

  const segments: ParsedSegment[] = [];
  let i = 0;
  let textBuffer = '';

  const flushText = () => {
    if (textBuffer.length > 0) {
      const normalized = textBuffer
        .replace(/\\ldots|\\dots/g, '…')
        .replace(/\\\$/g, '$');
      segments.push({ type: 'text', content: normalized });
      textBuffer = '';
    }
  };

  while (i < input.length) {
    // Pertahankan \$ sebagai karakter dolar literal di teks
    if (input[i] === '\\' && input[i + 1] === '$') {
      textBuffer += '\\$';
      i += 2;
      continue;
    }

    // Display math $$ ... $$
    if (input[i] === '$' && input[i + 1] === '$') {
      const closeIdx = input.indexOf('$$', i + 2);
      if (closeIdx !== -1) {
        flushText();
        const expr = input.slice(i + 2, closeIdx).trim();
        if (expr.length > 0) {
          segments.push({ type: 'display-math', content: expr });
        }
        i = closeIdx + 2;
        continue;
      }
      textBuffer += '$$';
      i += 2;
      continue;
    }

    // Inline math $ ... $
    if (input[i] === '$') {
      let closeIdx = -1;
      for (let j = i + 1; j < input.length; j += 1) {
        if (input[j] === '\\' && input[j + 1] === '$') {
          j += 1;
          continue;
        }
        if (input[j] === '$') {
          closeIdx = j;
          break;
        }
      }

      if (closeIdx !== -1 && closeIdx > i + 1) {
        flushText();
        const expr = input.slice(i + 1, closeIdx);
        segments.push({ type: 'inline-math', content: expr });
        i = closeIdx + 1;
        continue;
      }

      textBuffer += '$';
      i += 1;
      continue;
    }

    textBuffer += input[i];
    i += 1;
  }

  flushText();
  return segments;
}

function renderKatexSafe(expr: string, displayMode: boolean): { html: string | null; fallback: string } {
  try {
    const html = katex.renderToString(expr, {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
      trust: false,
      output: 'htmlAndMathml',
    });
    return { html, fallback: expr };
  } catch {
    return { html: null, fallback: expr };
  }
}

export const MathRenderer: React.FC<MathRendererProps> = ({
  text,
  className,
  inline = false,
}) => {
  const renderedSegments = useMemo(() => {
    const tokens = tokenizeMathText(text);
    return tokens.map((seg, idx) => {
      if (seg.type === 'text') {
        return { key: `txt-${idx}`, type: 'text' as const, content: seg.content, html: null };
      }
      const isDisplay = seg.type === 'display-math';
      const { html, fallback } = renderKatexSafe(seg.content, isDisplay);
      return {
        key: `${seg.type}-${idx}`,
        type: seg.type,
        content: fallback,
        html,
      };
    });
  }, [text]);

  const Wrapper = inline ? 'span' : 'div';

  return (
    <Wrapper className={cn('leading-relaxed break-words', className)}>
      {renderedSegments.map((seg) => {
        if (seg.type === 'text') {
          return <React.Fragment key={seg.key}>{seg.content}</React.Fragment>;
        }

        if (seg.html === null) {
          return (
            <code
              key={seg.key}
              className="mx-0.5 rounded bg-amber-50 px-1.5 py-0.5 font-mono text-xs text-amber-800 border border-amber-200"
            >
              {seg.content}
            </code>
          );
        }

        if (seg.type === 'display-math') {
          return (
            <span
              key={seg.key}
              className="block my-2 overflow-x-auto"
              dangerouslySetInnerHTML={{ __html: seg.html }}
            />
          );
        }

        return (
          <span
            key={seg.key}
            className="inline-block align-baseline"
            dangerouslySetInnerHTML={{ __html: seg.html }}
          />
        );
      })}
    </Wrapper>
  );
};
