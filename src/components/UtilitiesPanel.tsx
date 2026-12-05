import type { User } from 'firebase/auth';
import {
  Bell,
  Calculator,
  CheckSquare,
  CloudSun,
  FileText,
  ListTodo,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Trash2,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import type { GoogleTaskItem } from '../services/googleTasks';
import type { NoteItem, ReminderItem, TimerItem, TodoItem } from '../types/jarvis';
import { evaluateMathExpression, formatDuration } from '../utils/utilities';
import { GoogleTasksPanel } from './GoogleTasksPanel';

export type UtilSubTab = 'timers' | 'todos' | 'notes' | 'weather' | 'calc' | 'gtasks';

interface UtilitiesPanelProps {
  timers: TimerItem[];
  setTimers: React.Dispatch<React.SetStateAction<TimerItem[]>>;
  reminders: ReminderItem[];
  setReminders: React.Dispatch<React.SetStateAction<ReminderItem[]>>;
  todos: TodoItem[];
  setTodos: React.Dispatch<React.SetStateAction<TodoItem[]>>;
  notes: NoteItem[];
  setNotes: React.Dispatch<React.SetStateAction<NoteItem[]>>;
  authUser: User | null;
  workspaceAccessToken: string | null;
  isSigningIn: boolean;
  authError: string | null;
  onAuthorizeWorkspace: () => void;
  onAskJarvisWithTasks: (listTitle: string, tasks: GoogleTaskItem[]) => void;
  requestedSubTab?: { tab: UtilSubTab; nonce: number } | null;
}

export const UtilitiesPanel: React.FC<UtilitiesPanelProps> = ({
  timers,
  setTimers,
  reminders,
  setReminders,
  todos,
  setTodos,
  notes,
  setNotes,
  authUser,
  workspaceAccessToken,
  isSigningIn,
  authError,
  onAuthorizeWorkspace,
  onAskJarvisWithTasks,
  requestedSubTab,
}) => {
  const [subTab, setSubTab] = useState<UtilSubTab>(requestedSubTab?.tab || 'timers');

  useEffect(() => {
    if (requestedSubTab?.tab) {
      setSubTab(requestedSubTab.tab);
    }
  }, [requestedSubTab]);
  const [timerMinutes, setTimerMinutes] = useState('5');
  const [reminderText, setReminderText] = useState('');
  const [reminderTime, setReminderTime] = useState('18:00');
  const [todoInput, setTodoInput] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [calcInput, setCalcInput] = useState('');
  const [calcOutput, setCalcOutput] = useState<string>('');
  const [weatherState, setWeatherState] = useState<{
    loading: boolean;
    temp?: number;
    wind?: number;
    code?: number;
    location?: string;
    error?: string;
  }>({ loading: false });

  const fetchWeather = async () => {
    setWeatherState({ loading: true });
    const loadCoords = (): Promise<{ lat: number; lon: number; label: string }> =>
      new Promise((resolve) => {
        if (typeof navigator !== 'undefined' && navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            (pos) =>
              resolve({
                lat: pos.coords.latitude,
                lon: pos.coords.longitude,
                label: 'Current Location',
              }),
            () => resolve({ lat: 19.076, lon: 72.8777, label: 'Mumbai (Default)' }),
            { timeout: 4500 },
          );
        } else {
          resolve({ lat: 19.076, lon: 72.8777, label: 'Mumbai (Default)' });
        }
      });

    try {
      const coords = await loadCoords();
      const res = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m,wind_speed_10m,weather_code`,
      );
      const data = await res.json();
      setWeatherState({
        loading: false,
        temp: data.current?.temperature_2m,
        wind: data.current?.wind_speed_10m,
        code: data.current?.weather_code,
        location: coords.label,
      });
    } catch {
      setWeatherState({
        loading: false,
        error: 'Unable to fetch live weather telemetry. Check internet connection.',
      });
    }
  };

  useEffect(() => {
    if (subTab === 'weather' && weatherState.temp === undefined && !weatherState.loading) {
      void fetchWeather();
    }
  }, [subTab, weatherState.loading, weatherState.temp]);

  const addTimer = () => {
    const mins = parseFloat(timerMinutes);
    if (!Number.isFinite(mins) || mins <= 0) return;
    const secs = Math.round(mins * 60);
    setTimers((prev) => [
      {
        id: `${Date.now()}`,
        label: `${mins}m Timer`,
        durationSec: secs,
        remainingSec: secs,
        running: true,
        completed: false,
      },
      ...prev,
    ]);
  };

  const addReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reminderText.trim()) return;
    setReminders((prev) => [
      {
        id: `${Date.now()}`,
        text: reminderText.trim(),
        timeLabel: reminderTime || 'Today',
        triggered: false,
      },
      ...prev,
    ]);
    setReminderText('');
  };

  const addTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!todoInput.trim()) return;
    setTodos((prev) => [
      { id: `${Date.now()}`, text: todoInput.trim(), done: false },
      ...prev,
    ]);
    setTodoInput('');
  };

  const addNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteBody.trim()) return;
    setNotes((prev) => [
      {
        id: `${Date.now()}`,
        title: noteTitle.trim() || 'Field Note',
        body: noteBody.trim(),
        updatedAt: Date.now(),
      },
      ...prev,
    ]);
    setNoteTitle('');
    setNoteBody('');
  };

  const runCalc = (e: React.FormEvent) => {
    e.preventDefault();
    const res = evaluateMathExpression(calcInput);
    if (res.ok) {
      setCalcOutput(`${res.expression} = ${res.value}`);
    } else {
      setCalcOutput(`Error: ${res.error}`);
    }
  };

  return (
    <div className="hud-frame p-3 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'gtasks', label: 'Google Tasks', icon: ListTodo },
            { id: 'timers', label: 'Timers & Alarms', icon: Timer },
            { id: 'todos', label: 'To-Do', icon: CheckSquare },
            { id: 'notes', label: 'Notes', icon: FileText },
            { id: 'weather', label: 'Weather', icon: CloudSun },
            { id: 'calc', label: 'Calc', icon: Calculator },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`util-tab-${item.id}`}
              onClick={() => setSubTab(item.id)}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-hud tracking-wider uppercase hud-chamfer-sm transition-colors ${
                active
                  ? 'bg-[#00B8D4]/25 text-[#7DF9FF] border border-[#7DF9FF]/60'
                  : 'bg-[#031018] text-[#84C9D9] border border-[#00B8D4]/25 hover:text-[#7DF9FF]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>

      {subTab === 'gtasks' && (
        <GoogleTasksPanel
          authUser={authUser}
          accessToken={workspaceAccessToken}
          isSigningIn={isSigningIn}
          authError={authError}
          onAuthorize={onAuthorizeWorkspace}
          onAskJarvisWithTasks={onAskJarvisWithTasks}
        />
      )}

      {subTab === 'timers' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="timer-mins-input" className="sr-only">
              Timer minutes
            </label>
            <input
              id="timer-mins-input"
              type="number"
              min="0.1"
              step="0.5"
              value={timerMinutes}
              onChange={(e) => setTimerMinutes(e.target.value)}
              className="w-24 min-h-[42px] bg-[#031018] border border-[#00B8D4]/40 px-3 text-sm font-mono-hud text-[#7DF9FF] focus:outline-none focus:border-[#7DF9FF]"
            />
            <span className="text-xs text-[#8AD8E8]">minutes</span>
            <button
              type="button"
              onClick={addTimer}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 bg-[#00B8D4]/20 border border-[#7DF9FF]/50 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Start Timer
            </button>
          </div>

          {timers.length > 0 && (
            <div className="space-y-2">
              {timers.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 bg-[#031018] border border-[#00B8D4]/30 px-3 py-2"
                >
                  <div>
                    <p className="text-xs text-[#8AD8E8]">{t.label}</p>
                    <p
                      className={`font-mono-hud text-lg ${
                        t.completed ? 'text-amber-300' : 'text-[#7DF9FF]'
                      }`}
                    >
                      {t.completed ? 'COMPLETE' : formatDuration(t.remainingSec)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={t.running ? 'Pause timer' : 'Resume timer'}
                      onClick={() =>
                        setTimers((prev) =>
                          prev.map((x) =>
                            x.id === t.id ? { ...x, running: !x.running, completed: false } : x,
                          ),
                        )
                      }
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center border border-[#00B8D4]/35 text-[#7DF9FF]"
                    >
                      {t.running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      aria-label="Reset timer"
                      onClick={() =>
                        setTimers((prev) =>
                          prev.map((x) =>
                            x.id === t.id
                              ? { ...x, remainingSec: x.durationSec, running: false, completed: false }
                              : x,
                          ),
                        )
                      }
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center border border-[#00B8D4]/35 text-[#7DF9FF]"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete timer"
                      onClick={() => setTimers((prev) => prev.filter((x) => x.id !== t.id))}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center border border-rose-500/40 text-rose-300"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={addReminder} className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#00B8D4]/20">
            <input
              type="text"
              value={reminderText}
              onChange={(e) => setReminderText(e.target.value)}
              placeholder="Alarm / reminder label..."
              aria-label="Alarm or reminder label"
              className="flex-1 min-w-[160px] min-h-[42px] bg-[#031018] border border-[#00B8D4]/40 px-3 text-sm text-[#E6FAFF] placeholder:text-[#5B8E9C] focus:outline-none focus:border-[#7DF9FF]"
            />
            <input
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              aria-label="Alarm time"
              className="min-h-[42px] bg-[#031018] border border-[#00B8D4]/40 px-2.5 text-sm font-mono-hud text-[#7DF9FF]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3 bg-[#00B8D4]/20 border border-[#7DF9FF]/50 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
            >
              <Bell className="w-3.5 h-3.5" aria-hidden="true" />
              Add Alarm
            </button>
          </form>

          {reminders.length > 0 && (
            <ul className="space-y-1.5">
              {reminders.map((r) => (
                <li
                  key={r.id}
                  className="flex items-center justify-between bg-[#031018] border border-[#00B8D4]/25 px-3 py-2 text-sm"
                >
                  <span>
                    <strong className="font-mono-hud text-[#7DF9FF] mr-2">{r.timeLabel}</strong>
                    {r.text}
                  </span>
                  <button
                    type="button"
                    aria-label={`Delete reminder ${r.text}`}
                    onClick={() => setReminders((prev) => prev.filter((x) => x.id !== r.id))}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center text-rose-300"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {subTab === 'todos' && (
        <div className="space-y-3">
          <form onSubmit={addTodo} className="flex gap-2">
            <input
              type="text"
              value={todoInput}
              onChange={(e) => setTodoInput(e.target.value)}
              placeholder="Add task to mission list..."
              aria-label="New task"
              className="flex-1 min-h-[44px] bg-[#031018] border border-[#00B8D4]/40 px-3 text-sm text-[#E6FAFF] placeholder:text-[#5B8E9C] focus:outline-none focus:border-[#7DF9FF]"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 bg-[#00B8D4]/20 border border-[#7DF9FF]/50 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
            >
              Add
            </button>
          </form>
          {todos.length === 0 ? (
            <p className="text-sm text-[#6DB3C4]">No pending tasks, boss.</p>
          ) : (
            <ul className="space-y-1.5">
              {todos.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 bg-[#031018] border border-[#00B8D4]/25 px-3 py-2"
                >
                  <label className="flex items-center gap-2.5 flex-1 cursor-pointer min-h-[36px]">
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() =>
                        setTodos((prev) =>
                          prev.map((x) => (x.id === item.id ? { ...x, done: !x.done } : x)),
                        )
                      }
                      className="w-4 h-4 accent-[#00B8D4]"
                    />
                    <span className={item.done ? 'line-through text-[#5B8E9C]' : 'text-[#E6FAFF]'}>
                      {item.text}
                    </span>
                  </label>
                  <button
                    type="button"
                    aria-label={`Remove ${item.text}`}
                    onClick={() => setTodos((prev) => prev.filter((x) => x.id !== item.id))}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center text-rose-300"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {subTab === 'notes' && (
        <div className="space-y-3">
          <form onSubmit={addNote} className="space-y-2">
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Note title..."
              aria-label="Note title"
              className="w-full min-h-[42px] bg-[#031018] border border-[#00B8D4]/40 px-3 text-sm text-[#E6FAFF] placeholder:text-[#5B8E9C]"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="Write a quick note..."
                aria-label="Note content"
                className="flex-1 min-h-[42px] bg-[#031018] border border-[#00B8D4]/40 px-3 text-sm text-[#E6FAFF] placeholder:text-[#5B8E9C]"
              />
              <button
                type="submit"
                className="min-h-[42px] px-4 bg-[#00B8D4]/20 border border-[#7DF9FF]/50 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
              >
                Save
              </button>
            </div>
          </form>
          {notes.length === 0 ? (
            <p className="text-sm text-[#6DB3C4]">No saved notes yet.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {notes.map((n) => (
                <div key={n.id} className="bg-[#031018] border border-[#00B8D4]/30 p-3 flex justify-between gap-2">
                  <div>
                    <h4 className="font-hud text-xs text-[#7DF9FF]">{n.title}</h4>
                    <p className="text-sm text-[#D8F6FF] mt-1">{n.body}</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete note ${n.title}`}
                    onClick={() => setNotes((prev) => prev.filter((x) => x.id !== n.id))}
                    className="text-rose-300 self-start p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'weather' && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#031018] border border-[#00B8D4]/30 p-3">
          {weatherState.loading ? (
            <p className="text-sm text-[#7DF9FF]">Scanning atmospheric sensors...</p>
          ) : weatherState.error ? (
            <p className="text-sm text-rose-300">{weatherState.error}</p>
          ) : (
            <div>
              <p className="text-xs font-hud text-[#8AD8E8]">{weatherState.location}</p>
              <p className="font-mono-hud text-2xl text-[#7DF9FF]">
                {weatherState.temp !== undefined ? `${weatherState.temp}°C` : '--'}
                <span className="text-xs text-[#8AD8E8] ml-3">
                  Wind {weatherState.wind ?? '--'} km/h
                </span>
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={() => void fetchWeather()}
            className="min-h-[42px] px-3.5 bg-[#00B8D4]/20 border border-[#7DF9FF]/50 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
          >
            Refresh Weather
          </button>
        </div>
      )}

      {subTab === 'calc' && (
        <div className="space-y-2">
          <form onSubmit={runCalc} className="flex gap-2">
            <input
              type="text"
              value={calcInput}
              onChange={(e) => setCalcInput(e.target.value)}
              placeholder="e.g. (25 * 48) + 12^2"
              aria-label="Math expression"
              className="flex-1 min-h-[44px] bg-[#031018] border border-[#00B8D4]/40 px-3 text-sm font-mono-hud text-[#7DF9FF] placeholder:text-[#5B8E9C]"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 bg-[#00B8D4]/20 border border-[#7DF9FF]/50 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
            >
              Compute
            </button>
          </form>
          {calcOutput && (
            <p className="font-mono-hud text-sm text-[#7DF9FF] bg-[#031018] border border-[#00B8D4]/30 px-3 py-2">
              {calcOutput}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
