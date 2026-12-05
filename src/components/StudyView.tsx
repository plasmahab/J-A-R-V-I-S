import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Code2,
  ExternalLink,
  FileUp,
  HelpCircle,
  Loader2,
  RotateCw,
  Sigma,
  Sparkles,
} from 'lucide-react';
import React, { useState } from 'react';
import {
  StudyApiError,
  analyzeStudyDocument,
  generateStudyMaterial,
  solveStemProblem,
} from '../services/api';
import type { LanguageCode, MathSolutionResult, StudyResult } from '../types/jarvis';
import { KatexBlock, MarkdownMathRenderer } from './MarkdownMathRenderer';

interface StudyViewProps {
  language: LanguageCode;
  deepThink: boolean;
}

export const StudyView: React.FC<StudyViewProps> = ({ language, deepThink }) => {
  const [section, setSection] = useState<'study' | 'solver'>('study');
  const [topic, setTopic] = useState('Newton Laws of Motion');
  const [level, setLevel] = useState<'simple' | 'normal' | 'advanced'>('normal');
  const [mode, setMode] = useState<'explain' | 'notes' | 'flashcards' | 'quiz' | 'schedule'>('explain');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorRawResponse, setErrorRawResponse] = useState<string | null>(null);
  const [errorFinishReason, setErrorFinishReason] = useState<string | null>(null);
  const [showRawError, setShowRawError] = useState(false);
  const [showRawFallback, setShowRawFallback] = useState(false);
  const [studyResult, setStudyResult] = useState<StudyResult | null>(null);
  const [flippedCards, setFlippedCards] = useState<Record<number, boolean>>({});
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  // Solver state
  const [problem, setProblem] = useState(
    'Solve for x: 2x^2 - 5x - 3 = 0, and verify both roots.',
  );
  const [problemImage, setProblemImage] = useState<{ base64: string; mime: string } | null>(null);
  const [mathResult, setMathResult] = useState<MathSolutionResult | null>(null);

  const captureErrorDiagnostics = (err: unknown, fallbackMessage: string) => {
    const message = err instanceof Error ? err.message : fallbackMessage;
    const raw =
      err instanceof StudyApiError && err.rawResponse
        ? err.rawResponse
        : message;
    const finishReason =
      err instanceof StudyApiError && err.finishReason
        ? err.finishReason
        : 'REQUEST_FAILED';

    console.error('[J.A.R.V.I.S Study Error]', {
      message,
      finishReason,
      rawResponse: raw,
    });
    setError(message);
    setErrorRawResponse(raw);
    setErrorFinishReason(finishReason);
    setShowRawError(false);
  };

  const runStudy = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!topic.trim()) return;
    setLoading(true);
    setError(null);
    setErrorRawResponse(null);
    setErrorFinishReason(null);
    setShowRawError(false);
    setShowRawFallback(false);
    setFlippedCards({});
    setQuizAnswers({});
    setQuizSubmitted(false);
    try {
      const res = await generateStudyMaterial({ topic: topic.trim(), mode, level, language });
      setStudyResult(res);
    } catch (err) {
      captureErrorDiagnostics(err, 'Failed to generate study material.');
    } finally {
      setLoading(false);
    }
  };

  const handleStudyFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError(null);
    setErrorRawResponse(null);
    setErrorFinishReason(null);
    setShowRawError(false);
    setShowRawFallback(false);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read file'));
        reader.readAsDataURL(file);
      });
      const res = await analyzeStudyDocument({
        fileBase64: dataUrl,
        mimeType: file.type || 'application/pdf',
        fileName: file.name,
        language,
      });
      setStudyResult(res);
    } catch (err) {
      captureErrorDiagnostics(err, 'File analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSolverImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Could not read image'));
      reader.readAsDataURL(file);
    });
    setProblemImage({ base64: dataUrl, mime: file.type || 'image/jpeg' });
  };

  const runSolver = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!problem.trim() && !problemImage) return;
    setLoading(true);
    setError(null);
    setErrorRawResponse(null);
    setErrorFinishReason(null);
    setShowRawError(false);
    try {
      const res = await solveStemProblem({
        problem: problem.trim(),
        imageBase64: problemImage?.base64,
        mimeType: problemImage?.mime,
        deepThink,
      });
      setMathResult(res);
    } catch (err) {
      captureErrorDiagnostics(err, 'STEM solver failed.');
    } finally {
      setLoading(false);
    }
  };

  const quizScore =
    studyResult?.quiz?.reduce(
      (acc, q, idx) => acc + (quizAnswers[idx] === q.correctIndex ? 1 : 0),
      0,
    ) ?? 0;

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSection('study')}
          className={`min-h-[44px] px-4 inline-flex items-center gap-2 font-hud text-xs uppercase tracking-wider hud-chamfer-sm border ${
            section === 'study'
              ? 'bg-[#00B8D4]/25 border-[#7DF9FF] text-[#7DF9FF]'
              : 'bg-[#031018] border-[#00B8D4]/30 text-[#7CB7C5]'
          }`}
        >
          <BookOpen className="w-4 h-4" aria-hidden="true" />
          Study Helper
        </button>
        <button
          type="button"
          onClick={() => setSection('solver')}
          className={`min-h-[44px] px-4 inline-flex items-center gap-2 font-hud text-xs uppercase tracking-wider hud-chamfer-sm border ${
            section === 'solver'
              ? 'bg-[#00B8D4]/25 border-[#7DF9FF] text-[#7DF9FF]'
              : 'bg-[#031018] border-[#00B8D4]/30 text-[#7CB7C5]'
          }`}
        >
          <Sigma className="w-4 h-4" aria-hidden="true" />
          Maths &amp; Science Solver
        </button>
      </div>

      {error && (
        <div role="alert" className="bg-rose-950/50 border border-rose-400/50 p-3.5 text-sm text-rose-100 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <span className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="break-words">{error}</span>
            </span>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowRawError((prev) => !prev)}
                className="min-h-[44px] px-3 inline-flex items-center gap-1.5 border border-rose-300/40 bg-rose-950/70 hover:bg-rose-900/60 text-xs font-hud uppercase whitespace-nowrap"
              >
                <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                {showRawError ? 'Hide raw response' : 'Show raw response'}
              </button>
              <button
                type="button"
                onClick={() => (section === 'study' ? void runStudy() : void runSolver())}
                className="min-h-[44px] px-3.5 border border-rose-300/60 hover:bg-rose-900/50 text-xs font-hud uppercase whitespace-nowrap"
              >
                Retry
              </button>
            </div>
          </div>

          {showRawError && (
            <div className="border-t border-rose-400/30 pt-2.5 space-y-1">
              <div className="text-[11px] font-mono-hud text-rose-200/80">
                finishReason: {errorFinishReason || 'UNKNOWN'}
              </div>
              <pre className="max-h-56 overflow-auto bg-black/70 border border-rose-400/25 p-2.5 text-xs font-mono-hud text-rose-100 whitespace-pre-wrap break-words">
                {errorRawResponse || '(empty response)'}
              </pre>
            </div>
          )}
        </div>
      )}

      {section === 'study' ? (
        <div className="space-y-4">
          <form onSubmit={runStudy} className="hud-frame p-4 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <label htmlFor="study-topic-input" className="sr-only">
                Study topic
              </label>
              <input
                id="study-topic-input"
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Enter any topic (e.g. Photosynthesis, Quantum Tunneling, French Revolution)..."
                className="flex-1 min-h-[46px] bg-[#031018] border border-[#00B8D4]/45 px-3.5 text-[15px] text-[#E6FAFF]"
              />
              <button
                type="submit"
                disabled={loading}
                className="min-h-[46px] px-5 inline-flex items-center justify-center gap-2 bg-[#00B8D4]/25 hover:bg-[#00B8D4]/40 border border-[#7DF9FF]/70 text-[#7DF9FF] font-hud text-xs uppercase hud-chamfer-sm"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                Generate
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* 3 Levels */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-hud text-[#6DB3C4] uppercase mr-1">Level:</span>
                {(['simple', 'normal', 'advanced'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLevel(lvl)}
                    className={`min-h-[38px] px-3 text-xs font-hud uppercase hud-chamfer-sm border ${
                      level === lvl
                        ? 'bg-[#7DF9FF]/20 border-[#7DF9FF] text-[#7DF9FF]'
                        : 'bg-[#031018] border-[#00B8D4]/30 text-[#7CB7C5]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>

              {/* Upload PDF or Image */}
              <label className="min-h-[40px] px-3.5 inline-flex items-center gap-2 bg-[#031018] hover:bg-[#07202D] border border-[#00B8D4]/45 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm cursor-pointer">
                <FileUp className="w-4 h-4" aria-hidden="true" />
                Upload PDF / Notes Image
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  onChange={handleStudyFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            {/* Study Mode Buttons */}
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'explain', label: 'Explain' },
                  { id: 'notes', label: 'Notes' },
                  { id: 'flashcards', label: 'Flashcards' },
                  { id: 'quiz', label: 'MCQ Quiz' },
                  { id: 'schedule', label: 'Day-by-Day Plan' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`min-h-[40px] px-3.5 text-xs font-hud uppercase hud-chamfer-sm border ${
                    mode === m.id
                      ? 'bg-[#00B8D4]/30 border-[#7DF9FF] text-[#7DF9FF]'
                      : 'bg-[#031018] border-[#00B8D4]/25 text-[#7CB7C5]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </form>

          {/* Study Output */}
          {studyResult && (
            <div className="hud-frame p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#00B8D4]/25 pb-2">
                <h3 className="font-hud text-sm text-[#7DF9FF] uppercase">
                  {studyResult.topic} · {studyResult.mode} ({studyResult.level})
                </h3>
                {studyResult.fallbackPlainText && studyResult.rawResponse && (
                  <button
                    type="button"
                    onClick={() => setShowRawFallback((prev) => !prev)}
                    className="min-h-[36px] px-2.5 inline-flex items-center gap-1.5 border border-[#00B8D4]/40 bg-[#031018] text-[11px] font-hud uppercase text-[#8BE8F7]"
                  >
                    <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {showRawFallback ? 'Hide raw response' : 'Show raw response'}
                  </button>
                )}
              </div>

              {studyResult.fallbackPlainText && (
                <div className="bg-[#041824] border border-[#00B8D4]/40 p-3 text-xs text-[#9FE8F5] space-y-2">
                  <p>
                    Structured cards could not be parsed cleanly, so J.A.R.V.I.S displayed the full answer as readable text.
                  </p>
                  {showRawFallback && (
                    <div className="space-y-1 pt-1 border-t border-[#00B8D4]/25">
                      <div className="font-mono-hud text-[11px] text-[#7CB7C5]">
                        finishReason: {studyResult.finishReason || 'UNKNOWN'}
                      </div>
                      <pre className="max-h-56 overflow-auto bg-black/70 border border-[#00B8D4]/25 p-2 text-xs font-mono-hud text-[#D8F6FF] whitespace-pre-wrap break-words">
                        {studyResult.rawResponse}
                      </pre>
                    </div>
                  )}
                </div>
              )}

              {studyResult.markdown && <MarkdownMathRenderer content={studyResult.markdown} />}

              {studyResult.sources && studyResult.sources.length > 0 && (
                <div className="pt-3 border-t border-[#00B8D4]/20 space-y-1.5">
                  <p className="text-[11px] font-hud uppercase tracking-wider text-[#6DB3C4]">
                    Verified Sources
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {studyResult.sources.map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-[#7DF9FF] underline underline-offset-2 hover:text-white"
                      >
                        {src.title}
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {studyResult.followUpQuestions && studyResult.followUpQuestions.length > 0 && (
                <div className="pt-3 border-t border-[#00B8D4]/25 space-y-2">
                  <h4 className="font-hud text-xs uppercase text-[#7DF9FF] flex items-center gap-1.5">
                    <HelpCircle className="w-4 h-4" aria-hidden="true" />
                    Check Your Understanding
                  </h4>
                  <ul className="space-y-2">
                    {studyResult.followUpQuestions.map((q, idx) => (
                      <li key={idx} className="bg-[#031018] border border-[#00B8D4]/25 p-3 text-sm">
                        {idx + 1}. {q}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {studyResult.flashcards && studyResult.flashcards.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {studyResult.flashcards.map((card, idx) => {
                    const flipped = Boolean(flippedCards[idx]);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setFlippedCards((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                        className="text-left min-h-[120px] p-4 bg-[#031018] hover:bg-[#051B27] border border-[#00B8D4]/45 hud-chamfer-sm flex flex-col justify-between transition-colors"
                      >
                        <div className="flex items-center justify-between text-[10px] font-hud uppercase text-[#6DB3C4]">
                          <span>Card {idx + 1} · {flipped ? 'Answer' : 'Prompt'}</span>
                          <RotateCw className="w-3.5 h-3.5 text-[#7DF9FF]" aria-hidden="true" />
                        </div>
                        <p className="text-[15px] text-[#E6FAFF] mt-2">
                          {flipped ? card.back : card.front}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              {studyResult.quiz && studyResult.quiz.length > 0 && (
                <div className="space-y-4">
                  {studyResult.quiz.map((q, qIdx) => (
                    <div key={qIdx} className="bg-[#031018] border border-[#00B8D4]/30 p-3.5 space-y-2.5">
                      <p className="font-semibold text-[#E6FAFF]">
                        {qIdx + 1}. {q.question}
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {q.options.map((opt, oIdx) => {
                          const selected = quizAnswers[qIdx] === oIdx;
                          const isCorrect = q.correctIndex === oIdx;
                          let cls = 'bg-[#04141D] border-[#00B8D4]/30 text-[#D8F6FF]';
                          if (quizSubmitted) {
                            if (isCorrect) cls = 'bg-emerald-950/60 border-emerald-400 text-emerald-100';
                            else if (selected) cls = 'bg-rose-950/60 border-rose-400 text-rose-100';
                          } else if (selected) {
                            cls = 'bg-[#00B8D4]/25 border-[#7DF9FF] text-[#7DF9FF]';
                          }
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              onClick={() =>
                                !quizSubmitted &&
                                setQuizAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))
                              }
                              className={`min-h-[44px] px-3 py-2 text-left text-sm border hud-chamfer-sm ${cls}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {quizSubmitted && (
                        <p className="text-xs text-[#8BE8F7] pt-1">{q.explanation}</p>
                      )}
                    </div>
                  ))}
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setQuizSubmitted(true)}
                      className="min-h-[44px] px-5 bg-[#00B8D4]/25 border border-[#7DF9FF] text-[#7DF9FF] font-hud text-xs uppercase hud-chamfer-sm"
                    >
                      Submit Quiz
                    </button>
                    {quizSubmitted && (
                      <span className="font-mono-hud text-sm text-[#7DF9FF]">
                        Score: {quizScore} / {studyResult.quiz.length}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {studyResult.schedule && studyResult.schedule.length > 0 && (
                <div className="space-y-2.5">
                  {studyResult.schedule.map((day, idx) => (
                    <div key={idx} className="bg-[#031018] border border-[#00B8D4]/30 p-3">
                      <div className="flex items-center justify-between">
                        <span className="font-hud text-xs text-[#7DF9FF]">{day.day}</span>
                        <span className="text-xs text-[#8AD8E8]">{day.focus}</span>
                      </div>
                      <ul className="mt-1.5 space-y-1 text-sm text-[#D8F6FF]">
                        {day.tasks.map((t, tIdx) => (
                          <li key={tIdx}>▸ {t}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <form onSubmit={runSolver} className="hud-frame p-4 space-y-3">
            <label htmlFor="stem-problem-input" className="block font-hud text-xs uppercase text-[#7DF9FF]">
              Algebra · Calculus · Geometry · Physics · Chemistry · Biology
            </label>
            <textarea
              id="stem-problem-input"
              rows={3}
              value={problem}
              onChange={(e) => setProblem(e.target.value)}
              placeholder="Enter any equation, integral, physics numerical, or chemical reaction..."
              className="w-full bg-[#031018] border border-[#00B8D4]/45 p-3 text-[15px] text-[#E6FAFF]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="min-h-[42px] px-3.5 inline-flex items-center gap-2 bg-[#031018] border border-[#00B8D4]/45 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm cursor-pointer">
                <FileUp className="w-4 h-4" aria-hidden="true" />
                {problemImage ? 'Problem Photo Attached' : 'Upload Problem Photo'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleSolverImageUpload}
                  className="hidden"
                />
              </label>
              <button
                type="submit"
                disabled={loading}
                className="min-h-[44px] px-5 inline-flex items-center gap-2 bg-[#00B8D4]/25 hover:bg-[#00B8D4]/40 border border-[#7DF9FF]/70 text-[#7DF9FF] font-hud text-xs uppercase hud-chamfer-sm"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sigma className="w-4 h-4" />}
                Solve &amp; Double-Check
              </button>
            </div>
          </form>

          {mathResult && (
            <div className="hud-frame p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#00B8D4]/25 pb-2">
                <span className="font-hud text-xs uppercase text-[#7DF9FF]">
                  Subject: {mathResult.subject}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-mono-hud text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  2-Pass Verified: {mathResult.verificationNote}
                </span>
              </div>

              <MarkdownMathRenderer content={mathResult.stepsMarkdown} />

              <div className="bg-[#052330] border border-[#7DF9FF] p-4 hud-chamfer-sm">
                <p className="font-hud text-[11px] uppercase tracking-widest text-[#7DF9FF] mb-1">
                  Final Answer
                </p>
                {mathResult.finalAnswerLatex ? (
                  <KatexBlock latex={mathResult.finalAnswerLatex} />
                ) : (
                  <p className="font-mono-hud text-lg text-[#7DF9FF]">
                    {mathResult.finalAnswerPlain}
                  </p>
                )}
                {mathResult.finalAnswerPlain && (
                  <p className="text-xs font-mono-hud text-[#B9F2FF] mt-1">
                    {mathResult.finalAnswerPlain}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
