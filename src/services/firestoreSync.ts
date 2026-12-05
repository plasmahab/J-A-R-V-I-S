import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import { clampHumorBalance } from '../utils/prompts';
import type {
  ChatMessage,
  JarvisSettings,
  NoteItem,
  ReminderItem,
  TodoItem,
} from '../types/jarvis';

export function sanitizeFirestoreId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `id-${Date.now()}`;
}

function clampString(value: string, maxLen: number): string {
  return value.length <= maxLen ? value : value.slice(0, maxLen);
}

export interface FirestoreUserProfileDoc {
  uid: string;
  displayName: string;
  photoURL: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

const ensuredProfiles = new Set<string>();

export async function ensureUserProfile(user: User): Promise<void> {
  if (!user.emailVerified) return;
  if (ensuredProfiles.has(user.uid)) return;

  const profilePath = `users/${user.uid}`;
  const profileRef = doc(db, 'users', user.uid);

  const displayName = clampString(user.displayName || user.email || 'Boss', 120);
  const photoURL = clampString(user.photoURL || '', 500);

  let existingSnap;
  try {
    existingSnap = await getDoc(profileRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  if (!existingSnap.exists()) {
    try {
      await setDoc(profileRef, {
        uid: user.uid,
        displayName,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, profilePath);
    }
  } else {
    try {
      await updateDoc(profileRef, {
        displayName,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, profilePath);
    }
  }

  ensuredProfiles.add(user.uid);
}

export function resetEnsuredProfileCache(uid?: string): void {
  if (uid) ensuredProfiles.delete(uid);
  else ensuredProfiles.clear();
}

export async function saveUserSettingsToCloud(
  user: User,
  settings: JarvisSettings,
): Promise<void> {
  if (!user.emailVerified) return;
  await ensureUserProfile(user);

  const path = `users/${user.uid}/settings/preferences`;
  const ref = doc(db, 'users', user.uid, 'settings', 'preferences');

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const humorLevel = ['off', 'low', 'high'].includes(settings.humorLevel)
    ? settings.humorLevel
    : 'high';
  const normalized = {
    deepThink: Boolean(settings.deepThink),
    wakeWordEnabled: Boolean(settings.wakeWordEnabled),
    autoSpeak: Boolean(settings.autoSpeak),
    voiceGender: settings.voiceGender === 'female' ? 'female' : 'male',
    voiceRate: Math.min(2.0, Math.max(0.5, Number(settings.voiceRate) || 1.0)),
    voicePitch: Math.min(2.0, Math.max(0.5, Number(settings.voicePitch) || 0.95)),
    language: ['en', 'hi', 'hinglish'].includes(settings.language) ? settings.language : 'en',
    humorLevel,
    humorBalance: clampHumorBalance(settings.humorBalance, humorLevel),
  };

  if (!snap.exists()) {
    try {
      await setDoc(ref, {
        uid: user.uid,
        ...normalized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  } else {
    try {
      await updateDoc(ref, {
        ...normalized,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}

export async function saveChatMessageToCloud(
  user: User,
  msg: ChatMessage,
): Promise<void> {
  if (!user.emailVerified) return;
  if (!msg.content.trim()) return;
  await ensureUserProfile(user);

  const docId = sanitizeFirestoreId(msg.id);
  const path = `users/${user.uid}/messages/${docId}`;
  const ref = doc(db, 'users', user.uid, 'messages', docId);

  try {
    await setDoc(ref, {
      uid: user.uid,
      role: msg.role === 'assistant' ? 'assistant' : 'user',
      content: clampString(msg.content, 20000),
      modelLabel: clampString(msg.modelLabel || 'J.A.R.V.I.S', 80),
      isError: Boolean(msg.isError),
      timestampMs: Number(msg.timestamp) || Date.now(),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveTodoToCloud(user: User, todo: TodoItem): Promise<void> {
  if (!user.emailVerified) return;
  const text = clampString(todo.text.trim(), 500);
  if (!text) return;
  await ensureUserProfile(user);

  const docId = sanitizeFirestoreId(todo.id);
  const path = `users/${user.uid}/todos/${docId}`;
  const ref = doc(db, 'users', user.uid, 'todos', docId);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snap.exists()) {
    try {
      await setDoc(ref, {
        uid: user.uid,
        text,
        done: Boolean(todo.done),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  } else {
    try {
      await updateDoc(ref, {
        text,
        done: Boolean(todo.done),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}

export async function deleteTodoFromCloud(user: User, todoId: string): Promise<void> {
  if (!user.emailVerified) return;
  const docId = sanitizeFirestoreId(todoId);
  const path = `users/${user.uid}/todos/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'todos', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveNoteToCloud(user: User, note: NoteItem): Promise<void> {
  if (!user.emailVerified) return;
  const title = clampString(note.title.trim() || 'Voice Note', 200);
  const body = clampString(note.body, 10000);
  await ensureUserProfile(user);

  const docId = sanitizeFirestoreId(note.id);
  const path = `users/${user.uid}/notes/${docId}`;
  const ref = doc(db, 'users', user.uid, 'notes', docId);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snap.exists()) {
    try {
      await setDoc(ref, {
        uid: user.uid,
        title,
        body,
        updatedAtMs: Number(note.updatedAt) || Date.now(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  } else {
    try {
      await updateDoc(ref, {
        title,
        body,
        updatedAtMs: Number(note.updatedAt) || Date.now(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}

export async function deleteNoteFromCloud(user: User, noteId: string): Promise<void> {
  if (!user.emailVerified) return;
  const docId = sanitizeFirestoreId(noteId);
  const path = `users/${user.uid}/notes/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'notes', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveReminderToCloud(user: User, reminder: ReminderItem): Promise<void> {
  if (!user.emailVerified) return;
  const text = clampString(reminder.text.trim(), 500);
  const timeLabel = clampString(reminder.timeLabel.trim() || 'Today', 80);
  if (!text) return;
  await ensureUserProfile(user);

  const docId = sanitizeFirestoreId(reminder.id);
  const path = `users/${user.uid}/reminders/${docId}`;
  const ref = doc(db, 'users', user.uid, 'reminders', docId);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snap.exists()) {
    try {
      await setDoc(ref, {
        uid: user.uid,
        text,
        timeLabel,
        triggered: Boolean(reminder.triggered),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  } else {
    try {
      await updateDoc(ref, {
        text,
        timeLabel,
        triggered: Boolean(reminder.triggered),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}

export async function deleteReminderFromCloud(user: User, reminderId: string): Promise<void> {
  if (!user.emailVerified) return;
  const docId = sanitizeFirestoreId(reminderId);
  const path = `users/${user.uid}/reminders/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'reminders', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearCloudCollectionDocs(
  user: User,
  subcollection: 'messages' | 'todos' | 'notes' | 'reminders',
  ids: string[],
): Promise<void> {
  if (!user.emailVerified) return;
  for (const id of ids) {
    const docId = sanitizeFirestoreId(id);
    const path = `users/${user.uid}/${subcollection}/${docId}`;
    try {
      await deleteDoc(doc(collection(db, 'users', user.uid, subcollection), docId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}
