/**
 * Pure extraction and sanitization helpers for generated HTML apps and Mermaid diagrams.
 */

export function extractHtmlDocument(raw: string): string {
  const trimmed = raw.trim();
  const fencedHtml = trimmed.match(/```(?:html)?\s*\n([\s\S]*?)```/i);
  const candidate = (fencedHtml ? fencedHtml[1] : trimmed).trim();

  if (/<(!doctype|html)/i.test(candidate)) {
    return candidate;
  }

  // Wrap partial HTML fragment into a valid standalone document
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>JARVIS Generated Preview</title>
</head>
<body style="margin:0;background:#090d12;color:#e6faff;font-family:system-ui,sans-serif;">
${candidate}
</body>
</html>`;
}

export function extractMermaidCode(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:mermaid)?\s*\n([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : trimmed).trim();

  // Strip leading "mermaid" keyword if model emitted it without fence
  const cleaned = candidate.replace(/^mermaid\s*\n/i, '').trim();

  if (!/^(flowchart|graph|sequenceDiagram|classDiagram|stateDiagram|erDiagram|gantt|pie|mindmap)/i.test(cleaned)) {
    return `flowchart TD\n  A[Start] --> B[${cleaned.slice(0, 48).replace(/[\[\]]/g, '') || 'Process'}]\n  B --> C[Complete]`;
  }
  return cleaned;
}

export function formatJarvisClock(date: Date): { day: string; dateStr: string; timeStr: string } {
  const day = date.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase();
  const dateStr = date.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  }).toUpperCase();
  const timeStr = date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  return { day, dateStr, timeStr };
}
