import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { useCallback, useEffect, useState } from 'react';
import {
  OperationType,
  auth,
  clearDriveAccessToken,
  db,
  getDriveAccessToken,
  googleProvider,
  handleFirestoreError,
  setDriveAccessToken,
  subscribeDriveTokenChange,
} from '../firebase';
import { clampHumorBalance } from '../utils/prompts';
import {
  clearCloudCollectionDocs,
  deleteNoteFromCloud,
  deleteReminderFromCloud,
  deleteTodoFromCloud,
  ensureUserProfile,
  resetEnsuredProfileCache,
  saveChatMessageToCloud,
  saveNoteToCloud,
  saveReminderToCloud,
  saveTodoToCloud,
  saveUserSettingsToCloud,
} from '../services/firestoreSync';
import type {
  ChatMessage,
  JarvisSettings,
  NoteItem,
  ReminderItem,
  TodoItem,
} from '../types/jarvis';

interface UseFirestoreSyncOptions {
  onRemoteSettings: (settings: JarvisSettings) => void;
  onRemoteMessages: (messages: ChatMessage[]) => void;
  onRemoteTodos: (todos: TodoItem[]) => void;
  onRemoteNotes: (notes: NoteItem[]) => void;
  onRemoteReminders: (reminders: ReminderItem[]) => void;
}

