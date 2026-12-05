export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export class DriveAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = 'DriveAuthError';
    this.status = status;
  }
}

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';

async function handleDriveResponse(res: Response): Promise<Response> {
  if (res.status === 401 || res.status === 403) {
    const body = await res.text().catch(() => '');
    throw new DriveAuthError(
      body.includes('insufficient') || body.includes('Scope')
        ? 'Google Drive permissions expired or need re-authorization. Please click Sign in with Google.'
        : 'Google Drive session expired. Please sign in with Google again.',
      res.status,
    );
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    let parsedMessage = text;
    try {
      const json = JSON.parse(text) as { error?: { message?: string } };
      if (json?.error?.message) parsedMessage = json.error.message;
    } catch {
      // Keep raw text
    }
    throw new Error(parsedMessage || `Google Drive request failed (HTTP ${res.status}).`);
  }
  return res;
}

export async function listDriveFiles(
  accessToken: string,
  options: { query?: string; pageSize?: number } = {},
): Promise<DriveFileItem[]> {
  const filters = ['trashed = false'];
  if (options.query && options.query.trim()) {
    const safeQ = options.query.trim().replace(/['\\]/g, '\\$&');
    filters.push(`name contains '${safeQ}'`);
  }

  const params = new URLSearchParams({
    pageSize: String(options.pageSize ?? 25),
    orderBy: 'modifiedTime desc',
    q: filters.join(' and '),
    fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink)',
  });

  const res = await fetch(`${DRIVE_API_BASE}/files?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  await handleDriveResponse(res);
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return Array.isArray(data.files) ? data.files : [];
}

export async function readDriveFileContent(
  accessToken: string,
  file: DriveFileItem,
): Promise<string> {
  const isGoogleDoc = file.mimeType === 'application/vnd.google-apps.document';
  const isGoogleSheet = file.mimeType === 'application/vnd.google-apps.spreadsheet';
  const isGoogleSlides = file.mimeType === 'application/vnd.google-apps.presentation';

  if (isGoogleDoc || isGoogleSlides) {
    const exportUrl = `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}/export?mimeType=text%2Fplain`;
    const res = await fetch(exportUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    await handleDriveResponse(res);
    return await res.text();
  }

  if (isGoogleSheet) {
    const exportUrl = `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}/export?mimeType=text%2Fcsv`;
    const res = await fetch(exportUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    await handleDriveResponse(res);
    return await res.text();
  }

  if (file.mimeType === 'application/vnd.google-apps.folder') {
    return '[Google Drive Folder — select a document or text file to inspect its contents.]';
  }

  const isTextLike =
    file.mimeType.startsWith('text/') ||
    file.mimeType === 'application/json' ||
    file.mimeType === 'application/javascript' ||
    /\.(txt|md|json|csv|html|css|js|ts|tsx|py|yaml|yml|xml)$/i.test(file.name);

  if (!isTextLike) {
    return `[Binary file (${file.mimeType}) — preview not available inline. Use "Open in Drive" link to view.]`;
  }

  const res = await fetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  await handleDriveResponse(res);
  return await res.text();
}

function buildMultipartBody(
  metadata: Record<string, unknown>,
  content: string,
  mimeType: string,
): { boundary: string; body: string } {
  const boundary = `jarvis_drive_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const body =
    `--${boundary}\r\n` +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${mimeType}; charset=UTF-8\r\n\r\n` +
    `${content}\r\n` +
    `--${boundary}--`;
  return { boundary, body };
}

export async function createDriveFile(
  accessToken: string,
  params: { name: string; content: string; mimeType?: string },
): Promise<DriveFileItem> {
  const mimeType = params.mimeType || 'text/plain';
  const { boundary, body } = buildMultipartBody(
    {
      name: params.name.trim() || `jarvis-note-${Date.now()}.txt`,
      mimeType,
    },
    params.content,
    mimeType,
  );

  const res = await fetch(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    },
  );
  await handleDriveResponse(res);
  return (await res.json()) as DriveFileItem;
}

export async function updateDriveFile(
  accessToken: string,
  fileId: string,
  updates: { name?: string; content?: string; mimeType?: string },
): Promise<DriveFileItem> {
  if (typeof updates.content === 'string') {
    const mimeType = updates.mimeType || 'text/plain';
    const metadata: Record<string, unknown> = {};
    if (updates.name && updates.name.trim()) {
      metadata.name = updates.name.trim();
    }
    const { boundary, body } = buildMultipartBody(metadata, updates.content, mimeType);
    const res = await fetch(
      `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(fileId)}?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body,
      },
    );
    await handleDriveResponse(res);
    return (await res.json()) as DriveFileItem;
  }

  const res = await fetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,modifiedTime,webViewLink`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: updates.name?.trim() }),
    },
  );
  await handleDriveResponse(res);
  return (await res.json()) as DriveFileItem;
}

export async function deleteDriveFile(
  accessToken: string,
  fileId: string,
): Promise<void> {
  const res = await fetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  await handleDriveResponse(res);
}

export function formatDriveFileSize(sizeStr?: string): string {
  if (!sizeStr) return 'Cloud Doc';
  const bytes = Number(sizeStr);
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
