export type TabId = 'talk' | 'study' | 'build' | 'camera' | 'plans' | 'drive' | 'map' | 'diagnostic' | 'settings';

export type ReactorState = 'idle' | 'listening' | 'thinking' | 'speaking';

export type HumorLevel = 'off' | 'low' | 'high';

export type LanguageCode = 'en' | 'hi' | 'hinglish';

export type VoiceGender = 'male' | 'female';

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface TargetActionResult {
  name: string;
  displayName: string;
  webUrl: string;
  androidDeepLink?: string;
  androidIntentUrl?: string;
  query?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  sources?: GroundingSource[];
  targetAction?: TargetActionResult;
  modelLabel?: string;
  imagePreview?: string;
  isError?: boolean;
}

export interface JarvisSettings {
  deepThink: boolean;
  wakeWordEnabled: boolean;
  autoSpeak: boolean;
  voiceGender: VoiceGender;
  voiceRate: number;
  voicePitch: number;
  language: LanguageCode;
  humorLevel: HumorLevel;
  humorBalance: number;
}

export interface CapturedPhoto {
  id: string;
  dataUrl: string;
  createdAt: number;
  facingMode: 'user' | 'environment';
  analysis?: string;
}

export interface TimerItem {
  id: string;
  label: string;
  durationSec: number;
  remainingSec: number;
  running: boolean;
  completed: boolean;
}

export interface ReminderItem {
  id: string;
  text: string;
  timeLabel: string;
  triggered: boolean;
}

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
}

export interface NoteItem {
  id: string;
  title: string;
  body: string;
  updatedAt: number;
}

export interface Flashcard {
  front: string;
  back: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface StudyScheduleDay {
  day: string;
  focus: string;
  tasks: string[];
}

export interface StudyResult {
  mode: 'explain' | 'notes' | 'flashcards' | 'quiz' | 'schedule' | 'file';
  topic: string;
  level: 'simple' | 'normal' | 'advanced';
  markdown?: string;
  flashcards?: Flashcard[];
  quiz?: QuizQuestion[];
  schedule?: StudyScheduleDay[];
  followUpQuestions?: string[];
  sources?: GroundingSource[];
  rawResponse?: string;
  finishReason?: string;
  fallbackPlainText?: boolean;
}

export interface MathSolutionResult {
  subject: string;
  stepsMarkdown: string;
  finalAnswerLatex: string;
  finalAnswerPlain: string;
  verified: boolean;
  verificationNote: string;
}

export interface ProjectMilestone {
  phase: string;
  timeframe: string;
  tasks: { title: string; done: boolean }[];
}

export interface PlanResult {
  title: string;
  mermaidCode: string;
  milestones: ProjectMilestone[];
}