export function useFirestoreSync({
  onRemoteSettings,
  onRemoteMessages,
  onRemoteTodos,
  onRemoteNotes,
  onRemoteReminders,
}: UseFirestoreSyncOptions) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [driveAccessToken, setDriveAccessTokenState] = useState<string | null>(() =>
    getDriveAccessToken(),
  );
  const [fatalSyncError, setFatalSyncError] = useState<Error | null>(null);

  if (fatalSyncError) {
    throw fatalSyncError;
  }

  useEffect(() => {
    const unsubToken = subscribeDriveTokenChange((nextToken) => {
      setDriveAccessTokenState(nextToken);
    });
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        resetEnsuredProfileCache();
        clearDriveAccessToken();
        setCloudSynced(false);
      }
    });
    return () => {
      unsubToken();
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setCloudSynced(false);
      return;
    }

    let cancelled = false;
    const unsubs: Array<() => void> = [];

    const captureSyncError = (error: unknown, op: OperationType, path: string) => {
      try {
        handleFirestoreError(error, op, path);
      } catch (structuredErr) {
        if (!cancelled) {
          setFatalSyncError(
            structuredErr instanceof Error ? structuredErr : new Error(String(structuredErr)),
          );
        }
      }
    };

    const startSubscriptions = async () => {
      try {
        await ensureUserProfile(user);
      } catch (err) {
        if (!cancelled) {
          setFatalSyncError(err instanceof Error ? err : new Error(String(err)));
        }
        return;
      }

      if (cancelled) return;

      const settingsPath = `users/${user.uid}/settings/preferences`;
      unsubs.push(
        onSnapshot(
          doc(db, 'users', user.uid, 'settings', 'preferences'),
          (snap) => {
            if (!snap.exists()) return;
            const d = snap.data();
            const remoteHumorLevel = ['off', 'low', 'high'].includes(d.humorLevel)
              ? (d.humorLevel as JarvisSettings['humorLevel'])
              : 'high';
            onRemoteSettings({
              deepThink: Boolean(d.deepThink),
              wakeWordEnabled: Boolean(d.wakeWordEnabled),
              autoSpeak: Boolean(d.autoSpeak),
              voiceGender: d.voiceGender === 'female' ? 'female' : 'male',
              voiceRate: typeof d.voiceRate === 'number' ? d.voiceRate : 1.0,
              voicePitch: typeof d.voicePitch === 'number' ? d.voicePitch : 0.95,
              language: ['en', 'hi', 'hinglish'].includes(d.language) ? d.language : 'en',
              humorLevel: remoteHumorLevel,
              humorBalance: clampHumorBalance(d.humorBalance, remoteHumorLevel),
            });
          },
          (err) => captureSyncError(err, OperationType.GET, settingsPath),
        ),
      );

      const messagesPath = `users/${user.uid}/messages`;
      const messagesQuery = query(
        collection(db, 'users', user.uid, 'messages'),
        where('uid', '==', user.uid),
        orderBy('timestampMs', 'asc'),
        limitToLast(50),
      );
      unsubs.push(
        onSnapshot(
          messagesQuery,
          (snap) => {
            if (snap.empty) return;
            const loaded: ChatMessage[] = snap.docs.map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                role: d.role === 'assistant' ? 'assistant' : 'user',
                content: String(d.content ?? ''),
                modelLabel: d.modelLabel ? String(d.modelLabel) : undefined,
                isError: Boolean(d.isError),
                timestamp: typeof d.timestampMs === 'number' ? d.timestampMs : Date.now(),
              };
            });
            onRemoteMessages(loaded);
          },
          (err) => captureSyncError(err, OperationType.LIST, messagesPath),
        ),
      );

      const todosPath = `users/${user.uid}/todos`;
      const todosQuery = query(
        collection(db, 'users', user.uid, 'todos'),
        where('uid', '==', user.uid),
      );
      unsubs.push(
        onSnapshot(
          todosQuery,
          (snap) => {
            const loaded: TodoItem[] = snap.docs.map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                text: String(d.text ?? ''),
                done: Boolean(d.done),
              };
            });
            onRemoteTodos(loaded);
          },
          (err) => captureSyncError(err, OperationType.LIST, todosPath),
        ),
      );

      const notesPath = `users/${user.uid}/notes`;
      const notesQuery = query(
        collection(db, 'users', user.uid, 'notes'),
        where('uid', '==', user.uid),
      );
      unsubs.push(
        onSnapshot(
          notesQuery,
          (snap) => {
            const loaded: NoteItem[] = snap.docs
              .map((docSnap) => {
                const d = docSnap.data();
                return {
                  id: docSnap.id,
                  title: String(d.title ?? 'Note'),
                  body: String(d.body ?? ''),
                  updatedAt: typeof d.updatedAtMs === 'number' ? d.updatedAtMs : Date.now(),
                };
              })
              .sort((a, b) => b.updatedAt - a.updatedAt);
            onRemoteNotes(loaded);
          },
          (err) => captureSyncError(err, OperationType.LIST, notesPath),
        ),
      );

      const remindersPath = `users/${user.uid}/reminders`;
      const remindersQuery = query(
        collection(db, 'users', user.uid, 'reminders'),
        where('uid', '==', user.uid),
      );
      unsubs.push(
        onSnapshot(
          remindersQuery,
          (snap) => {
            const loaded: ReminderItem[] = snap.docs.map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                text: String(d.text ?? ''),
                timeLabel: String(d.timeLabel ?? 'Today'),
                triggered: Boolean(d.triggered),
              };
            });
            onRemoteReminders(loaded);
          },
          (err) => captureSyncError(err, OperationType.LIST, remindersPath),
        ),
      );

      setCloudSynced(true);
    };

    void startSubscriptions();

    return () => {
      cancelled = true;
      for (const unsub of unsubs) unsub();
    };
  }, [
    authReady,
    onRemoteMessages,
    onRemoteNotes,
    onRemoteReminders,
    onRemoteSettings,
    onRemoteTodos,
    user,
  ]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const oauthCred = GoogleAuthProvider.credentialFromResult(cred);
      if (oauthCred?.accessToken) {
        setDriveAccessToken(oauthCred.accessToken);
      }
      if (cred.user && !cred.user.emailVerified) {
        setAuthError('Please verify your Google account email to enable cloud sync.');
      }
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
      } else {
        setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
      }
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    try {
      await signOut(auth);
      clearDriveAccessToken();
      resetEnsuredProfileCache();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-Out failed.');
    }
  }, []);

  const persistSettings = useCallback(
    (nextSettings: JarvisSettings) => {
      if (!user || !user.emailVerified) return;
      void saveUserSettingsToCloud(user, nextSettings).catch((err) =>
        setFatalSyncError(err instanceof Error ? err : new Error(String(err))),
      );
    },
    [user],
  );

  const persistMessage = useCallback(
    (msg: ChatMessage) => {
      if (!user || !user.emailVerified) return;
      void saveChatMessageToCloud(user, msg).catch((err) =>
        setFatalSyncError(err instanceof Error ? err : new Error(String(err))),
      );
    },
    [user],
  );

  const syncTodosDiff = useCallback(
    (prev: TodoItem[], next: TodoItem[]) => {
      if (!user || !user.emailVerified) return;
      const nextMap = new Map(next.map((t) => [t.id, t]));
      const prevMap = new Map(prev.map((t) => [t.id, t]));

      for (const item of next) {
        const old = prevMap.get(item.id);
        if (!old || old.text !== item.text || old.done !== item.done) {
          void saveTodoToCloud(user, item).catch((err) =>
            setFatalSyncError(err instanceof Error ? err : new Error(String(err))),
          );
        }
      }
      for (const old of prev) {
        if (!nextMap.has(old.id)) {
          void deleteTodoFromCloud(user, old.id).catch((err) =>
            setFatalSyncError(err instanceof Error ? err : new Error(String(err))),
          );
        }
      }
    },
    [user],
  );

  const syncNotesDiff = useCallback(
    (prev: NoteItem[], next: NoteItem[]) => {
      if (!user || !user.emailVerified) return;
      const nextMap = new Map(next.map((n) => [n.id, n]));
      const prevMap = new Map(prev.map((n) => [n.id, n]));

      for (const item of next) {
        const old = prevMap.get(item.id);
        if (!old || old.title !== item.title || old.body !== item.body || old.updatedAt !== item.updatedAt) {
          void saveNoteToCloud(user, item).catch((err) =>
            setFatalSyncError(err instanceof Error ? err : new Error(String(err))),
          );
        }
      }
      for (const old of prev) {
        if (!nextMap.has(old.id)) {
          void deleteNoteFromCloud(user, old.id).catch((err) =>
            setFatalSyncError(err instanceof Error ? err : new Error(String(err))),
          );
        }
      }
    },
    [user],
  );

  const syncRemindersDiff = useCallback(
    (prev: ReminderItem[], next: ReminderItem[]) => {
      if (!user || !user.emailVerified) return;
      const nextMap = new Map(next.map((r) => [r.id, r]));
      const prevMap = new Map(prev.map((r) => [r.id, r]));

      for (const item of next) {
        const old = prevMap.get(item.id);
        if (
          !old ||
          old.text !== item.text ||
          old.timeLabel !== item.timeLabel ||
          old.triggered !== item.triggered
        ) {
          void saveReminderToCloud(user, item).catch((err) =>
            setFatalSyncError(err instanceof Error ? err : new Error(String(err))),
          );
        }
      }
      for (const old of prev) {
        if (!nextMap.has(old.id)) {
          void deleteReminderFromCloud(user, old.id).catch((err) =>
            setFatalSyncError(err instanceof Error ? err : new Error(String(err))),
          );
        }
      }
    },
    [user],
  );

  const clearCloudData = useCallback(
    (ids: {
      messages: string[];
      todos: string[];
      notes: string[];
      reminders: string[];
    }) => {
      if (!user || !user.emailVerified) return;
      void Promise.all([
        clearCloudCollectionDocs(user, 'messages', ids.messages),
        clearCloudCollectionDocs(user, 'todos', ids.todos),
        clearCloudCollectionDocs(user, 'notes', ids.notes),
        clearCloudCollectionDocs(user, 'reminders', ids.reminders),
      ]).catch((err) =>
        setFatalSyncError(err instanceof Error ? err : new Error(String(err))),
      );
    },
    [user],
  );

  return {
    user,
    authReady,
    isSigningIn,
    authError,
    cloudSynced,
    driveAccessToken,
    signInWithGoogle,
    signOutUser,
    persistSettings,
    persistMessage,
    syncTodosDiff,
    syncNotesDiff,
    syncRemindersDiff,
    clearCloudData,
  };
}
