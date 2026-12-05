import { AlertTriangle, RotateCcw } from 'lucide-react';
import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  details: string | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      details: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = error.message || 'Unexpected interface error.';
    let details: string | null = null;
    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
        path?: string;
      };
      if (parsed && typeof parsed.error === 'string') {
        message = `Cloud sync encountered a permission or data issue (${parsed.operationType || 'operation'}).`;
        details = error.message;
      }
    } catch {
      // Plain error message
    }
    return {
      hasError: true,
      message,
      details,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[J.A.R.V.I.S ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-black text-[#E6FAFF] flex items-center justify-center p-4">
          <div className="max-w-lg w-full hud-frame p-6 space-y-4 border border-rose-400/60 bg-[#050C12]">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h1 className="font-hud text-base uppercase tracking-wider text-rose-200">
                  J.A.R.V.I.S Diagnostic Recovery
                </h1>
                <p className="text-sm text-[#CBEFF7]">{this.state.message}</p>
              </div>
            </div>

            {this.state.details && (
              <pre className="max-h-48 overflow-auto bg-black/75 border border-rose-400/30 p-3 text-xs font-mono-hud text-rose-100 whitespace-pre-wrap break-words">
                {this.state.details}
              </pre>
            )}

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-4 inline-flex items-center gap-2 bg-[#00B8D4]/25 border border-[#7DF9FF]/70 text-[#7DF9FF] font-hud text-xs uppercase hud-chamfer-sm"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Interface
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
