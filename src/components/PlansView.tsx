import {
  AlertTriangle,
  Download,
  GitBranch,
  Loader2,
  RotateCcw,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import mermaid from 'mermaid';
import React, { useEffect, useId, useRef, useState } from 'react';
import { generatePlanAndFlowchart } from '../services/api';
import type { PlanResult } from '../types/jarvis';

interface PlansViewProps {
  deepThink: boolean;
}

const STARTER_PLAN: PlanResult = {
  title: 'J.A.R.V.I.S Voice Pipeline Architecture',
  mermaidCode: `flowchart TD
  A["Wake Word: Hey Jarvis"] --> B["Speech Recognition Stream"]
  B --> C{"Intent Router"}
  C -->|"App Launch"| D["Android Intent / Web Fallback"]
  C -->|"Camera / Vision"| E["Optical Sensor + Gemini Vision"]
  C -->|"Study / STEM"| F["2-Pass Solver + KaTeX"]
  C -->|"General Q&A"| G["Gemini + Search Grounding"]
  D --> H["Voice Confirmation"]
  E --> H
  F --> H
  G --> H`,
  milestones: [
    {
      phase: 'Phase 1: Core HUD & Voice',
      timeframe: 'Days 1–2',
      tasks: [
        { title: 'Configure Arc Reactor state machine & telemetry', done: true },
        { title: 'Wire Web Speech API & audio waveform analyzer', done: true },
      ],
    },
    {
      phase: 'Phase 2: Multimodal Capabilities',
      timeframe: 'Days 3–5',
      tasks: [
        { title: 'Integrate Gemini Search grounding & openTarget tool', done: true },
        { title: 'Build 2-pass STEM solver, camera vision & PWA install', done: false },
      ],
    },
  ],
};

mermaid.initialize({
  startOnLoad: false,
  theme: 'base',
  securityLevel: 'strict',
  themeVariables: {
    darkMode: true,
    background: '#02090F',
    primaryColor: '#042636',
    primaryTextColor: '#E6FAFF',
    primaryBorderColor: '#7DF9FF',
    lineColor: '#00B8D4',
    secondaryColor: '#031926',
    tertiaryColor: '#063347',
    mainBkg: '#042636',
    nodeBorder: '#7DF9FF',
    clusterBkg: '#02121C',
    edgeLabelBackground: '#02090F',
    textColor: '#E6FAFF',
    fontFamily: 'Rajdhani, sans-serif',
  },
});

export const PlansView: React.FC<PlansViewProps> = ({ deepThink }) => {
  const [idea, setIdea] = useState('Building and launching a mobile SaaS startup');
  const [plan, setPlan] = useState<PlanResult>(STARTER_PLAN);
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [renderError, setRenderError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);

  const diagramId = useId().replace(/:/g, '_');
  const svgContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const renderDiagram = async () => {
      setRenderError(null);
      try {
        const { svg } = await mermaid.render(`jarvis_mermaid_${diagramId}_${Date.now()}`, plan.mermaidCode);
        if (!cancelled) {
          setSvgMarkup(svg);
        }
      } catch (err) {
        if (!cancelled) {
          setRenderError(err instanceof Error ? err.message : 'Unable to parse Mermaid diagram.');
        }
      }
    };
    void renderDiagram();
    return () => {
      cancelled = true;
    };
  }, [diagramId, plan.mermaidCode]);

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!idea.trim()) return;
    setLoading(true);
    setApiError(null);
    try {
      const res = await generatePlanAndFlowchart({ idea: idea.trim(), deepThink });
      setPlan(res);
      setZoom(1);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to generate flowchart.');
    } finally {
      setLoading(false);
    }
  };

  const downloadSvg = () => {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jarvis-flowchart-${Date.now()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPng = () => {
    const svgEl = svgContainerRef.current?.querySelector('svg');
    if (!svgEl) return;
    const serialized = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const rect = svgEl.getBoundingClientRect();
      const w = Math.max(800, Math.round(rect.width * 2));
      const h = Math.max(500, Math.round(rect.height * 2));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `jarvis-flowchart-${Date.now()}.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const toggleMilestoneTask = (mIdx: number, tIdx: number) => {
    setPlan((prev) => ({
      ...prev,
      milestones: prev.milestones.map((m, mi) =>
        mi !== mIdx
          ? m
          : {
              ...m,
              tasks: m.tasks.map((t, ti) => (ti !== tIdx ? t : { ...t, done: !t.done })),
            },
      ),
    }));
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleGenerate} className="hud-frame p-4 space-y-3">
        <label htmlFor="plan-idea-input" className="block font-hud text-xs uppercase text-[#7DF9FF]">
          Flowchart &amp; Project Plan Architect
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            id="plan-idea-input"
            type="text"
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            placeholder="Describe any process, system architecture, or project goal..."
            className="flex-1 min-h-[46px] bg-[#031018] border border-[#00B8D4]/45 px-3.5 text-[15px] text-[#E6FAFF]"
          />
          <button
            type="submit"
            disabled={loading}
            className="min-h-[46px] px-5 inline-flex items-center justify-center gap-2 bg-[#00B8D4]/25 hover:bg-[#00B8D4]/40 border border-[#7DF9FF]/70 text-[#7DF9FF] font-hud text-xs uppercase hud-chamfer-sm"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Generate Plan
          </button>
        </div>
      </form>

      {apiError && (
        <div role="alert" className="flex items-center justify-between gap-2 bg-rose-950/50 border border-rose-400/50 p-3 text-sm text-rose-100">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-300" />
            {apiError}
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

      {/* Rendered Mermaid Flowchart */}
      <div className="hud-frame p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#00B8D4]/25 pb-2">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-[#7DF9FF]" aria-hidden="true" />
            <h3 className="font-hud text-xs uppercase text-[#7DF9FF]">{plan.title}</h3>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-label="Zoom out flowchart"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center bg-[#031018] border border-[#00B8D4]/40 text-[#7DF9FF]"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="font-mono-hud text-xs text-[#8AD8E8] px-1">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              aria-label="Zoom in flowchart"
              onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center bg-[#031018] border border-[#00B8D4]/40 text-[#7DF9FF]"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Reset zoom"
              onClick={() => setZoom(1)}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center bg-[#031018] border border-[#00B8D4]/40 text-[#7DF9FF]"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={downloadSvg}
              className="min-h-[38px] px-3 inline-flex items-center gap-1.5 bg-[#031018] border border-[#00B8D4]/45 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
            >
              <Download className="w-3.5 h-3.5" />
              SVG
            </button>
            <button
              type="button"
              onClick={downloadPng}
              className="min-h-[38px] px-3 inline-flex items-center gap-1.5 bg-[#00B8D4]/20 border border-[#7DF9FF]/60 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
            >
              <Download className="w-3.5 h-3.5" />
              PNG
            </button>
          </div>
        </div>

        {renderError ? (
          <p className="text-sm text-rose-300">{renderError}</p>
        ) : (
          <div className="overflow-auto bg-[#02090F] border border-[#00B8D4]/25 p-4 min-h-[280px] flex justify-center">
            <div
              ref={svgContainerRef}
              data-testid="mermaid-diagram"
              className="origin-top transition-transform duration-150 inline-flex justify-center"
              style={{ transform: `scale(${zoom})` }}
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
          </div>
        )}
      </div>

      {/* Project Milestones & Timeline */}
      <div className="hud-frame p-4 space-y-3">
        <h3 className="font-hud text-xs uppercase text-[#7DF9FF]">
          Execution Milestones &amp; Timeline
        </h3>
        <div className="grid gap-3 md:grid-cols-2">
          {plan.milestones.map((m, mIdx) => (
            <div key={mIdx} className="bg-[#031018] border border-[#00B8D4]/30 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-hud text-xs text-[#7DF9FF]">{m.phase}</h4>
                <span className="font-mono-hud text-xs text-[#8AD8E8]">{m.timeframe}</span>
              </div>
              <ul className="space-y-1.5">
                {m.tasks.map((t, tIdx) => (
                  <li key={tIdx}>
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={t.done}
                        onChange={() => toggleMilestoneTask(mIdx, tIdx)}
                        className="w-4 h-4 accent-[#00B8D4]"
                      />
                      <span className={t.done ? 'line-through text-[#6DB3C4]' : 'text-[#E6FAFF]'}>
                        {t.title}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
