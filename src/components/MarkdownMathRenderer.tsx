import katex from 'katex';
import React from 'react';

interface MarkdownMathRendererProps {
  content: string;
  className?: string;
}

function renderLatexToHtml(tex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(tex.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  } catch {
    return tex;
  }
}

function renderInlineSegments(text: string): React.ReactNode[] {
  // Split display math $$...$$, inline math $...$, bold **...**, inline code `...`
  const tokenRegex = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|\*\*[^*]+?\*\*|`[^`\n]+?`)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('$$') && part.endsWith('$$')) {
      const tex = part.slice(2, -2);
      return (
        <span
          key={idx}
          className="block my-2 overflow-x-auto text-[#7DF9FF]"
          dangerouslySetInnerHTML={{ __html: renderLatexToHtml(tex, true) }}
        />
      );
    }
    if (part.startsWith('$') && part.endsWith('$')) {
      const tex = part.slice(1, -1);
      return (
        <span
          key={idx}
          className="inline-block align-middle text-[#7DF9FF]"
          dangerouslySetInnerHTML={{ __html: renderLatexToHtml(tex, false) }}
        />
      );
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#7DF9FF]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="font-mono-hud text-xs bg-[#06202c] text-[#7DF9FF] px-1.5 py-0.5 border border-[#00B8D4]/30"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const MarkdownMathRenderer: React.FC<MarkdownMathRendererProps> = ({
  content,
  className = '',
}) => {
  // Split fenced code blocks first
  const blocks = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className={`space-y-2 text-[15px] leading-relaxed text-[#D8F6FF] ${className}`}>
      {blocks.map((block, bIdx) => {
        if (block.startsWith('```') && block.endsWith('```')) {
          const inner = block.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, '');
          return (
            <pre
              key={bIdx}
              className="font-mono-hud text-xs bg-[#031018] border border-[#00B8D4]/30 p-3 overflow-x-auto text-[#7DF9FF]"
            >
              <code>{inner}</code>
            </pre>
          );
        }

        const lines = block.split('\n');
        return (
          <div key={bIdx} className="space-y-1.5">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={lIdx} className="h-1" />;

              if (trimmed.startsWith('### ')) {
                return (
                  <h4 key={lIdx} className="font-hud text-sm tracking-wide text-[#7DF9FF] pt-1">
                    {renderInlineSegments(trimmed.slice(4))}
                  </h4>
                );
              }
              if (trimmed.startsWith('## ')) {
                return (
                  <h3 key={lIdx} className="font-hud text-base tracking-wide text-[#7DF9FF] pt-1.5">
                    {renderInlineSegments(trimmed.slice(3))}
                  </h3>
                );
              }
              if (trimmed.startsWith('# ')) {
                return (
                  <h2 key={lIdx} className="font-hud text-lg tracking-wide text-[#7DF9FF] pt-1.5">
                    {renderInlineSegments(trimmed.slice(2))}
                  </h2>
                );
              }
              if (/^[-*]\s+/.test(trimmed)) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-2">
                    <span className="text-[#00B8D4] mt-1">▸</span>
                    <span className="flex-1">{renderInlineSegments(trimmed.replace(/^[-*]\s+/, ''))}</span>
                  </div>
                );
              }
              if (/^\d+\.\s+/.test(trimmed)) {
                const num = trimmed.match(/^(\d+\.)\s+/)?.[1];
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-2">
                    <span className="font-mono-hud text-xs text-[#7DF9FF] mt-1">{num}</span>
                    <span className="flex-1">{renderInlineSegments(trimmed.replace(/^\d+\.\s+/, ''))}</span>
                  </div>
                );
              }
              return <p key={lIdx}>{renderInlineSegments(trimmed)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
};

export const KatexBlock: React.FC<{ latex: string; displayMode?: boolean }> = ({
  latex,
  displayMode = true,
}) => {
  return (
    <div
      className="text-[#7DF9FF] overflow-x-auto"
      dangerouslySetInnerHTML={{ __html: renderLatexToHtml(latex, displayMode) }}
    />
  );
};
