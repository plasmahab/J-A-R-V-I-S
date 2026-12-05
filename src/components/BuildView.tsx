import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Loader2,
  Monitor,
  Smartphone,
  Sparkles,
  Wand2,
} from 'lucide-react';
import React, { useState } from 'react';
import { generateBuiltApp } from '../services/api';

interface BuildViewProps {
  deepThink: boolean;
}

const STARTER_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Stark Scientific Calculator</title>
  <style>
    * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #020912; color: #e6faff; padding: 16px; }
    .calc { width: 100%; max-width: 320px; background: #051622; border: 1px solid #00b8d4; padding: 16px; border-radius: 12px; box-shadow: 0 0 24px rgba(0,184,212,.22); }
    .screen { width: 100%; background: #01070c; border: 1px solid rgba(125,249,255,.35); color: #7df9ff; font-size: 28px; text-align: right; padding: 14px 12px; border-radius: 8px; margin-bottom: 12px; font-variant-numeric: tabular-nums; overflow-x: auto; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    button { min-height: 48px; border: 1px solid rgba(0,184,212,.35); background: #082233; color: #e6faff; font-size: 18px; border-radius: 8px; cursor: pointer; }
    button:hover { background: #0d364f; }
    button.op { color: #7df9ff; background: #0a2d42; }
    button.eq { background: #00b8d4; color: #001018; font-weight: 700; grid-column: span 2; }
  </style>
</head>
<body>
  <div class="calc">
    <div id="disp" class="screen">0</div>
    <div class="grid">
      <button class="op" onclick="clr()">C</button>
      <button class="op" onclick="back()">DEL</button>
      <button class="op" onclick="add('%')">%</button>
      <button class="op" onclick="add('/')">/</button>
      <button onclick="add('7')">7</button>
      <button onclick="add('8')">8</button>
      <button onclick="add('9')">9</button>
      <button class="op" onclick="add('*')">*</button>
      <button onclick="add('4')">4</button>
      <button onclick="add('5')">5</button>
      <button onclick="add('6')">6</button>
      <button class="op" onclick="add('-')">-</button>
      <button onclick="add('1')">1</button>
      <button onclick="add('2')">2</button>
      <button onclick="add('3')">3</button>
      <button class="op" onclick="add('+')">+</button>
      <button onclick="add('0')">0</button>
      <button onclick="add('.')">.</button>
      <button class="eq" onclick="solve()">=</button>
    </div>
  </div>
  <script>
    let cur = '';
    const d = document.getElementById('disp');
    function add(v) { cur += v; d.textContent = cur || '0'; }
    function clr() { cur = ''; d.textContent = '0'; }
    function back() { cur = cur.slice(0, -1); d.textContent = cur || '0'; }
    function solve() {
      try {
        if (!/^[0-9+\\-*/%.()\\s]+$/.test(cur)) throw new Error();
        cur = String(Function('return (' + cur + ')')());
        d.textContent = cur;
      } catch { d.textContent = 'ERR'; cur = ''; }
    }
  </script>
</body>
</html>`;

export const BuildView: React.FC<BuildViewProps> = ({ deepThink }) => {
  const [prompt, setPrompt] = useState('Make a sleek calculator website');
  const [improveText, setImproveText] = useState('');
  const [htmlCode, setHtmlCode] = useState(STARTER_HTML);
  const [summary, setSummary] = useState('Interactive calculator live preview ready, boss.');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'preview' | 'code'>('preview');
  const [previewWidth, setPreviewWidth] = useState<'desktop' | 'mobile'>('desktop');
  const [copied, setCopied] = useState(false);

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!prompt.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await generateBuiltApp({ prompt: prompt.trim(), deepThink });
      setHtmlCode(res.html);
      setSummary(res.summary);
      setViewMode('preview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'App builder failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleImprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!improveText.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await generateBuiltApp({
        prompt,
        currentCode: htmlCode,
        improveInstruction: improveText.trim(),
        deepThink,
      });
      setHtmlCode(res.html);
      setSummary(res.summary);
      setImproveText('');
      setViewMode('preview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Improvement request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(htmlCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback
    }
  };

  const handleDownload = () => {
    const blob = new Blob([htmlCode], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jarvis-app-${Date.now()}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleGenerate} className="hud-frame p-4 space-y-3">
        <label htmlFor="build-prompt-input" className="block font-hud text-xs uppercase text-[#7DF9FF]">
          Single-File HTML / CSS / JS App Builder
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            id="build-prompt-input"
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. Make a Pomodoro timer website with sound alerts..."
            className="flex-1 min-h-[46px] bg-[#031018] border border-[#00B8D4]/45 px-3.5 text-[15px] text-[#E6FAFF]"
          />
          <button
            type="submit"
            disabled={loading}
            className="min-h-[46px] px-5 inline-flex items-center justify-center gap-2 bg-[#00B8D4]/25 hover:bg-[#00B8D4]/40 border border-[#7DF9FF]/70 text-[#7DF9FF] font-hud text-xs uppercase hud-chamfer-sm"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Build App
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            'Make a calculator website',
            'Make a Pomodoro focus timer',
            'Make a daily expense tracker',
          ].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setPrompt(preset)}
              className="min-h-[36px] px-3 bg-[#031018] border border-[#00B8D4]/30 text-xs text-[#8BE8F7] hud-chamfer-sm"
            >
              {preset}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-2 bg-rose-950/50 border border-rose-400/50 p-3 text-sm text-rose-100">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-300" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void handleGenerate()}
            className="min-h-[38px] px-3 border border-rose-300/60 text-xs font-hud uppercase"
          >
            Retry
          </button>
        </div>
      )}

      {/* Preview / Code Workspace */}
      <div className="hud-frame p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#00B8D4]/25 pb-2">
          <p className="text-xs text-[#8AD8E8]">{summary}</p>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`min-h-[38px] px-3 inline-flex items-center gap-1.5 text-xs font-hud uppercase hud-chamfer-sm border ${
                viewMode === 'preview'
                  ? 'bg-[#00B8D4]/25 border-[#7DF9FF] text-[#7DF9FF]'
                  : 'bg-[#031018] border-[#00B8D4]/30 text-[#7CB7C5]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Live Preview
            </button>
            <button
              type="button"
              onClick={() => setViewMode('code')}
              className={`min-h-[38px] px-3 inline-flex items-center gap-1.5 text-xs font-hud uppercase hud-chamfer-sm border ${
                viewMode === 'code'
                  ? 'bg-[#00B8D4]/25 border-[#7DF9FF] text-[#7DF9FF]'
                  : 'bg-[#031018] border-[#00B8D4]/30 text-[#7CB7C5]'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              Code
            </button>
            {viewMode === 'preview' && (
              <>
                <button
                  type="button"
                  aria-label="Desktop preview width"
                  onClick={() => setPreviewWidth('desktop')}
                  className={`min-h-[38px] min-w-[38px] flex items-center justify-center border ${
                    previewWidth === 'desktop'
                      ? 'border-[#7DF9FF] text-[#7DF9FF]'
                      : 'border-[#00B8D4]/30 text-[#7CB7C5]'
                  }`}
                >
                  <Monitor className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Mobile preview width"
                  onClick={() => setPreviewWidth('mobile')}
                  className={`min-h-[38px] min-w-[38px] flex items-center justify-center border ${
                    previewWidth === 'mobile'
                      ? 'border-[#7DF9FF] text-[#7DF9FF]'
                      : 'border-[#00B8D4]/30 text-[#7CB7C5]'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="min-h-[38px] px-3 inline-flex items-center gap-1.5 bg-[#031018] border border-[#00B8D4]/45 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Code'}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="min-h-[38px] px-3 inline-flex items-center gap-1.5 bg-[#00B8D4]/20 border border-[#7DF9FF]/60 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
            >
              <Download className="w-3.5 h-3.5" />
              .html
            </button>
          </div>
        </div>

        {viewMode === 'preview' ? (
          <div className="flex justify-center bg-[#01060A] border border-[#00B8D4]/25 p-2">
            <iframe
              title="Live App Preview"
              data-testid="build-preview-iframe"
              sandbox="allow-scripts"
              srcDoc={htmlCode}
              className={`h-[380px] bg-black border border-[#00B8D4]/30 transition-all ${
                previewWidth === 'mobile' ? 'w-[360px]' : 'w-full'
              }`}
            />
          </div>
        ) : (
          <pre className="font-mono-hud text-xs bg-[#020B11] border border-[#00B8D4]/30 p-3 max-h-[380px] overflow-auto text-[#7DF9FF]">
            <code>{htmlCode}</code>
          </pre>
        )}

        {/* Improve It Follow-Up Box */}
        <form onSubmit={handleImprove} className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#00B8D4]/25">
          <input
            type="text"
            value={improveText}
            onChange={(e) => setImproveText(e.target.value)}
            placeholder="Improve it: e.g. Add keyboard support and scientific functions..."
            aria-label="Improve generated app"
            className="flex-1 min-h-[44px] bg-[#031018] border border-[#00B8D4]/45 px-3.5 text-sm text-[#E6FAFF]"
          />
          <button
            type="submit"
            disabled={loading || !improveText.trim()}
            className="min-h-[44px] px-4 inline-flex items-center justify-center gap-2 bg-[#00B8D4]/20 border border-[#7DF9FF]/60 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm disabled:opacity-45"
          >
            <Wand2 className="w-4 h-4" />
            Improve It
          </button>
        </form>
      </div>
    </div>
  );
};
