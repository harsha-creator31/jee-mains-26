import React from 'react';
import katex from 'katex';

interface MathContentProps {
  text: string;
  inline?: boolean;
  className?: string;
}

function renderKatexHtml(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr.trim(), {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
      output: 'html',
    });
  } catch {
    return expr;
  }
}

/**
 * Normalizes plain-text math expressions (outside $...$) into human-readable
 * mathematical symbols and real HTML <sup> / <sub> elements so students never
 * see raw programming syntax like `2^2`, `**`, `sqrt(...)`, or `<=`.
 */
function renderPlainTextMath(segment: string, keyPrefix: string): React.ReactNode[] {
  const cleaned = segment
    .replace(/`([^`]+)`/g, '$1')
    .replace(/<=/g, '≤')
    .replace(/>=/g, '≥')
    .replace(/!=/g, '≠')
    .replace(/->/g, '→')
    .replace(/\+-/g, '±')
    .replace(/\bsqrt\(([^)]+)\)/gi, '√($1)')
    .replace(/(\d|\))\s*\*\s*(\d|\(|[a-zA-Z])/g, '$1 × $2');

  // Split first on **bold** spans
  const boldParts = cleaned.split(/(\*\*[^*]+\*\*)/g);
  const nodes: React.ReactNode[] = [];

  boldParts.forEach((part, bIdx) => {
    if (!part) return;
    const isBold = part.startsWith('**') && part.endsWith('**') && part.length > 4;
    const inner = isBold ? part.slice(2, -2) : part;

    // Split on exponents like 2^2, x^{n+1}, 10^-3, (a+b)^2 and subscripts like v_0, I_{cm}
    const tokenRegex = /(\^\{[^}]+\}|\^-?\d+|\^[a-zA-Z0-9]+|_\{[^}]+\}|_[a-zA-Z0-9]+)/g;
    const tokens = inner.split(tokenRegex);

    const renderedTokens = tokens.map((tok, tIdx) => {
      if (!tok) return null;
      if (tok.startsWith('^')) {
        const exp = tok.startsWith('^{') ? tok.slice(2, -1) : tok.slice(1);
        return (
          <sup key={`${keyPrefix}-b${bIdx}-t${tIdx}`} className="text-[0.75em] leading-none font-medium">
            {exp}
          </sup>
        );
      }
      if (tok.startsWith('_')) {
        const sub = tok.startsWith('_{') ? tok.slice(2, -1) : tok.slice(1);
        return (
          <sub key={`${keyPrefix}-b${bIdx}-t${tIdx}`} className="text-[0.75em] leading-none">
            {sub}
          </sub>
        );
      }
      return <React.Fragment key={`${keyPrefix}-b${bIdx}-t${tIdx}`}>{tok}</React.Fragment>;
    });

    if (isBold) {
      nodes.push(
        <strong key={`${keyPrefix}-bold-${bIdx}`} className="font-semibold">
          {renderedTokens}
        </strong>
      );
    } else {
      nodes.push(<React.Fragment key={`${keyPrefix}-seg-${bIdx}`}>{renderedTokens}</React.Fragment>);
    }
  });

  return nodes;
}

/**
 * Renders mixed prose + inline LaTeX ($...$ or \(...\)) + plain-text powers/subscripts.
 */
function renderInlineMixed(line: string, keyPrefix: string): React.ReactNode[] {
  const mathRegex = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\$[^$\n]+?\$|\\\([\s\S]+?\\\))/g;
  const parts = line.split(mathRegex);
  const out: React.ReactNode[] = [];

  parts.forEach((part, idx) => {
    if (!part) return;
    if (
      (part.startsWith('$$') && part.endsWith('$$')) ||
      (part.startsWith('\\[') && part.endsWith('\\]'))
    ) {
      const expr = part.slice(2, -2);
      out.push(
        <span
          key={`${keyPrefix}-dm-${idx}`}
          className="inline-block my-1 align-middle"
          dangerouslySetInnerHTML={{ __html: renderKatexHtml(expr, false) }}
        />
      );
    } else if (
      (part.startsWith('$') && part.endsWith('$') && part.length > 2) ||
      (part.startsWith('\\(') && part.endsWith('\\)'))
    ) {
      const expr = part.startsWith('$') ? part.slice(1, -1) : part.slice(2, -2);
      out.push(
        <span
          key={`${keyPrefix}-im-${idx}`}
          className="inline align-baseline"
          dangerouslySetInnerHTML={{ __html: renderKatexHtml(expr, false) }}
        />
      );
    } else {
      out.push(...renderPlainTextMath(part, `${keyPrefix}-pt-${idx}`));
    }
  });

  return out;
}

function stripCodeFences(raw: string): string {
  return raw
    .replace(/```[a-zA-Z]*\n?/g, '')
    .replace(/```/g, '')
    .trim();
}

export function MathContent({ text, inline = false, className = '' }: MathContentProps) {
  const normalized = stripCodeFences(text || '');
  if (!normalized) return null;

  if (inline) {
    return <span className={className}>{renderInlineMixed(normalized, 'inline')}</span>;
  }

  // Split display math blocks ($$...$$ or \[...\]) from surrounding prose blocks
  const blockRegex = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\])/g;
  const blocks = normalized.split(blockRegex);

  return (
    <div className={`space-y-2 leading-relaxed ${className}`}>
      {blocks.map((block, bIdx) => {
        const trimmed = block.trim();
        if (!trimmed) return null;

        if (
          (trimmed.startsWith('$$') && trimmed.endsWith('$$')) ||
          (trimmed.startsWith('\\[') && trimmed.endsWith('\\]'))
        ) {
          const expr = trimmed.slice(2, -2);
          return (
            <div
              key={`disp-${bIdx}`}
              className="my-2.5 py-2 px-3 rounded-lg bg-slate-100/70 dark:bg-slate-900/70 overflow-x-auto text-center"
              dangerouslySetInnerHTML={{ __html: renderKatexHtml(expr, true) }}
            />
          );
        }

        const lines = trimmed.split('\n');
        return (
          <div key={`prose-${bIdx}`} className="space-y-1.5">
            {lines.map((rawLine, lIdx) => {
              const line = rawLine.trim();
              if (!line) return <div key={`sp-${bIdx}-${lIdx}`} className="h-1" />;
              if (/^[-*_]{3,}$/.test(line)) {
                return (
                  <hr
                    key={`hr-${bIdx}-${lIdx}`}
                    className="border-slate-200 dark:border-slate-800 my-2"
                  />
                );
              }

              // Markdown heading (#, ##, ###, ####)
              const headingMatch = line.match(/^#{1,4}\s+(.*)$/);
              if (headingMatch) {
                return (
                  <div
                    key={`hd-${bIdx}-${lIdx}`}
                    className="font-semibold text-slate-900 dark:text-slate-50 pt-1.5"
                  >
                    {renderInlineMixed(headingMatch[1], `hd-${bIdx}-${lIdx}`)}
                  </div>
                );
              }

              // Bullet point (-, *, •)
              const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
              if (bulletMatch) {
                return (
                  <div key={`bl-${bIdx}-${lIdx}`} className="flex items-start gap-2 pl-1">
                    <span aria-hidden="true" className="text-blue-600 dark:text-blue-400 mt-0.5">
                      •
                    </span>
                    <div className="flex-1 min-w-0">
                      {renderInlineMixed(bulletMatch[1], `bl-${bIdx}-${lIdx}`)}
                    </div>
                  </div>
                );
              }

              // Numbered step (1., 2., Step 1:)
              const numMatch = line.match(/^(\d+\.)\s+(.*)$/);
              if (numMatch) {
                return (
                  <div key={`nm-${bIdx}-${lIdx}`} className="flex items-start gap-2 pl-0.5">
                    <span className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums shrink-0">
                      {numMatch[1]}
                    </span>
                    <div className="flex-1 min-w-0">
                      {renderInlineMixed(numMatch[2], `nm-${bIdx}-${lIdx}`)}
                    </div>
                  </div>
                );
              }

              return (
                <p key={`p-${bIdx}-${lIdx}`} className="break-words">
                  {renderInlineMixed(line, `p-${bIdx}-${lIdx}`)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
