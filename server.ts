import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  analyzeStudyFile,
  analyzeVision,
  generateDemoWebApp,
  generateFlowchartAndPlan,
  generateStudyContent,
  solveMathOrScience,
  streamJarvisChat,
  transcribeAudio,
} from './server/geminiService';
import { attachLiveVoiceServer } from './server/liveBridge';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function formatApiError(err: unknown): {
  status: number;
  message: string;
  rawResponse: string;
  finishReason: string;
} {
  const originalRaw = err instanceof Error ? err.message : String(err);
  let raw = originalRaw;

  // Recursively unwrap nested Google API JSON error payloads
  for (let depth = 0; depth < 3; depth++) {
    const jsonStart = raw.indexOf('{');
    if (jsonStart === -1) break;
    try {
      const parsed = JSON.parse(raw.slice(jsonStart)) as {
        error?: { code?: number; message?: string; status?: string };
      };
      if (parsed?.error?.message) {
        raw = parsed.error.message.replace(/For more information[\s\S]*/i, '').trim();
      } else {
        break;
      }
    } catch {
      break;
    }
  }

  raw = raw.replace(/\s+/g, ' ').trim();

  if (/API_KEY_INVALID|API key not valid|GEMINI_API_KEY/i.test(raw)) {
    return {
      status: 400,
      message: 'Gemini API key is missing or invalid. Please verify GEMINI_API_KEY in Settings > Secrets.',
      rawResponse: originalRaw,
      finishReason: 'API_KEY_INVALID',
    };
  }
  if (/PERMISSION_DENIED|\b403\b/i.test(raw)) {
    return {
      status: 403,
      message: 'Permission denied by Gemini API. Check your API key in Settings > Secrets.',
      rawResponse: originalRaw,
      finishReason: 'PERMISSION_DENIED',
    };
  }
  if (/RESOURCE_EXHAUSTED|\b429\b/i.test(raw)) {
    return {
      status: 429,
      message: 'Gemini API rate limit reached for this key. Please wait a moment and tap Retry.',
      rawResponse: originalRaw,
      finishReason: 'RESOURCE_EXHAUSTED',
    };
  }
  if (/\b503\b|UNAVAILABLE|high demand/i.test(raw)) {
    return {
      status: 503,
      message: 'Gemini servers are experiencing a temporary spike in demand. Please tap Retry in a few seconds, boss.',
      rawResponse: originalRaw,
      finishReason: 'UNAVAILABLE_503',
    };
  }
  console.warn('[J.A.R.V.I.S API]', raw);
  return {
    status: 500,
    message: raw || 'Unexpected server error.',
    rawResponse: originalRaw,
    finishReason: 'SERVER_ERROR',
  };
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/chat/stream', async (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const {
        message,
        history = [],
        deepThink = false,
        humorLevel = 'high',
        humorBalance,
        language = 'en',
      } = req.body ?? {};
      if (!message || typeof message !== 'string') {
        sendEvent({ type: 'error', message: 'Message text is required.' });
        res.end();
        return;
      }

      await streamJarvisChat(
        { message, history, deepThink, humorLevel, humorBalance, language },
        {
          onDelta: (text) => sendEvent({ type: 'delta', text }),
          onTarget: (target) => sendEvent({ type: 'target', target }),
          onSources: (sources) => sendEvent({ type: 'sources', sources }),
        },
      );
      sendEvent({ type: 'done' });
      res.end();
    } catch (err) {
      const formatted = formatApiError(err);
      sendEvent({ type: 'error', message: formatted.message });
      res.end();
    }
  });

  app.post('/api/vision', async (req: Request, res: Response) => {
    try {
      const {
        imageBase64,
        mimeType,
        prompt,
        humorLevel = 'high',
        humorBalance,
        language = 'en',
        deepThink = false,
      } = req.body ?? {};
      if (!imageBase64) {
        res.status(400).json({ error: 'Image data is required.' });
        return;
      }
      const text = await analyzeVision({
        imageBase64,
        mimeType: mimeType || 'image/jpeg',
        prompt: prompt || '',
        humorLevel,
        humorBalance,
        language,
        deepThink,
      });
      res.json({ text });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/study/generate', async (req: Request, res: Response) => {
    try {
      const { topic, mode = 'explain', level = 'normal', language = 'en' } = req.body ?? {};
      if (!topic || typeof topic !== 'string') {
        res.status(400).json({ error: 'Topic is required.' });
        return;
      }
      const result = await generateStudyContent({ topic, mode, level, language });
      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      console.warn('[J.A.R.V.I.S Study Error]', {
        finishReason: formatted.finishReason,
        rawResponse: formatted.rawResponse,
      });
      res.status(formatted.status).json({
        error: formatted.message,
        rawResponse: formatted.rawResponse,
        finishReason: formatted.finishReason,
      });
    }
  });

  app.post('/api/study/analyze-file', async (req: Request, res: Response) => {
    try {
      const { fileBase64, mimeType, fileName = 'notes', language = 'en' } = req.body ?? {};
      if (!fileBase64 || !mimeType) {
        res.status(400).json({ error: 'File data and MIME type are required.' });
        return;
      }
      const result = await analyzeStudyFile({ fileBase64, mimeType, fileName, language });
      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      console.warn('[J.A.R.V.I.S Study File Error]', {
        finishReason: formatted.finishReason,
        rawResponse: formatted.rawResponse,
      });
      res.status(formatted.status).json({
        error: formatted.message,
        rawResponse: formatted.rawResponse,
        finishReason: formatted.finishReason,
      });
    }
  });

  app.post('/api/solver/solve', async (req: Request, res: Response) => {
    try {
      const { problem = '', imageBase64, mimeType, deepThink = false } = req.body ?? {};
      if (!problem && !imageBase64) {
        res.status(400).json({ error: 'Please enter a problem or upload an image.' });
        return;
      }
      const result = await solveMathOrScience({ problem, imageBase64, mimeType, deepThink });
      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/plans/generate', async (req: Request, res: Response) => {
    try {
      const { idea, deepThink = false } = req.body ?? {};
      if (!idea || typeof idea !== 'string') {
        res.status(400).json({ error: 'Please describe an idea or process.' });
        return;
      }
      const result = await generateFlowchartAndPlan({ idea, deepThink });
      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/build/generate', async (req: Request, res: Response) => {
    try {
      const { prompt = '', currentCode, improveInstruction, deepThink = false } = req.body ?? {};
      if (!prompt && !improveInstruction) {
        res.status(400).json({ error: 'Please provide an app prompt.' });
        return;
      }
      const result = await generateDemoWebApp({
        prompt,
        currentCode,
        improveInstruction,
        deepThink,
      });
      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/transcribe', async (req: Request, res: Response) => {
    try {
      const { audioBase64, mimeType = 'audio/webm', language = 'en' } = req.body ?? {};
      if (!audioBase64 || typeof audioBase64 !== 'string') {
        res.status(400).json({ error: 'Audio data is required.' });
        return;
      }
      const text = await transcribeAudio({ audioBase64, mimeType, language });
      res.json({ text });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  attachLiveVoiceServer(httpServer);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`J.A.R.V.I.S server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
