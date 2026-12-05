export interface TaskListItem {
  id: string;
  title: string;
  updated?: string;
  selfLink?: string;
}

export interface GoogleTaskItem {
  id: string;
  title: string;
  status: 'needsAction' | 'completed';
  notes?: string;
  due?: string;
  completed?: string;
  updated?: string;
  parent?: string;
  position?: string;
  webViewLink?: string;
}

export class TasksAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = 'TasksAuthError';
    this.status = status;
  }
}

const TASKS_API_BASE = 'https://tasks.googleapis.com/tasks/v1';

async function handleTasksResponse(res: Response): Promise<Response> {
  if (res.status === 401 || res.status === 403) {
    const body = await res.text().catch(() => '');
    throw new TasksAuthError(
      body.includes('insufficient') || body.includes('Scope') || body.includes('PERMISSION_DENIED')
        ? 'Google Tasks permissions expired or need re-authorization. Please click Sign in with Google.'
        : 'Google Tasks session expired. Please sign in with Google again.',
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
    throw new Error(parsedMessage || `Google Tasks request failed (HTTP ${res.status}).`);
  }
  return res;
}

export function toRfc3339DueDate(dateInput?: string | null): string | undefined {
  if (!dateInput) return undefined;
  const trimmed = dateInput.trim();
  if (!trimmed) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed}T00:00:00.000Z`;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString();
}

export function toDateInputValue(rfc3339?: string): string {
  if (!rfc3339) return '';
  const match = rfc3339.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
}

export function formatTaskDueLabel(rfc3339?: string): string | null {
  if (!rfc3339) return null;
  const datePart = toDateInputValue(rfc3339);
  if (!datePart) return null;
  const [year, month, day] = datePart.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(dt.getTime())) return datePart;
  return dt.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export async function listTaskLists(accessToken: string): Promise<TaskListItem[]> {
  const params = new URLSearchParams({ maxResults: '100' });
  const res = await fetch(`${TASKS_API_BASE}/users/@me/lists?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await handleTasksResponse(res);
  const data = (await res.json()) as { items?: TaskListItem[] };
  return Array.isArray(data.items) ? data.items : [];
}

export async function createTaskList(
  accessToken: string,
  title: string,
): Promise<TaskListItem> {
  const trimmed = title.trim();
  if (!trimmed) {
    throw new Error('Task list title cannot be empty.');
  }
  const res = await fetch(`${TASKS_API_BASE}/users/@me/lists`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title: trimmed }),
  });
  await handleTasksResponse(res);
  return (await res.json()) as TaskListItem;
}

export async function listTasks(
  accessToken: string,
  taskListId: string,
  options: { showCompleted?: boolean } = {},
): Promise<GoogleTaskItem[]> {
  const showCompleted = options.showCompleted ?? true;
  const params = new URLSearchParams({
    maxResults: '100',
    showCompleted: String(showCompleted),
    showHidden: String(showCompleted),
  });
  const res = await fetch(
    `${TASKS_API_BASE}/lists/${encodeURIComponent(taskListId)}/tasks?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  await handleTasksResponse(res);
  const data = (await res.json()) as { items?: GoogleTaskItem[] };
  return Array.isArray(data.items) ? data.items : [];
}

export async function createTask(
  accessToken: string,
  taskListId: string,
  input: { title: string; notes?: string; dueDate?: string },
): Promise<GoogleTaskItem> {
  const title = input.title.trim();
  if (!title) {
    throw new Error('Task title cannot be empty.');
  }
  const payload: Record<string, unknown> = { title };
  if (input.notes && input.notes.trim()) {
    payload.notes = input.notes.trim();
  }
  const dueIso = toRfc3339DueDate(input.dueDate);
  if (dueIso) {
    payload.due = dueIso;
  }

  const res = await fetch(
    `${TASKS_API_BASE}/lists/${encodeURIComponent(taskListId)}/tasks`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    },
  );
  await handleTasksResponse(res);
  return (await res.json()) as GoogleTaskItem;
}

export async function updateTask(
  accessToken: string,
  taskListId: string,
  taskId: string,
  updates: {
    title?: string;
    notes?: string;
    status?: 'needsAction' | 'completed';
    dueDate?: string | null;
  },
): Promise<GoogleTaskItem> {
  const payload: Record<string, unknown> = {};
  if (typeof updates.title === 'string') {
    const trimmed = updates.title.trim();
    if (!trimmed) throw new Error('Task title cannot be empty.');
    payload.title = trimmed;
  }
  if (typeof updates.notes === 'string') {
    payload.notes = updates.notes.trim();
  }
  if (updates.status === 'completed') {
    payload.status = 'completed';
  } else if (updates.status === 'needsAction') {
    payload.status = 'needsAction';
    payload.completed = null;
  }
  if (updates.dueDate !== undefined) {
    if (updates.dueDate === null || updates.dueDate.trim() === '') {
      payload.due = null;
    } else {
      const dueIso = toRfc3339DueDate(updates.dueDate);
      if (dueIso) payload.due = dueIso;
    }
  }

  const res = await fetch(
    `${TASKS_API_BASE}/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    },
  );
  await handleTasksResponse(res);
  return (await res.json()) as GoogleTaskItem;
}

export async function deleteTask(
  accessToken: string,
  taskListId: string,
  taskId: string,
): Promise<void> {
  const res = await fetch(
    `${TASKS_API_BASE}/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  await handleTasksResponse(res);
}
