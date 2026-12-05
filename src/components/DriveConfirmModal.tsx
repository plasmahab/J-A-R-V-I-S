import { AlertTriangle, Check, Loader2, X } from 'lucide-react';
import React from 'react';

export interface DriveConfirmRequest {
  title: string;
  description: string;
  affectedFiles: string[];
  affectedLabel?: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void>;
}

interface DriveConfirmModalProps {
  request: DriveConfirmRequest | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const DriveConfirmModal: React.FC<DriveConfirmModalProps> = ({
  request,
  busy,
  onCancel,
  onConfirm,
}) => {
  if (!request) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="drive-confirm-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        className={`w-full max-w-md hud-frame p-5 space-y-4 border ${
          request.danger
            ? 'border-rose-400/70 bg-[#12060A]'
            : 'border-[#7DF9FF]/70 bg-[#04141E]'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                request.danger ? 'text-rose-300' : 'text-[#7DF9FF]'
              }`}
              aria-hidden="true"
            />
            <div>
              <h3
                id="drive-confirm-title"
                className={`font-hud text-sm uppercase tracking-wider ${
                  request.danger ? 'text-rose-200' : 'text-[#7DF9FF]'
                }`}
              >
                {request.title}
              </h3>
              <p className="text-sm text-[#D8F6FF] mt-1">{request.description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close confirmation dialog"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#8AD8E8] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {request.affectedFiles.length > 0 && (
          <div className="bg-black/60 border border-[#00B8D4]/30 p-3 space-y-1">
            <p className="font-hud text-[10px] uppercase tracking-wider text-[#8AD8E8]">
              {request.affectedLabel ?? 'Affected Google Drive Item'}
              {request.affectedFiles.length > 1 ? 's' : ''}
            </p>
            <ul className="space-y-1 text-xs font-mono-hud text-[#E6FAFF]">
              {request.affectedFiles.map((name, idx) => (
                <li key={idx} className="truncate">
                  • {name}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="min-h-[44px] px-4 bg-[#031018] hover:bg-[#082230] border border-[#00B8D4]/45 text-[#B9F2FF] text-xs font-hud uppercase hud-chamfer-sm"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            data-testid="drive-confirm-proceed"
            className={`min-h-[44px] px-4 inline-flex items-center gap-1.5 text-xs font-hud uppercase hud-chamfer-sm border ${
              request.danger
                ? 'bg-rose-600/30 hover:bg-rose-600/45 border-rose-400 text-rose-100'
                : 'bg-[#00B8D4]/25 hover:bg-[#00B8D4]/40 border-[#7DF9FF] text-[#7DF9FF]'
            }`}
          >
            {busy ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="w-4 h-4" aria-hidden="true" />
            )}
            {request.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
