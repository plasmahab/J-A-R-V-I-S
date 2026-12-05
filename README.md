# J.A.R.V.I.S — Voice AI Assistant

**Just A Rather Very Intelligent System** — an Iron Man-inspired, mobile-first HUD voice AI assistant built with React, TypeScript, Tailwind CSS, Express, and the `@google/genai` SDK (`gemini-4-hydrogen`).

## Features

- **HUD Dashboard**: Pure-black neon cyan (`#7DF9FF` / `#00B8D4`) interface with Orbitron + Rajdhani typography, animated Arc Reactor core (`idle`, `listening`, `thinking`, `speaking`), real-time Battery/Memory/Network telemetry, Web Audio `AnalyserNode` waveform, and 12-hour live clock.
- **Voice & Streaming AI**: Continuous `"Hey Jarvis"` wake-phrase listening and tap-to-talk via Web Speech API, interruptible speech synthesis (male/female, speed & pitch sliders), English / Hindi / Hinglish support, Google Search grounding with source links, and Deep Think (`ThinkingLevel.XHIGH`) toggle.
- **37+ App & Website Launcher**: Open YouTube, WhatsApp, Google Maps, Instagram, Spotify, Gmail, and more via Gemini function calling (`openTarget`) or instant command parsing, using Android deep links / Intent URIs with web fallbacks.
- **Optical Camera & Vision**: Live `getUserMedia` front/back camera with 3-2-1 countdown, shutter audio, in-app gallery with download/share, and `"What is this?"` Gemini Vision analysis.
- **Study Helper & 2-Pass STEM Solver**: 3 difficulty levels (`Simple`, `Normal`, `Advanced`), structured notes, interactive flashcards, MCQ quizzes with scoring, 7-day study schedules, PDF/image note summarization, and KaTeX-rendered step-by-step Maths & Science solving with a second verification pass.
- **Flowchart & Project Plan Studio**: Mermaid.js flowchart generation with zoom and SVG/PNG export, paired with interactive project milestones.
- **Live App Builder**: Generate single-file HTML/CSS/JS web apps with a sandboxed live iframe preview, code viewer, Copy Code, `.html` download, and `"Improve it"` follow-up editing.
- **Utilities & PWA**: Timers, alarms/reminders, notes, to-do list, Open-Meteo weather, voice/text calculator, and full Android Chrome PWA installability (`manifest` + Workbox service worker).

## Setup & Local Development

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Set `GEMINI_API_KEY` in your `.env` file or hosting secrets panel:
   ```env
   GEMINI_API_KEY="your_gemini_api_key"
   ```

3. **Run in development** (Express API + Vite middleware on port 3000):
   ```bash
   npm run dev
   ```

4. **Run unit tests**:
   ```bash
   npx --yes tsx --test src/utils/*.test.ts
   ```

5. **Build & start production server**:
   ```bash
   npm run build
   npm start
   ```

## Installing on Android Chrome

1. Open the app URL in **Chrome for Android**.
2. Tap **Install App** inside the left HUD panel or **Settings**, or open Chrome's three-dot menu and select **Add to Home screen**.
3. Launch J.A.R.V.I.S from your home screen in standalone full-screen mode.
