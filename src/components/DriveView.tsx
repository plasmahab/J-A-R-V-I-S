import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  CloudUpload,
  ExternalLink,
  FilePlus2,
  FileText,
  FolderOpen,
  HardDrive,
  Loader2,
  MessageSquarePlus,
  Pencil,
  RefreshCw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import {
  DriveAuthError,
  type DriveFileItem,
  createDriveFile,
  deleteDriveFile,
  formatDriveFileSize,
  listDriveFiles,
  readDriveFileContent,
  updateDriveFile,
} from '../services/googleDrive';
import type { NoteItem } from '../types/jarvis';
import { DriveConfirmModal, type DriveConfirmRequest } from './DriveConfirmModal';
import { GoogleSignInButton } from './GoogleSignInButton';

interface DriveViewProps {
  authUser: User | null;
  driveAccessToken: string | null;
  isSigningIn: boolean;
  authError: string | null;
  notes: NoteItem[];
  onAuthorizeDrive: () => void;
  onAskJarvisWithFile: (fileName: string, content: string) => void;
}

export const DriveView: React.FC<DriveViewProps> = ({
  authUser,
  driveAccessToken,
  isSigningIn,
  authError,
  notes,
  onAuthorizeDrive,
  onAskJarvisWithFile,
}) => {
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingList, setLoadingList] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [needsReauth, setNeedsReauth] = useState(false);

  const [selectedFile, setSelectedFile] = useState<DriveFileItem | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);
  const [fileContent, setFileContent] = useState('');
  const [editName, setEditName] = useState('');

  // Create new file form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newFileName, setNewFileName] = useState('jarvis-briefing.txt');
  const [newFileContent, setNewFileContent] = useState('');

  // Mandatory confirmation dialog state for all mutating/destructive operations
  const [confirmRequest, setConfirmRequest] = useState<DriveConfirmRequest | null>(null);
  const [mutationBusy, setMutationBusy] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const needsAuth = !authUser || !driveAccessToken || needsReauth;

  const loadFiles = useCallback(
    async (queryOverride?: string) => {
      if (!driveAccessToken) return;
      setLoadingList(true);
      setDriveError(null);
      setNeedsReauth(false);
      try {
        const list = await listDriveFiles(driveAccessToken, {
          query: queryOverride ?? searchQuery,
          pageSize: 25,
        });
        setFiles(list);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          setNeedsReauth(true);
          setDriveError(err.message);
        } else {
          setDriveError(
            err instanceof Error ? err.message : 'Unable to load Google Drive files.',
          );
        }
      } finally {
        setLoadingList(false);
      }
    },
    [driveAccessToken, searchQuery],
  );

  useEffect(() => {
    if (driveAccessToken) {
      setNeedsReauth(false);
      void loadFiles('');
    } else {
      setFiles([]);
      setSelectedFile(null);
      setFileContent('');
    }
  }, [driveAccessToken, loadFiles]);

  const handleOpenFile = async (file: DriveFileItem) => {
    if (!driveAccessToken) {
      setNeedsReauth(true);
      return;
    }
    setSelectedFile(file);
    setEditName(file.name);
    setLoadingFile(true);
    setDriveError(null);
    setStatusNote(null);
    try {
      const content = await readDriveFileContent(driveAccessToken, file);
      setFileContent(content);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setNeedsReauth(true);
      }
      setDriveError(err instanceof Error ? err.message : 'Failed to read file.');
    } finally {
      setLoadingFile(false);
    }
  };

  const handleExecuteConfirm = async () => {
    if (!confirmRequest) return;
    setMutationBusy(true);
    setDriveError(null);
    setStatusNote(null);
    try {
      await confirmRequest.onConfirm();
      setConfirmRequest(null);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setNeedsReauth(true);
      }
      setDriveError(err instanceof Error ? err.message : 'Google Drive action failed.');
      setConfirmRequest(null);
    } finally {
      setMutationBusy(false);
    }
  };

  const requestCreateFile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!driveAccessToken) {
      setNeedsReauth(true);
      return;
    }
    const trimmedName = newFileName.trim() || `jarvis-note-${Date.now()}.txt`;
    setConfirmRequest({
      title: 'Create File in Google Drive?',
      description: `Create a new file "${trimmedName}" in your Google Drive?`,
      affectedFiles: [trimmedName],
      confirmLabel: 'Create File',
      onConfirm: async () => {
        const created = await createDriveFile(driveAccessToken, {
          name: trimmedName,
          content: newFileContent,
          mimeType: trimmedName.endsWith('.md')
            ? 'text/markdown'
            : trimmedName.endsWith('.json')
            ? 'application/json'
            : 'text/plain',
        });
        setShowCreateForm(false);
        setNewFileContent('');
        setSelectedFile(created);
        setEditName(created.name);
        setFileContent(newFileContent);
        setStatusNote(`Created "${created.name}" in Google Drive.`);
        await loadFiles();
      },
    });
  };

  const requestSyncNotesToDrive = () => {
    if (!driveAccessToken) {
      setNeedsReauth(true);
      return;
    }
    const targetName = `JARVIS-Notes-Backup-${new Date().toISOString().slice(0, 10)}.md`;
    const body = notes
      .map((n) => `## ${n.title}\n\n${n.body}\n`)
      .join('\n---\n\n');
    setConfirmRequest({
      title: 'Export J.A.R.V.I.S Notes to Google Drive?',
      description: `Upload ${notes.length} local note(s) into a new Google Drive markdown file?`,
      affectedFiles: [targetName],
      confirmLabel: 'Upload Notes',
      onConfirm: async () => {
        const created = await createDriveFile(driveAccessToken, {
          name: targetName,
          content: body,
          mimeType: 'text/markdown',
        });
        setStatusNote(`Saved ${notes.length} note(s) to "${created.name}".`);
        await loadFiles();
      },
    });
  };

  const requestSaveChanges = () => {
    if (!driveAccessToken || !selectedFile) return;
    const isGoogleWorkspaceDoc = selectedFile.mimeType.startsWith(
      'application/vnd.google-apps.',
    );
    const trimmedName = editName.trim() || selectedFile.name;

    setConfirmRequest({
      title: isGoogleWorkspaceDoc
        ? 'Rename Google Drive File?'
        : 'Update Google Drive File?',
      description: isGoogleWorkspaceDoc
        ? `Rename "${selectedFile.name}" to "${trimmedName}" in Google Drive?`
        : `Overwrite the contents and metadata of "${selectedFile.name}" in Google Drive?`,
      affectedFiles: [
        trimmedName !== selectedFile.name
          ? `${selectedFile.name} → ${trimmedName}`
          : selectedFile.name,
      ],
      confirmLabel: 'Save Changes',
      onConfirm: async () => {
        const updated = await updateDriveFile(driveAccessToken, selectedFile.id, {
          name: trimmedName,
          ...(isGoogleWorkspaceDoc ? {} : { content: fileContent, mimeType: selectedFile.mimeType }),
        });
        setSelectedFile(updated);
        setEditName(updated.name);
        setStatusNote(`Updated "${updated.name}" in Google Drive.`);
        await loadFiles();
      },
    });
  };

  const requestDeleteFile = (file: DriveFileItem) => {
    if (!driveAccessToken) {
      setNeedsReauth(true);
      return;
    }
    setConfirmRequest({
      title: 'Delete File from Google Drive?',
      description: `Permanently delete "${file.name}" from your Google Drive? This action cannot be undone.`,
      affectedFiles: [file.name],
      confirmLabel: 'Delete File',
      danger: true,
      onConfirm: async () => {
        await deleteDriveFile(driveAccessToken, file.id);
        if (selectedFile?.id === file.id) {
          setSelectedFile(null);
          setFileContent('');
        }
        setStatusNote(`Deleted "${file.name}" from Google Drive.`);
        await loadFiles();
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="hud-frame p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#00B8D4]/25 pb-2">
          <div>
            <h2 className="font-hud text-sm uppercase text-[#7DF9FF] flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-[#7DF9FF]" aria-hidden="true" />
              Google Drive Vault
            </h2>
            <p className="text-xs text-[#8AD8E8] mt-0.5">
              Browse, inspect, edit, or back up files directly from your Google Drive.
            </p>
          </div>
          {!needsAuth && (
            <div className="flex flex-wrap items-center gap-2">
              {notes.length > 0 && (
                <button
                  type="button"
                  onClick={requestSyncNotesToDrive}
                  className="min-h-[40px] px-3 inline-flex items-center gap-1.5 bg-[#031018] hover:bg-[#07202D] border border-[#00B8D4]/50 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
                >
                  <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
                  Save Notes ({notes.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowCreateForm((v) => !v)}
                className="min-h-[40px] px-3 inline-flex items-center gap-1.5 bg-[#00B8D4]/20 hover:bg-[#00B8D4]/35 border border-[#7DF9FF]/70 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
              >
                <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
                New File
              </button>
            </div>
          )}
        </div>

        {needsAuth ? (
          <div className="bg-[#031018] border border-[#00B8D4]/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 max-w-lg">
              <p className="font-hud text-xs uppercase text-[#7DF9FF]">
                Google Drive Authorization Required
              </p>
              <p className="text-xs text-[#B9F2FF]">
                {authUser
                  ? 'Your session is active for cloud sync, but Google Drive requires a fresh interactive Google sign-in token (stored strictly in memory).'
                  : 'Sign in with Google to browse, read, create, and manage your Google Drive files inside J.A.R.V.I.S.'}
              </p>
            </div>
            <GoogleSignInButton
              onClick={onAuthorizeDrive}
              loading={isSigningIn}
              testId="drive-signin-btn"
              label={authUser ? 'Authorize Google Drive' : 'Sign in with Google'}
            />
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadFiles();
            }}
            className="flex flex-wrap gap-2"
          >
            <div className="relative flex-1 min-w-[200px]">
              <Search
                className="w-4 h-4 text-[#6DB3C4] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Google Drive files by name..."
                aria-label="Search Google Drive files"
                className="w-full min-h-[44px] bg-[#031018] border border-[#00B8D4]/45 pl-9 pr-3 text-sm text-[#E6FAFF] placeholder:text-[#5B8E9C] focus:outline-none focus:border-[#7DF9FF]"
              />
            </div>
            <button
              type="submit"
              disabled={loadingList}
              className="min-h-[44px] px-4 inline-flex items-center gap-1.5 bg-[#00B8D4]/25 border border-[#7DF9FF]/70 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
            >
              {loadingList ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Search className="w-4 h-4" aria-hidden="true" />
              )}
              Search
            </button>
            <button
              type="button"
              onClick={() => void loadFiles()}
              disabled={loadingList}
              aria-label="Refresh Drive files"
              className="min-h-[44px] px-3 inline-flex items-center gap-1.5 bg-[#031018] border border-[#00B8D4]/45 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
            >
              <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
            </button>
          </form>
        )}

        {(authError || driveError) && (
          <div
            role="alert"
            className="flex items-start gap-2 bg-rose-950/50 border border-rose-400/50 px-3 py-2.5 text-xs text-rose-100"
          >
            <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{driveError || authError}</span>
          </div>
        )}

        {statusNote && (
          <div className="bg-emerald-950/40 border border-emerald-400/45 px-3 py-2 text-xs text-emerald-200">
            {statusNote}
          </div>
        )}
      </div>

      {/* New File Form */}
      {!needsAuth && showCreateForm && (
        <form onSubmit={requestCreateFile} className="hud-frame p-4 space-y-3">
          <h3 className="font-hud text-xs uppercase text-[#7DF9FF]">
            Create New Google Drive File
          </h3>
          <input
            type="text"
            value={newFileName}
            onChange={(e) => setNewFileName(e.target.value)}
            placeholder="Filename (e.g. mission-plan.txt or notes.md)"
            aria-label="New Google Drive file name"
            className="w-full min-h-[42px] bg-[#031018] border border-[#00B8D4]/45 px-3 text-sm text-[#E6FAFF]"
          />
          <textarea
            rows={4}
            value={newFileContent}
            onChange={(e) => setNewFileContent(e.target.value)}
            placeholder="File content..."
            aria-label="New Google Drive file content"
            className="w-full bg-[#031018] border border-[#00B8D4]/45 p-3 text-sm text-[#E6FAFF]"
          />
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="min-h-[40px] px-3.5 bg-[#031018] border border-[#00B8D4]/40 text-[#8AD8E8] text-xs font-hud uppercase hud-chamfer-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-4 inline-flex items-center gap-1.5 bg-[#00B8D4]/25 border border-[#7DF9FF] text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
            >
              <CloudUpload className="w-4 h-4" aria-hidden="true" />
              Create in Drive
            </button>
          </div>
        </form>
      )}

      {/* File List & Inspector */}
      {!needsAuth && (
        <div className="grid gap-4 lg:grid-cols-[1fr_1.15fr] items-start">
          <div className="hud-frame p-3.5 space-y-2.5">
            <div className="flex items-center justify-between border-b border-[#00B8D4]/25 pb-2">
              <span className="font-hud text-xs uppercase text-[#7DF9FF]">
                Recent Drive Files ({files.length})
              </span>
            </div>

            {loadingList ? (
              <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#8AD8E8]">
                <Loader2 className="w-4 h-4 animate-spin text-[#7DF9FF]" />
                Scanning Google Drive...
              </div>
            ) : files.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#84C9D9]">
                No matching files found in your Google Drive.
              </p>
            ) : (
              <ul className="space-y-1.5 max-h-[360px] overflow-y-auto pr-1">
                {files.map((file) => {
                  const isSelected = selectedFile?.id === file.id;
                  const isFolder = file.mimeType === 'application/vnd.google-apps.folder';
                  return (
                    <li
                      key={file.id}
                      className={`flex items-center justify-between gap-2 p-2.5 border transition-colors ${
                        isSelected
                          ? 'bg-[#00B8D4]/20 border-[#7DF9FF]'
                          : 'bg-[#031018] border-[#00B8D4]/25 hover:border-[#00B8D4]/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void handleOpenFile(file)}
                        className="flex-1 min-w-0 text-left flex items-start gap-2.5"
                      >
                        {isFolder ? (
                          <FolderOpen className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                        ) : (
                          <FileText className="w-4 h-4 text-[#7DF9FF] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#E6FAFF] truncate">
                            {file.name}
                          </p>
                          <p className="text-[11px] font-mono-hud text-[#6DB3C4] truncate">
                            {formatDriveFileSize(file.size)}
                            {file.modifiedTime
                              ? ` · ${new Date(file.modifiedTime).toLocaleDateString()}`
                              : ''}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => requestDeleteFile(file)}
                        aria-label={`Delete ${file.name}`}
                        title="Delete from Google Drive"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center border border-rose-400/35 text-rose-300 hover:bg-rose-950/50 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Selected File Preview / Editor */}
          <div className="hud-frame p-3.5 space-y-3">
            {selectedFile ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#00B8D4]/25 pb-2">
                  <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                    <Pencil className="w-3.5 h-3.5 text-[#7DF9FF] shrink-0" aria-hidden="true" />
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      aria-label="Edit Google Drive file name"
                      className="flex-1 min-h-[36px] bg-[#031018] border border-[#00B8D4]/40 px-2.5 text-xs font-hud text-[#7DF9FF]"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {selectedFile.webViewLink && (
                      <a
                        href={selectedFile.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[36px] px-2.5 inline-flex items-center gap-1 bg-[#031018] border border-[#00B8D4]/45 text-[#7DF9FF] text-[11px] font-hud uppercase hud-chamfer-sm"
                      >
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        Open
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={requestSaveChanges}
                      className="min-h-[36px] px-3 inline-flex items-center gap-1 bg-[#00B8D4]/25 border border-[#7DF9FF]/70 text-[#7DF9FF] text-[11px] font-hud uppercase hud-chamfer-sm"
                    >
                      <Save className="w-3.5 h-3.5" aria-hidden="true" />
                      Save
                    </button>
                  </div>
                </div>

                {loadingFile ? (
                  <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#8AD8E8]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#7DF9FF]" />
                    Reading file from Google Drive...
                  </div>
                ) : (
                  <>
                    <textarea
                      rows={9}
                      value={fileContent}
                      onChange={(e) => setFileContent(e.target.value)}
                      readOnly={selectedFile.mimeType.startsWith('application/vnd.google-apps.')}
                      aria-label="Google Drive file content"
                      className="w-full bg-[#020B11] border border-[#00B8D4]/30 p-3 text-xs font-mono-hud text-[#E6FAFF]"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-[#6DB3C4]">
                        {selectedFile.mimeType.startsWith('application/vnd.google-apps.')
                          ? 'Google Docs/Sheets preview (read-only export). Rename supported.'
                          : 'Edits require confirmation before overwriting in Drive.'}
                      </span>
                      <button
                        type="button"
                        disabled={!fileContent.trim()}
                        onClick={() => onAskJarvisWithFile(selectedFile.name, fileContent)}
                        className="min-h-[40px] px-3.5 inline-flex items-center gap-1.5 bg-[#00B8D4]/20 hover:bg-[#00B8D4]/35 border border-[#7DF9FF]/70 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm disabled:opacity-45"
                      >
                        <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
                        Summarize in Talk
                      </button>
                    </div>
                  </>
                )}
              </>
            ) : (
              <div className="py-10 text-center space-y-1.5">
                <FileText className="w-8 h-8 text-[#00B8D4] mx-auto" aria-hidden="true" />
                <p className="font-hud text-xs uppercase text-[#7DF9FF]">
                  Select a Drive File
                </p>
                <p className="text-xs text-[#84C9D9]">
                  Preview documents, edit text files, or summarize contents with J.A.R.V.I.S.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      <DriveConfirmModal
        request={confirmRequest}
        busy={mutationBusy}
        onCancel={() => setConfirmRequest(null)}
        onConfirm={() => void handleExecuteConfirm()}
      />
    </div>
  );
};
