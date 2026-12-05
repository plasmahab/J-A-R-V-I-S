import { resolveTarget } from '../utils/appTargets';
import { searchGoogleContacts } from './googleContacts';
import { createTask, listTaskLists, listTasks } from './googleTasks';

export const jarvisFunctionDeclarations = [
  {
    name: 'createNote',
    description: 'Create and save a new note in J.A.R.V.I.S local memory and Firestore.',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING', description: 'Title of the note.' },
        body: { type: 'STRING', description: 'Content / body of the note.' },
      },
      required: ['body'],
    },
  },
  {
    name: 'searchNotes',
    description: 'Search existing saved notes by keyword.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: { type: 'STRING', description: 'Keyword to search in notes.' },
      },
      required: ['query'],
    },
  },
  {
    name: 'createTask',
    description: 'Create a new task in Google Tasks or mission list.',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING', description: 'Task title.' },
        notes: { type: 'STRING', description: 'Optional task details or notes.' },
        dueDate: { type: 'STRING', description: 'Optional due date in YYYY-MM-DD format.' },
      },
      required: ['title'],
    },
  },
  {
    name: 'getTasks',
    description: 'Retrieve pending or completed tasks from Google Tasks.',
    parameters: {
      type: 'OBJECT',
      properties: {
        showCompleted: { type: 'BOOLEAN', description: 'Whether to include completed tasks.' },
      },
    },
  },
  {
    name: 'searchContacts',
    description: 'Search user Google Contacts by name, email, or phone number using the Google People API.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: { type: 'STRING', description: 'Name, email, or phone keyword to search contacts.' },
      },
    },
  },
  {
    name: 'openSupportedApp',
    description: 'Open a supported popular application or website (e.g. YouTube, Spotify, Google Maps, Gmail, Calendar, GitHub, Calculator).',
    parameters: {
      type: 'OBJECT',
      properties: {
        appName: { type: 'STRING', description: 'Name of the application or website to open.' },
        query: { type: 'STRING', description: 'Optional search query or parameter for the app.' },
      },
      required: ['appName'],
    },
  },
];

export interface ToolExecutionContext {
  accessToken?: string | null;
  notes?: Array<{ id: string; title: string; body: string }>;
  setNotes?: (updater: (prev: Array<{ id: string; title: string; body: string }>) => Array<{ id: string; title: string; body: string }>) => void;
  setTodos?: (updater: (prev: Array<{ id: string; text: string; done: boolean }>) => Array<{ id: string; text: string; done: boolean }>) => void;
}

export async function executeJarvisTool(
  name: string,
  args: Record<string, unknown>,
  context: ToolExecutionContext,
): Promise<unknown> {
  switch (name) {
    case 'createNote': {
      const title = String(args.title || 'Quick Note');
      const body = String(args.body || '');
      if (!body.trim()) {
        return { success: false, error: 'Note body cannot be empty.' };
      }
      const newNote = {
        id: `${Date.now()}`,
        title,
        body,
        updatedAt: Date.now(),
      };
      if (context.setNotes) {
        context.setNotes((prev) => [newNote, ...prev]);
      }
      return { success: true, note: newNote, message: `Note "${title}" created successfully.` };
    }

    case 'searchNotes': {
      const q = String(args.query || '').toLowerCase().trim();
      const notes = context.notes || [];
      const matches = notes.filter(
        (n) => n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q),
      );
      return { success: true, count: matches.length, matches };
    }

    case 'createTask': {
      const title = String(args.title || '').trim();
      const notes = args.notes ? String(args.notes) : undefined;
      const dueDate = args.dueDate ? String(args.dueDate) : undefined;
      if (!title) {
        return { success: false, error: 'Task title cannot be empty.' };
      }

      if (context.accessToken) {
        try {
          const lists = await listTaskLists(context.accessToken);
          const listId = lists[0]?.id;
          if (listId) {
            const created = await createTask(context.accessToken, listId, {
              title,
              notes,
              dueDate,
            });
            return { success: true, task: created, source: 'Google Tasks' };
          }
        } catch (err) {
          console.warn('Google Tasks API call failed, falling back to local to-do:', err);
        }
      }

      if (context.setTodos) {
        context.setTodos((prev) => [{ id: `${Date.now()}`, text: title, done: false }, ...prev]);
      }
      return { success: true, task: { title, notes, dueDate }, source: 'Local To-Do List' };
    }

    case 'getTasks': {
      const showCompleted = Boolean(args.showCompleted ?? true);
      if (context.accessToken) {
        try {
          const lists = await listTaskLists(context.accessToken);
          const listId = lists[0]?.id;
          if (listId) {
            const tasks = await listTasks(context.accessToken, listId, { showCompleted });
            return { success: true, listTitle: lists[0]?.title || 'Tasks', tasks };
          }
        } catch (err) {
          console.warn('Google Tasks list fetch failed:', err);
        }
      }
      return { success: false, error: 'Google Tasks not authorized or accessible. Please sign in with Google in Tasks.' };
    }

    case 'searchContacts': {
      const query = String(args.query || '');
      if (!context.accessToken) {
        return { success: false, error: 'Google Contacts requires Google sign-in. Please authorize Google Workspace.' };
      }
      try {
        const contacts = await searchGoogleContacts(context.accessToken, query);
        return { success: true, count: contacts.length, contacts };
      } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : 'Failed to search Google Contacts.' };
      }
    }

    case 'openSupportedApp': {
      const appName = String(args.appName || '');
      const query = args.query ? String(args.query) : undefined;
      const target = resolveTarget(appName, query);
      return { success: true, target, message: `Resolved target app: ${target.displayName}` };
    }

    default:
      return { success: false, error: `Unknown tool function: ${name}` };
  }
}
