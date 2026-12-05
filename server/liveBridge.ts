import { GoogleGenAI, Modality, type LiveServerMessage } from '@google/genai';
import type http from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import type { HumorLevel, LanguageCode, VoiceGender } from '../src/types/jarvis';
import {
  buildSystemInstruction,
  clampHumorBalance,
  getHumorBalanceDescriptor,
} from '../src/utils/prompts';

const LIVE_MODEL = 'gemini-3.8-live';

function getLiveAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured in environment secrets. Please set it in Settings > Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      apiVersion: 'v1beta',
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function pickVoiceName(gender: VoiceGender): 'Charon' | 'Kore' {
  return gender === 'female' ? 'Kore' : 'Charon';
}

export function attachLiveVoiceServer(httpServer: http.Server): void {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const url = new URL(request.url ?? '/', 'http://localhost');
      if (url.pathname !== '/api/live') {
        return;
      }
      wss.handleUpgrade(request, socket, head, (clientWs) => {
        wss.emit('connection', clientWs, request);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (clientWs: WebSocket, request: http.IncomingMessage) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    const rawLang = url.searchParams.get('language');
    const rawHumor = url.searchParams.get('humor');
    const rawHumorBalance = url.searchParams.get('humorBalance');
    const rawGender = url.searchParams.get('voiceGender');

    const language: LanguageCode =
      rawLang === 'hi' || rawLang === 'hinglish' ? rawLang : 'en';
    const humor: HumorLevel =
      rawHumor === 'off' || rawHumor === 'low' ? rawHumor : 'high';
    const humorBalance = clampHumorBalance(
      rawHumorBalance !== null ? Number(rawHumorBalance) : undefined,
      humor,
    );
    const voiceGender: VoiceGender = rawGender === 'female' ? 'female' : 'male';

    let closed = false;
    let ai: GoogleGenAI;
    try {
      ai = getLiveAiClient();
    } catch (err) {
      clientWs.send(
        JSON.stringify({
          error:
            err instanceof Error
              ? err.message
              : 'GEMINI_API_KEY is missing on the server.',
        }),
      );
      clientWs.close();
      return;
    }

    const systemInstruction =
      buildSystemInstruction(humor, language, true, humorBalance) +
      '\nYou are currently in real-time spoken Live Voice mode with the boss. Respond naturally, warmly, and concisely.';

    const sessionPromise = ai.live.connect({
      model: LIVE_MODEL,
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: pickVoiceName(voiceGender),
            },
          },
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        systemInstruction,
      },
      callbacks: {
        onopen: () => {
          if (!closed && clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({ type: 'ready' }));
          }
        },
        onmessage: (message: LiveServerMessage) => {
          if (closed || clientWs.readyState !== WebSocket.OPEN) return;
          const content = message.serverContent;

          if (content?.inputTranscription?.text) {
            clientWs.send(
              JSON.stringify({ inputTranscript: content.inputTranscription.text }),
            );
          }

          if (content?.outputTranscription?.text) {
            clientWs.send(
              JSON.stringify({ outputTranscript: content.outputTranscription.text }),
            );
          }

          for (const part of content?.modelTurn?.parts ?? []) {
            if (part.inlineData?.data) {
              clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
            }
          }

          if (content?.interrupted) {
            clientWs.send(JSON.stringify({ interrupted: true }));
          }

          if (content?.turnComplete) {
            clientWs.send(JSON.stringify({ turnComplete: true }));
          }
        },
        onerror: (err: unknown) => {
          console.error('[J.A.R.V.I.S Live Error]', err);
          if (!closed && clientWs.readyState === WebSocket.OPEN) {
            const msg =
              err instanceof Error
                ? err.message
                : typeof (err as { message?: string })?.message === 'string'
                ? (err as { message: string }).message
                : 'Live session error.';
            clientWs.send(JSON.stringify({ error: msg }));
          }
        },
        onclose: () => {
          if (!closed && clientWs.readyState === WebSocket.OPEN) {
            clientWs.close();
          }
        },
      },
    });

    sessionPromise.catch((err) => {
      if (!closed && clientWs.readyState === WebSocket.OPEN) {
        const msg =
          err instanceof Error ? err.message : 'Failed to connect Gemini Live session.';
        clientWs.send(JSON.stringify({ error: msg }));
        clientWs.close();
      }
    });

    clientWs.on('message', (raw) => {
      if (closed) return;
      try {
        const payload = JSON.parse(raw.toString()) as {
          type?: string;
          audio?: string;
          text?: string;
          humorBalance?: number;
        };
        if (payload.type === 'tone_update' && typeof payload.humorBalance === 'number') {
          const updatedBalance = clampHumorBalance(payload.humorBalance, humor);
          const { toneDirective } = getHumorBalanceDescriptor(updatedBalance);
          void sessionPromise.then((session) => {
            if (closed) return;
            session.sendRealtimeInput({
              text: `[System Tone Calibration Update — acknowledge silently and apply on all next replies]: ${toneDirective}`,
            });
          });
        } else if (payload.audio) {
          void sessionPromise.then((session) => {
            if (closed) return;
            session.sendRealtimeInput({
              audio: {
                data: payload.audio!,
                mimeType: 'audio/pcm;rate=16000',
              },
            });
          });
        } else if (payload.text) {
          void sessionPromise.then((session) => {
            if (closed) return;
            session.sendRealtimeInput({ text: payload.text! });
          });
        }
      } catch {
        // Ignore malformed client message
      }
    });

    const cleanup = () => {
      if (closed) return;
      closed = true;
      void sessionPromise
        .then((session) => {
          session.close();
        })
        .catch(() => {});
    };

    clientWs.on('close', cleanup);
    clientWs.on('error', cleanup);
  });
}
