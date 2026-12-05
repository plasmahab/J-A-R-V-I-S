// server.ts
import "dotenv/config";
import express from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";

// server/geminiService.ts
import {
  GoogleGenAI,
  ThinkingLevel,
  Type
} from "@google/genai";

// src/utils/appTargets.ts
var APP_TARGETS = [
  {
    key: "youtube",
    displayName: "YouTube",
    aliases: ["youtube", "yt", "you tube"],
    webUrl: "https://www.youtube.com",
    searchUrlTemplate: "https://www.youtube.com/results?search_query={query}",
    androidDeepLink: "vnd.youtube://",
    androidSearchDeepLinkTemplate: "https://www.youtube.com/results?search_query={query}",
    androidPackage: "com.google.android.youtube"
  },
  {
    key: "whatsapp",
    displayName: "WhatsApp",
    aliases: ["whatsapp", "whats app", "wa"],
    webUrl: "https://web.whatsapp.com",
    searchUrlTemplate: "https://wa.me/?text={query}",
    androidDeepLink: "whatsapp://send",
    androidSearchDeepLinkTemplate: "whatsapp://send?text={query}",
    androidPackage: "com.whatsapp"
  },
  {
    key: "google_maps",
    displayName: "Google Maps",
    aliases: ["google maps", "maps", "navigation", "directions"],
    webUrl: "https://maps.google.com",
    searchUrlTemplate: "https://www.google.com/maps/search/?api=1&query={query}",
    androidDeepLink: "geo:0,0?q=",
    androidSearchDeepLinkTemplate: "geo:0,0?q={query}",
    androidPackage: "com.google.android.apps.maps"
  },
  {
    key: "instagram",
    displayName: "Instagram",
    aliases: ["instagram", "insta", "ig"],
    webUrl: "https://www.instagram.com",
    searchUrlTemplate: "https://www.instagram.com/explore/tags/{query}/",
    androidDeepLink: "instagram://app",
    androidPackage: "com.instagram.android"
  },
  {
    key: "google",
    displayName: "Google Search",
    aliases: ["google", "google search", "search", "browser"],
    webUrl: "https://www.google.com",
    searchUrlTemplate: "https://www.google.com/search?q={query}",
    androidPackage: "com.google.android.googlequicksearchbox"
  },
  {
    key: "gmail",
    displayName: "Gmail",
    aliases: ["gmail", "email", "mail", "google mail"],
    webUrl: "https://mail.google.com",
    searchUrlTemplate: "https://mail.google.com/mail/u/0/#search/{query}",
    androidDeepLink: "googlegmail://",
    androidPackage: "com.google.android.gm"
  },
  {
    key: "spotify",
    displayName: "Spotify",
    aliases: ["spotify", "music"],
    webUrl: "https://open.spotify.com",
    searchUrlTemplate: "https://open.spotify.com/search/{query}",
    androidDeepLink: "spotify://",
    androidSearchDeepLinkTemplate: "spotify:search:{query}",
    androidPackage: "com.spotify.music"
  },
  {
    key: "netflix",
    displayName: "Netflix",
    aliases: ["netflix"],
    webUrl: "https://www.netflix.com",
    searchUrlTemplate: "https://www.netflix.com/search?q={query}",
    androidDeepLink: "nflx://",
    androidPackage: "com.netflix.mediaclient"
  },
  {
    key: "x",
    displayName: "X (Twitter)",
    aliases: ["twitter", "x", "x.com"],
    webUrl: "https://x.com",
    searchUrlTemplate: "https://x.com/search?q={query}",
    androidDeepLink: "twitter://",
    androidPackage: "com.twitter.android"
  },
  {
    key: "facebook",
    displayName: "Facebook",
    aliases: ["facebook", "fb"],
    webUrl: "https://www.facebook.com",
    searchUrlTemplate: "https://www.facebook.com/search/top?q={query}",
    androidDeepLink: "fb://feed",
    androidPackage: "com.facebook.katana"
  },
  {
    key: "reddit",
    displayName: "Reddit",
    aliases: ["reddit"],
    webUrl: "https://www.reddit.com",
    searchUrlTemplate: "https://www.reddit.com/search/?q={query}",
    androidDeepLink: "reddit://",
    androidPackage: "com.reddit.frontpage"
  },
  {
    key: "linkedin",
    displayName: "LinkedIn",
    aliases: ["linkedin", "linked in"],
    webUrl: "https://www.linkedin.com",
    searchUrlTemplate: "https://www.linkedin.com/search/results/all/?keywords={query}",
    androidDeepLink: "linkedin://",
    androidPackage: "com.linkedin.android"
  },
  {
    key: "github",
    displayName: "GitHub",
    aliases: ["github", "git hub"],
    webUrl: "https://github.com",
    searchUrlTemplate: "https://github.com/search?q={query}",
    androidDeepLink: "github://",
    androidPackage: "com.github.android"
  },
  {
    key: "telegram",
    displayName: "Telegram",
    aliases: ["telegram", "tg"],
    webUrl: "https://web.telegram.org",
    androidDeepLink: "tg://resolve",
    androidPackage: "org.telegram.messenger"
  },
  {
    key: "discord",
    displayName: "Discord",
    aliases: ["discord"],
    webUrl: "https://discord.com/app",
    androidDeepLink: "discord://",
    androidPackage: "com.discord"
  },
  {
    key: "google_drive",
    displayName: "Google Drive",
    aliases: ["drive", "google drive"],
    webUrl: "https://drive.google.com",
    searchUrlTemplate: "https://drive.google.com/drive/search?q={query}",
    androidPackage: "com.google.android.apps.docs"
  },
  {
    key: "google_docs",
    displayName: "Google Docs",
    aliases: ["docs", "google docs"],
    webUrl: "https://docs.google.com",
    androidPackage: "com.google.android.apps.docs.editors.docs"
  },
  {
    key: "google_calendar",
    displayName: "Google Calendar",
    aliases: ["calendar", "google calendar"],
    webUrl: "https://calendar.google.com",
    androidPackage: "com.google.android.calendar"
  },
  {
    key: "google_photos",
    displayName: "Google Photos",
    aliases: ["photos", "google photos", "gallery"],
    webUrl: "https://photos.google.com",
    androidPackage: "com.google.android.apps.photos"
  },
  {
    key: "google_meet",
    displayName: "Google Meet",
    aliases: ["meet", "google meet"],
    webUrl: "https://meet.google.com",
    androidPackage: "com.google.android.apps.meetings"
  },
  {
    key: "zoom",
    displayName: "Zoom",
    aliases: ["zoom"],
    webUrl: "https://zoom.us/join",
    androidDeepLink: "zoomus://",
    androidPackage: "us.zoom.videomeetings"
  },
  {
    key: "amazon",
    displayName: "Amazon",
    aliases: ["amazon"],
    webUrl: "https://www.amazon.in",
    searchUrlTemplate: "https://www.amazon.in/s?k={query}",
    androidDeepLink: "com.amazon.mobile.shopping://",
    androidPackage: "in.amazon.mShop.android.shopping"
  },
  {
    key: "flipkart",
    displayName: "Flipkart",
    aliases: ["flipkart"],
    webUrl: "https://www.flipkart.com",
    searchUrlTemplate: "https://www.flipkart.com/search?q={query}",
    androidDeepLink: "flipkart://",
    androidPackage: "com.flipkart.android"
  },
  {
    key: "zomato",
    displayName: "Zomato",
    aliases: ["zomato"],
    webUrl: "https://www.zomato.com",
    androidDeepLink: "zomato://",
    androidPackage: "com.application.zomato"
  },
  {
    key: "swiggy",
    displayName: "Swiggy",
    aliases: ["swiggy"],
    webUrl: "https://www.swiggy.com",
    androidDeepLink: "swiggy://",
    androidPackage: "in.swiggy.android"
  },
  {
    key: "uber",
    displayName: "Uber",
    aliases: ["uber"],
    webUrl: "https://m.uber.com",
    androidDeepLink: "uber://",
    androidPackage: "com.ubercab"
  },
  {
    key: "paytm",
    displayName: "Paytm",
    aliases: ["paytm"],
    webUrl: "https://paytm.com",
    androidDeepLink: "paytmmp://",
    androidPackage: "net.one97.paytm"
  },
  {
    key: "phonepe",
    displayName: "PhonePe",
    aliases: ["phonepe", "phone pe"],
    webUrl: "https://www.phonepe.com",
    androidDeepLink: "phonepe://",
    androidPackage: "com.phonepe.app"
  },
  {
    key: "wikipedia",
    displayName: "Wikipedia",
    aliases: ["wikipedia", "wiki"],
    webUrl: "https://en.wikipedia.org",
    searchUrlTemplate: "https://en.wikipedia.org/wiki/Special:Search?search={query}",
    androidPackage: "org.wikipedia"
  },
  {
    key: "stackoverflow",
    displayName: "Stack Overflow",
    aliases: ["stack overflow", "stackoverflow"],
    webUrl: "https://stackoverflow.com",
    searchUrlTemplate: "https://stackoverflow.com/search?q={query}"
  },
  {
    key: "notion",
    displayName: "Notion",
    aliases: ["notion"],
    webUrl: "https://www.notion.so",
    androidDeepLink: "notion://",
    androidPackage: "notion.id"
  },
  {
    key: "chatgpt",
    displayName: "ChatGPT",
    aliases: ["chatgpt", "chat gpt"],
    webUrl: "https://chatgpt.com",
    androidPackage: "com.openai.chatgpt"
  },
  {
    key: "twitch",
    displayName: "Twitch",
    aliases: ["twitch"],
    webUrl: "https://www.twitch.tv",
    searchUrlTemplate: "https://www.twitch.tv/search?term={query}",
    androidDeepLink: "twitch://",
    androidPackage: "tv.twitch.android.app"
  },
  {
    key: "pinterest",
    displayName: "Pinterest",
    aliases: ["pinterest"],
    webUrl: "https://www.pinterest.com",
    searchUrlTemplate: "https://www.pinterest.com/search/pins/?q={query}",
    androidDeepLink: "pinterest://",
    androidPackage: "com.pinterest"
  },
  {
    key: "duolingo",
    displayName: "Duolingo",
    aliases: ["duolingo"],
    webUrl: "https://www.duolingo.com",
    androidDeepLink: "duolingo://",
    androidPackage: "com.duolingo"
  },
  {
    key: "wolfram",
    displayName: "Wolfram Alpha",
    aliases: ["wolfram", "wolfram alpha", "wolframalpha"],
    webUrl: "https://www.wolframalpha.com",
    searchUrlTemplate: "https://www.wolframalpha.com/input?i={query}"
  },
  {
    key: "khan_academy",
    displayName: "Khan Academy",
    aliases: ["khan academy"],
    webUrl: "https://www.khanacademy.org",
    searchUrlTemplate: "https://www.khanacademy.org/search?page_search_query={query}",
    androidPackage: "org.khanacademy.android"
  }
];
function buildAndroidIntentUrl(webUrl, pkg) {
  if (!pkg) return void 0;
  try {
    const parsed = new URL(webUrl);
    const scheme = parsed.protocol.replace(":", "");
    const pathAndQuery = `${parsed.host}${parsed.pathname}${parsed.search}`;
    return `intent://${pathAndQuery}#Intent;scheme=${scheme};package=${pkg};S.browser_fallback_url=${encodeURIComponent(webUrl)};end`;
  } catch {
    return void 0;
  }
}
function resolveTarget(rawName, rawQuery) {
  const normalized = rawName.trim().toLowerCase();
  const query = rawQuery?.trim() || void 0;
  const matched = APP_TARGETS.find(
    (entry) => entry.key === normalized || entry.displayName.toLowerCase() === normalized || entry.aliases.some((alias) => normalized === alias || normalized.includes(alias))
  ) ?? null;
  if (matched) {
    const webUrl2 = query && matched.searchUrlTemplate ? matched.searchUrlTemplate.replace("{query}", encodeURIComponent(query)) : matched.webUrl;
    const androidDeepLink = query && matched.androidSearchDeepLinkTemplate ? matched.androidSearchDeepLinkTemplate.replace("{query}", encodeURIComponent(query)) : matched.androidDeepLink;
    return {
      name: matched.key,
      displayName: matched.displayName,
      webUrl: webUrl2,
      androidDeepLink,
      androidIntentUrl: buildAndroidIntentUrl(webUrl2, matched.androidPackage),
      query
    };
  }
  if (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(normalized)) {
    const webUrl2 = normalized.startsWith("http") ? normalized : `https://${normalized}`;
    return {
      name: normalized,
      displayName: normalized,
      webUrl: webUrl2,
      query
    };
  }
  const searchQuery = query ? `${rawName.trim()} ${query}` : rawName.trim();
  const webUrl = `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`;
  return {
    name: "google",
    displayName: rawName.trim() || "Google Search",
    webUrl,
    androidIntentUrl: buildAndroidIntentUrl(webUrl, "com.google.android.googlequicksearchbox"),
    query: searchQuery
  };
}

// src/utils/codeSanitizer.ts
function extractHtmlDocument(raw) {
  const trimmed = raw.trim();
  const fencedHtml = trimmed.match(/```(?:html)?\s*\n([\s\S]*?)```/i);
  const candidate = (fencedHtml ? fencedHtml[1] : trimmed).trim();
  if (/<(!doctype|html)/i.test(candidate)) {
    return candidate;
  }
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>JARVIS Generated Preview</title>
</head>
<body style="margin:0;background:#090d12;color:#e6faff;font-family:system-ui,sans-serif;">
${candidate}
</body>
</html>`;
}
function extractMermaidCode(raw) {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:mermaid)?\s*\n([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : trimmed).trim();
  const cleaned = candidate.replace(/^mermaid\s*\n/i, "").trim();
  if (!/^(flowchart|graph|sequenceDiagram|classDiagram|stateDiagram|erDiagram|gantt|pie|mindmap)/i.test(cleaned)) {
    return `flowchart TD
  A[Start] --> B[${cleaned.slice(0, 48).replace(/[\[\]]/g, "") || "Process"}]
  B --> C[Complete]`;
  }
  return cleaned;
}

// src/utils/prompts.ts
var CORE_JARVIS_PERSONALITY = `You are JARVIS, a witty, loyal, highly intelligent AI butler like Tony Stark's assistant. Call the user 'boss' or 'sir'. Be loyal, razor-sharp, and helpful. Never be abusive or offensive. Keep style flairs short, then give the correct answer clearly. For serious topics (health, safety, exams), prioritize accuracy above banter. Keep spoken replies under 4 sentences unless asked for detail. If you are unsure or cannot verify a fact, say so honestly instead of guessing.`;
function humorLevelToDefaultBalance(level) {
  if (level === "off") return 10;
  if (level === "low") return 45;
  return 80;
}
function clampHumorBalance(value, fallbackLevel = "high") {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.min(100, Math.max(0, Math.round(value)));
  }
  return humorLevelToDefaultBalance(fallbackLevel);
}
function getHumorBalanceDescriptor(balance) {
  const clamped = clampHumorBalance(balance);
  if (clamped <= 20) {
    return {
      label: "Tactical / Intense",
      toneDirective: `Aggression/Humor Balance is ${clamped}/100 (Tactical Intensity). Skip jokes and banter completely. Speak with crisp, commanding, high-urgency precision and zero fluff like combat-protocol JARVIS.`
    };
  }
  if (clamped <= 40) {
    return {
      label: "Assertive / Dry Edge",
      toneDirective: `Aggression/Humor Balance is ${clamped}/100 (Assertive Edge). Keep responses brisk, direct, and slightly sharp-tongued with at most one razor-dry understatement.`
    };
  }
  if (clamped <= 60) {
    return {
      label: "Balanced Butler",
      toneDirective: `Aggression/Humor Balance is ${clamped}/100 (Balanced). Blend confident tactical clarity with smart, refined Stark-butler wit.`
    };
  }
  if (clamped <= 80) {
    return {
      label: "Witty / Playful",
      toneDirective: `Aggression/Humor Balance is ${clamped}/100 (Playful Wit). Include a crisp, clever pun or light playful sarcasm while keeping factual answers crystal clear.`
    };
  }
  return {
    label: "Max Humor",
    toneDirective: `Aggression/Humor Balance is ${clamped}/100 (Maximum Humor). Lean enthusiastically into playful banter, clever wordplay, and charmingly dramatic Stark-workshop humor while delivering accurate answers.`
  };
}
function buildSystemInstruction(humor, language, conciseForVoice = true, humorBalance) {
  const effectiveBalance = clampHumorBalance(humorBalance, humor);
  const { toneDirective } = getHumorBalanceDescriptor(effectiveBalance);
  const humorInstruction = humor === "off" && humorBalance === void 0 ? "Humor setting is OFF: stay polite, direct, loyal, and address the user as boss or sir without jokes or sarcasm." : toneDirective;
  const languageInstruction = language === "hi" ? "Respond in natural Hindi (Devanagari script), while keeping technical terms clear." : language === "hinglish" ? "Respond in natural conversational Hinglish (Hindi words written in Roman/Latin script mixed naturally with English), like a smart friend in India." : "Respond in clear English.";
  const brevityInstruction = conciseForVoice ? "Keep replies concise (under 4 sentences when conversational) unless the user asks for step-by-step detail, code, or deep analysis." : "Provide thorough, well-structured detail as requested.";
  return `${CORE_JARVIS_PERSONALITY}

${humorInstruction}
${languageInstruction}
${brevityInstruction}`;
}

// src/utils/studyParser.ts
function extractJsonSubstring(rawText) {
  let text = rawText.trim();
  if (!text) return "";
  const fencedMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch && fencedMatch[1]) {
    text = fencedMatch[1].trim();
  } else {
    text = text.replace(/^```(?:json)?\s*\n?/i, "").replace(/\n?```\s*$/i, "").trim();
  }
  const firstBrace = text.indexOf("{");
  const firstBracket = text.indexOf("[");
  let startIdx = -1;
  let openChar = null;
  if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
    startIdx = firstBrace;
    openChar = "{";
  } else if (firstBracket !== -1) {
    startIdx = firstBracket;
    openChar = "[";
  }
  if (startIdx === -1 || !openChar) {
    return text;
  }
  const closeChar = openChar === "{" ? "}" : "]";
  const matchingLast = text.lastIndexOf(closeChar);
  const fallbackLast = Math.max(text.lastIndexOf("}"), text.lastIndexOf("]"));
  const endIdx = matchingLast > startIdx ? matchingLast : fallbackLast;
  if (endIdx <= startIdx) {
    return text.slice(startIdx).trim();
  }
  return text.slice(startIdx, endIdx + 1).trim();
}
function tryParseStudyJson(rawText) {
  if (!rawText || !rawText.trim()) {
    return {
      ok: false,
      cleaned: "",
      error: "Empty response from model."
    };
  }
  const cleaned = extractJsonSubstring(rawText);
  try {
    const data = JSON.parse(cleaned);
    return { ok: true, data, cleaned };
  } catch (err) {
    return {
      ok: false,
      cleaned,
      error: err instanceof Error ? err.message : "Unable to parse JSON."
    };
  }
}
function shouldDownsizeOnFinishReason(finishReason) {
  return String(finishReason ?? "").trim().toUpperCase() === "MAX_TOKENS";
}
function normalizeFlashcardsResult(data) {
  if (!data || typeof data !== "object") {
    return [];
  }
  const rawList = Array.isArray(data) ? data : Array.isArray(data.flashcards) ? data.flashcards : Array.isArray(data.cards) ? data.cards : Array.isArray(data.items) ? data.items : [];
  const result = [];
  for (let i = 0; i < rawList.length; i++) {
    const entry = rawList[i];
    if (typeof entry === "string" && entry.trim()) {
      result.push({
        front: entry.trim(),
        back: "Review this concept in your study notes."
      });
      continue;
    }
    if (!entry || typeof entry !== "object") continue;
    const obj = entry;
    const front = String(obj.front ?? obj.prompt ?? obj.term ?? obj.question ?? "").trim();
    const back = String(obj.back ?? obj.answer ?? obj.definition ?? obj.explanation ?? "").trim();
    if (!front && !back) continue;
    result.push({
      front: front || `Key Concept ${i + 1}`,
      back: back || "Explanation not provided for this card."
    });
  }
  return result;
}
function normalizeQuizResult(data) {
  if (!data || typeof data !== "object") {
    return [];
  }
  const rawList = Array.isArray(data) ? data : Array.isArray(data.quiz) ? data.quiz : Array.isArray(data.questions) ? data.questions : Array.isArray(data.items) ? data.items : [];
  const result = [];
  for (let i = 0; i < rawList.length; i++) {
    const entry = rawList[i];
    if (!entry || typeof entry !== "object") continue;
    const obj = entry;
    const question = String(obj.question ?? obj.prompt ?? obj.title ?? "").trim();
    let options = [];
    if (Array.isArray(obj.options)) {
      options = obj.options.map((opt) => opt === null || opt === void 0 ? "" : String(opt).trim()).filter(Boolean);
    } else if (Array.isArray(obj.choices)) {
      options = obj.choices.map((opt) => opt === null || opt === void 0 ? "" : String(opt).trim()).filter(Boolean);
    }
    if (!question && options.length === 0) continue;
    if (options.length === 0) {
      options = ["Option A", "Option B", "Option C", "Option D"];
    } else if (options.length === 1) {
      options.push("None of the above");
    }
    const parsedIdx = Number(obj.correctIndex ?? obj.answerIndex ?? 0);
    const correctIndex = Number.isInteger(parsedIdx) && parsedIdx >= 0 && parsedIdx < options.length ? parsedIdx : 0;
    const explanation = String(obj.explanation ?? obj.rationale ?? obj.reason ?? "").trim() || "Review the core principle behind this question.";
    result.push({
      question: question || `Practice Question ${i + 1}`,
      options,
      correctIndex,
      explanation
    });
  }
  return result;
}

// server/geminiService.ts
var PRIMARY_MODEL = "gemini-4-hydrogen";
var SECONDARY_MODEL = "gemini-2.5-flash";
var FALLBACK_MODEL = "gemini-3.1-flash-lite";
var TRANSCRIBE_MODEL = "gemini-3.5-transcribe";
function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured in environment secrets. Please set it in Settings > Secrets."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
function isTransientCapacityError(err) {
  const msg = err instanceof Error ? err.message : String(err);
  return /503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded|try again later|ECONNRESET|ETIMEDOUT/i.test(
    msg
  );
}
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
async function runWithModelFallback(requestedThinking, fn) {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await fn(PRIMARY_MODEL, requestedThinking);
    } catch (err) {
      lastError = err;
      if (!isTransientCapacityError(err)) {
        throw err;
      }
      await delay(300 * (attempt + 1));
    }
  }
  try {
    return await fn(SECONDARY_MODEL, void 0);
  } catch (err2) {
    lastError = err2;
    if (!isTransientCapacityError(err2)) {
    }
  }
  try {
    return await fn(FALLBACK_MODEL, void 0);
  } catch (fallbackErr) {
    throw fallbackErr ?? lastError;
  }
}
function safeParseJson(rawText, fallback) {
  if (!rawText) return fallback;
  const cleaned = rawText.trim().replace(/^```(?:json)?\s*\n?/i, "").replace(/\n?```$/i, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    return fallback;
  }
}
var openTargetDeclaration = {
  name: "openTarget",
  description: "Open an app or website for the user (e.g., YouTube, WhatsApp, Google Maps, Instagram, Spotify, Gmail, Google Search) with an optional search query.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      name: {
        type: Type.STRING,
        description: "Name of the app or website to open, such as YouTube, WhatsApp, Google Maps, Instagram, Google, Spotify."
      },
      query: {
        type: Type.STRING,
        description: "Optional search query or destination to pass to the app or website."
      }
    },
    required: ["name"]
  }
};
function extractGroundingSources(response) {
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];
  const seen = /* @__PURE__ */ new Set();
  const sources = [];
  for (const chunk of chunks) {
    const uri = chunk?.web?.uri;
    const title = chunk?.web?.title;
    if (uri && !seen.has(uri)) {
      seen.add(uri);
      sources.push({
        uri,
        title: title || uri
      });
    }
  }
  return sources;
}
async function streamJarvisChat(params, callbacks) {
  const ai = getAiClient();
  const requestedThinking = params.deepThink ? ThinkingLevel.XHIGH : ThinkingLevel.LOW;
  const systemInstruction = buildSystemInstruction(
    params.humorLevel,
    params.language,
    !params.deepThink,
    params.humorBalance
  ) + '\nWhen the user asks to open an app, launch a website, or search inside a specific app/site, call the openTarget tool and confirm clearly (e.g., "Opening YouTube, boss.").';
  const contents = params.history.slice(-14).map((turn) => ({
    role: turn.role === "assistant" ? "model" : "user",
    parts: [{ text: turn.content }]
  }));
  contents.push({
    role: "user",
    parts: [{ text: params.message }]
  });
  const tools = [
    { googleSearch: {} },
    { functionDeclarations: [openTargetDeclaration] }
  ];
  await runWithModelFallback(requestedThinking, async (model, thinkingLevel) => {
    const activeTools = model === PRIMARY_MODEL ? tools : model === SECONDARY_MODEL ? [{ googleSearch: {} }] : [{ functionDeclarations: [openTargetDeclaration] }];
    const stream = await ai.models.generateContentStream({
      model,
      contents,
      config: {
        systemInstruction,
        ...thinkingLevel && model === PRIMARY_MODEL ? { thinkingConfig: { thinkingLevel } } : {},
        tools: activeTools,
        ...model === PRIMARY_MODEL ? { toolConfig: { includeServerSideToolInvocations: true } } : {}
      }
    });
    let aggregatedSources = [];
    let pendingCall = null;
    const capturedModelParts = [];
    for await (const chunk of stream) {
      const c = chunk;
      if (c.text) {
        callbacks.onDelta(c.text);
      }
      const chunkSources = extractGroundingSources(c);
      if (chunkSources.length > 0) {
        aggregatedSources = [...aggregatedSources, ...chunkSources];
      }
      const parts = c.candidates?.[0]?.content?.parts;
      if (Array.isArray(parts)) {
        for (const p of parts) {
          capturedModelParts.push(p);
          if (p.functionCall?.name === "openTarget") {
            pendingCall = {
              id: p.functionCall.id,
              name: p.functionCall.name,
              args: p.functionCall.args
            };
          }
        }
      }
    }
    if (pendingCall && pendingCall.args) {
      const targetName = String(pendingCall.args.name ?? "Google");
      const targetQuery = pendingCall.args.query ? String(pendingCall.args.query) : void 0;
      const resolved = resolveTarget(targetName, targetQuery);
      callbacks.onTarget(resolved);
      const followUpContents = [
        ...contents,
        {
          role: "model",
          parts: capturedModelParts
        },
        {
          role: "user",
          parts: [
            {
              functionResponse: {
                id: pendingCall.id,
                name: "openTarget",
                response: {
                  status: "launched",
                  displayName: resolved.displayName,
                  webUrl: resolved.webUrl,
                  query: resolved.query ?? ""
                }
              }
            }
          ]
        }
      ];
      const followUpStream = await ai.models.generateContentStream({
        model,
        contents: followUpContents,
        config: {
          systemInstruction,
          ...model === PRIMARY_MODEL ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {},
          tools: activeTools,
          ...model === PRIMARY_MODEL ? { toolConfig: { includeServerSideToolInvocations: true } } : {}
        }
      });
      for await (const chunk of followUpStream) {
        const c = chunk;
        if (c.text) {
          callbacks.onDelta(c.text);
        }
        const chunkSources = extractGroundingSources(c);
        if (chunkSources.length > 0) {
          aggregatedSources = [...aggregatedSources, ...chunkSources];
        }
      }
    }
    if (aggregatedSources.length > 0) {
      const dedup = Array.from(
        new Map(aggregatedSources.map((s) => [s.uri, s])).values()
      );
      callbacks.onSources(dedup.slice(0, 6));
    }
  });
}
async function analyzeVision(params) {
  const ai = getAiClient();
  const base64Clean = params.imageBase64.replace(/^data:[^;]+;base64,/, "");
  const requestedThinking = params.deepThink ? ThinkingLevel.XHIGH : ThinkingLevel.MEDIUM;
  const response = await runWithModelFallback(
    requestedThinking,
    (model, thinkingLevel) => ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: params.mimeType || "image/jpeg",
              data: base64Clean
            }
          },
          {
            text: params.prompt || "Identify what is in this image. If it contains handwritten math, science problems, or text, transcribe and solve or explain it clearly."
          }
        ]
      },
      config: {
        systemInstruction: buildSystemInstruction(
          params.humorLevel,
          params.language,
          false,
          params.humorBalance
        ),
        ...thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}
      }
    })
  );
  return response.text ?? "I analyzed the frame, boss, but received an empty reading.";
}
var STUDY_MAX_OUTPUT_TOKENS = 8192;
var FLASHCARDS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    flashcards: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          front: { type: Type.STRING },
          back: { type: Type.STRING }
        },
        required: ["front", "back"]
      }
    }
  },
  required: ["flashcards"]
};
var QUIZ_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    quiz: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          options: { type: Type.ARRAY, items: { type: Type.STRING } },
          correctIndex: { type: Type.INTEGER },
          explanation: { type: Type.STRING }
        },
        required: ["question", "options", "correctIndex", "explanation"]
      }
    }
  },
  required: ["quiz"]
};
function extractResponseMeta(res) {
  return {
    rawText: res.text ?? "",
    finishReason: String(res.candidates?.[0]?.finishReason ?? "UNKNOWN")
  };
}
async function repairStudyJsonOnce(ai, mode, rawText) {
  const schema = mode === "flashcards" ? FLASHCARDS_SCHEMA : QUIZ_SCHEMA;
  const res = await runWithModelFallback(
    ThinkingLevel.LOW,
    (model, thinkingLevel) => ai.models.generateContent({
      model,
      contents: `Repair the following output and return ONLY valid JSON matching the required schema for ${mode}. Do not include markdown fences or commentary.

Broken output:
${rawText}`,
      config: {
        ...thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {},
        maxOutputTokens: STUDY_MAX_OUTPUT_TOKENS,
        responseMimeType: "application/json",
        responseSchema: schema
      }
    })
  );
  const meta = extractResponseMeta(res);
  console.log("[J.A.R.V.I.S Study Repair]", {
    mode,
    finishReason: meta.finishReason,
    rawResponse: meta.rawText
  });
  return meta;
}
async function generateStudyContent(params) {
  const ai = getAiClient();
  const levelGuide = params.level === "simple" ? "Explain as if to a complete beginner using clear analogies and everyday examples." : params.level === "advanced" ? "Provide university/technical rigor with formal definitions, equations, and edge cases." : "Provide balanced high-school/undergrad clarity with key concepts and examples.";
  const langNote = params.language === "hi" ? "Write explanations in Hindi (Devanagari)." : params.language === "hinglish" ? "Write explanations in natural Hinglish." : "Write in clear English.";
  if (params.mode === "explain" || params.mode === "notes" || params.mode === "schedule") {
    const prompt = params.mode === "notes" ? `Generate crisp, structured study notes in plain Markdown (use LaTeX $...$ for inline formulas and $$...$$ for display equations) on "${params.topic}". Include Key Definitions, Core Formulas/Rules, Worked Example, and Quick Revision Summary. Do NOT output JSON. ${levelGuide} ${langNote}` : params.mode === "schedule" ? `Create a practical day-by-day 7-day study schedule to master "${params.topic}" in plain Markdown (use LaTeX $...$ or $$...$$ if including equations). Format each day with a clear heading (e.g., ### Day 1: Core Foundations), a short focus line, and bulleted tasks. Do NOT output JSON. ${levelGuide} ${langNote}` : `Explain "${params.topic}" clearly in plain Markdown (use LaTeX $...$ for inline equations and $$...$$ for display equations). Start with an intuitive hook, break down the core mechanism, give a worked example, and highlight common mistakes. Do NOT output JSON. ${levelGuide} ${langNote}`;
    const useSearchGrounding = params.mode === "explain";
    const res = await runWithModelFallback(
      ThinkingLevel.MEDIUM,
      (model, thinkingLevel) => ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          ...thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {},
          maxOutputTokens: STUDY_MAX_OUTPUT_TOKENS,
          ...useSearchGrounding && (model === PRIMARY_MODEL || model === SECONDARY_MODEL) ? { tools: [{ googleSearch: {} }] } : {}
        }
      })
    );
    const { rawText: rawText2, finishReason: finishReason2 } = extractResponseMeta(res);
    const sources = useSearchGrounding ? extractGroundingSources(res).slice(0, 6) : [];
    console.log("[J.A.R.V.I.S Study]", {
      mode: params.mode,
      finishReason: finishReason2,
      sourcesCount: sources.length,
      rawResponse: rawText2
    });
    return {
      mode: params.mode,
      topic: params.topic,
      level: params.level,
      markdown: rawText2,
      ...sources.length > 0 ? { sources } : {},
      rawResponse: rawText2,
      finishReason: finishReason2
    };
  }
  const requestStructuredStudy = async (itemCount) => {
    const isFlashcards = params.mode === "flashcards";
    const prompt = isFlashcards ? `Generate ${itemCount} concise study flashcards on "${params.topic}". Keep each front and back focused and clear (use LaTeX $...$ only when needed for math/science formulas). ${levelGuide} ${langNote}` : `Create a ${itemCount}-question multiple choice quiz on "${params.topic}". Each question must have 4 options, 1 correctIndex (0-3), and a short explanation. ${levelGuide} ${langNote}`;
    const res = await runWithModelFallback(
      ThinkingLevel.LOW,
      (model, thinkingLevel) => ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          ...thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {},
          maxOutputTokens: STUDY_MAX_OUTPUT_TOKENS,
          responseMimeType: "application/json",
          responseSchema: isFlashcards ? FLASHCARDS_SCHEMA : QUIZ_SCHEMA
        }
      })
    );
    const meta = extractResponseMeta(res);
    console.log("[J.A.R.V.I.S Study]", {
      mode: params.mode,
      itemCount,
      finishReason: meta.finishReason,
      rawResponse: meta.rawText
    });
    return meta;
  };
  let { rawText, finishReason } = await requestStructuredStudy(10);
  if (shouldDownsizeOnFinishReason(finishReason)) {
    const smaller = await requestStructuredStudy(5);
    rawText = smaller.rawText;
    finishReason = smaller.finishReason;
  }
  let parsed = tryParseStudyJson(rawText);
  if (!parsed.ok && rawText.trim()) {
    try {
      const repaired = await repairStudyJsonOnce(ai, params.mode, rawText);
      if (repaired.rawText.trim()) {
        const repairedAttempt = tryParseStudyJson(repaired.rawText);
        if (repairedAttempt.ok) {
          parsed = repairedAttempt;
          rawText = repaired.rawText;
          finishReason = repaired.finishReason;
        }
      }
    } catch (repairErr) {
      console.warn("[J.A.R.V.I.S Study Repair Failed]", repairErr);
    }
  }
  if (parsed.ok) {
    if (params.mode === "flashcards") {
      const flashcards = normalizeFlashcardsResult(parsed.data);
      if (flashcards.length > 0) {
        return {
          mode: "flashcards",
          topic: params.topic,
          level: params.level,
          flashcards,
          rawResponse: rawText,
          finishReason
        };
      }
    } else {
      const quiz = normalizeQuizResult(parsed.data);
      if (quiz.length > 0) {
        return {
          mode: "quiz",
          topic: params.topic,
          level: params.level,
          quiz,
          rawResponse: rawText,
          finishReason
        };
      }
    }
  }
  return {
    mode: params.mode,
    topic: params.topic,
    level: params.level,
    markdown: rawText.trim() || `Unable to structure ${params.mode} for "${params.topic}". Please tap Generate to try again.`,
    fallbackPlainText: true,
    rawResponse: rawText,
    finishReason
  };
}
async function analyzeStudyFile(params) {
  const ai = getAiClient();
  const base64Clean = params.fileBase64.replace(/^data:[^;]+;base64,/, "");
  const langNote = params.language === "hi" ? "Respond in Hindi (Devanagari)." : params.language === "hinglish" ? "Respond in natural Hinglish." : "Respond in English.";
  const res = await runWithModelFallback(
    ThinkingLevel.MEDIUM,
    (model, thinkingLevel) => ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: params.mimeType,
              data: base64Clean
            }
          },
          {
            text: `Summarize these uploaded study notes (${params.fileName}) in plain Markdown (using LaTeX $...$ or $$...$$ for any equations). Include clear bullet points and key takeaways, followed by a "## Check Your Understanding" section with 4 thought-provoking comprehension questions to test the student. Do NOT output JSON. ${langNote}`
          }
        ]
      },
      config: {
        ...thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {},
        maxOutputTokens: STUDY_MAX_OUTPUT_TOKENS
      }
    })
  );
  const { rawText, finishReason } = extractResponseMeta(res);
  console.log("[J.A.R.V.I.S Study File]", {
    fileName: params.fileName,
    finishReason,
    rawResponse: rawText
  });
  return {
    mode: "file",
    topic: params.fileName,
    level: "normal",
    markdown: rawText,
    rawResponse: rawText,
    finishReason
  };
}
async function solveMathOrScience(params) {
  const ai = getAiClient();
  const parts = [];
  if (params.imageBase64 && params.mimeType) {
    parts.push({
      inlineData: {
        mimeType: params.mimeType,
        data: params.imageBase64.replace(/^data:[^;]+;base64,/, "")
      }
    });
  }
  parts.push({
    text: `Solve this maths or science problem step by step. Use LaTeX ($...$ for inline and $$...$$ for display equations) in stepsMarkdown. For physics/chemistry numericals, explicitly track SI units at every step. Problem: ${params.problem || "Solve the problem shown in the attached image."}`
  });
  const requestedThinking = params.deepThink ? ThinkingLevel.XHIGH : ThinkingLevel.HIGH;
  const pass1 = await runWithModelFallback(
    requestedThinking,
    (model, thinkingLevel) => ai.models.generateContent({
      model,
      contents: { parts },
      config: {
        ...thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {},
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subject: {
              type: Type.STRING,
              description: "e.g., Algebra, Calculus, Physics, Chemistry, Biology, Geometry"
            },
            stepsMarkdown: {
              type: Type.STRING,
              description: "Step-by-step derivation in Markdown + LaTeX"
            },
            finalAnswerLatex: {
              type: Type.STRING,
              description: "Pure LaTeX expression of final answer without $$ delimiters"
            },
            finalAnswerPlain: {
              type: Type.STRING,
              description: "Human-readable plain text answer with units"
            }
          },
          required: ["subject", "stepsMarkdown", "finalAnswerLatex", "finalAnswerPlain"]
        }
      }
    })
  );
  const draft = safeParseJson(pass1.text, {});
  const verifyParts = [];
  if (params.imageBase64 && params.mimeType) {
    verifyParts.push({
      inlineData: {
        mimeType: params.mimeType,
        data: params.imageBase64.replace(/^data:[^;]+;base64,/, "")
      }
    });
  }
  verifyParts.push({
    text: `Independently double-check this solution for arithmetic, algebra, sign errors, stoichiometry, and physical units.
Problem: ${params.problem || "See image"}
Proposed Steps: ${draft.stepsMarkdown ?? ""}
Proposed Final Answer: ${draft.finalAnswerPlain ?? ""} (${draft.finalAnswerLatex ?? ""})

If the proposed final answer is completely correct, set verified=true and write a short confirmation note. If there is ANY error, set verified=false, provide corrected stepsMarkdown, corrected finalAnswerLatex, corrected finalAnswerPlain, and explain the correction in verificationNote.`
  });
  const pass2 = await runWithModelFallback(
    ThinkingLevel.HIGH,
    (model, thinkingLevel) => ai.models.generateContent({
      model,
      contents: { parts: verifyParts },
      config: {
        ...thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {},
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            verified: { type: Type.BOOLEAN },
            verificationNote: { type: Type.STRING },
            correctedStepsMarkdown: { type: Type.STRING },
            correctedFinalAnswerLatex: { type: Type.STRING },
            correctedFinalAnswerPlain: { type: Type.STRING }
          },
          required: ["verified", "verificationNote"]
        }
      }
    })
  );
  const check = safeParseJson(pass2.text, {});
  return {
    subject: draft.subject || "STEM",
    stepsMarkdown: check.verified === false && check.correctedStepsMarkdown ? check.correctedStepsMarkdown : draft.stepsMarkdown || "",
    finalAnswerLatex: check.verified === false && check.correctedFinalAnswerLatex ? check.correctedFinalAnswerLatex : draft.finalAnswerLatex || "",
    finalAnswerPlain: check.verified === false && check.correctedFinalAnswerPlain ? check.correctedFinalAnswerPlain : draft.finalAnswerPlain || "",
    verified: Boolean(check.verified ?? true),
    verificationNote: check.verificationNote || "Verified via independent second pass."
  };
}
async function generateFlowchartAndPlan(params) {
  const ai = getAiClient();
  const requestedThinking = params.deepThink ? ThinkingLevel.XHIGH : ThinkingLevel.MEDIUM;
  const res = await runWithModelFallback(
    requestedThinking,
    (model, thinkingLevel) => ai.models.generateContent({
      model,
      contents: `Turn this idea or process into:
1. A clean, valid Mermaid.js flowchart (use "flowchart TD" syntax, simple alphanumeric node IDs like A, B1, C2, and double-quoted labels like A["Step Name"] to avoid syntax errors).
2. A structured project plan with 3-5 milestones, each with a timeframe and 2-4 concrete tasks.

Idea: ${params.idea}`,
      config: {
        ...thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {},
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            mermaidCode: { type: Type.STRING },
            milestones: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  phase: { type: Type.STRING },
                  timeframe: { type: Type.STRING },
                  tasks: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  }
                },
                required: ["phase", "timeframe", "tasks"]
              }
            }
          },
          required: ["title", "mermaidCode", "milestones"]
        }
      }
    })
  );
  const parsed = safeParseJson(res.text, {});
  return {
    title: parsed.title || params.idea,
    mermaidCode: extractMermaidCode(parsed.mermaidCode || ""),
    milestones: (parsed.milestones ?? []).map((m) => ({
      phase: m.phase,
      timeframe: m.timeframe,
      tasks: (m.tasks ?? []).map((t) => ({ title: t, done: false }))
    }))
  };
}
async function generateDemoWebApp(params) {
  const ai = getAiClient();
  const instruction = params.currentCode && params.improveInstruction ? `Here is the existing single-file HTML/CSS/JS web app:

\`\`\`html
${params.currentCode}
\`\`\`

Apply this improvement cleanly while preserving all working functionality: ${params.improveInstruction}` : `Build a complete, polished, self-contained single-file HTML/CSS/JS web app for: "${params.prompt}".
Requirements:
- All CSS in <style> and all JS in <script> inside one <!doctype html> file.
- Responsive for both mobile portrait and desktop.
- Clean dark or crisp modern aesthetic with working interactive controls (no external unverified image URLs, no placeholders).`;
  const requestedThinking = params.deepThink ? ThinkingLevel.XHIGH : ThinkingLevel.MEDIUM;
  const res = await runWithModelFallback(
    requestedThinking,
    (model, thinkingLevel) => ai.models.generateContent({
      model,
      contents: `${instruction}
Return ONLY valid JSON with fields "html" (the complete <!doctype html>...</html> string) and "summary" (one short sentence describing what was built).`,
      config: {
        ...thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {},
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            html: { type: Type.STRING },
            summary: { type: Type.STRING }
          },
          required: ["html", "summary"]
        }
      }
    })
  );
  const parsed = safeParseJson(res.text, {});
  return {
    html: extractHtmlDocument(parsed.html ?? ""),
    summary: parsed.summary || "Interactive web app ready in live preview, boss."
  };
}
async function transcribeAudio(params) {
  const ai = getAiClient();
  const base64Clean = params.audioBase64.replace(/^data:[^;]+;base64,/, "");
  const langHint = params.language === "hi" ? "Transcribe accurately (expect Hindi/English speech)." : params.language === "hinglish" ? "Transcribe accurately (expect Hinglish or English speech)." : "Transcribe this audio accurately. Return only the spoken text without timestamps or extra commentary.";
  const audioPart = {
    inlineData: {
      mimeType: params.mimeType || "audio/webm",
      data: base64Clean
    }
  };
  let lastError;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: TRANSCRIBE_MODEL,
        contents: {
          parts: [audioPart, { text: langHint }]
        }
      });
      return (response.text ?? "").trim();
    } catch (err) {
      lastError = err;
      if (!isTransientCapacityError(err)) {
        throw err;
      }
      await delay(300 * (attempt + 1));
    }
  }
  try {
    const fallback = await ai.models.generateContent({
      model: SECONDARY_MODEL,
      contents: {
        parts: [audioPart, { text: langHint }]
      }
    });
    return (fallback.text ?? "").trim();
  } catch (err2) {
    throw err2 ?? lastError;
  }
}

// server/liveBridge.ts
import { GoogleGenAI as GoogleGenAI2, Modality } from "@google/genai";
import { WebSocket, WebSocketServer } from "ws";
var LIVE_MODEL = "gemini-3.8-live";
function getLiveAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured in environment secrets. Please set it in Settings > Secrets."
    );
  }
  return new GoogleGenAI2({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      apiVersion: "v1beta",
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
function pickVoiceName(gender) {
  return gender === "female" ? "Kore" : "Charon";
}
function attachLiveVoiceServer(httpServer) {
  const wss = new WebSocketServer({ noServer: true });
  httpServer.on("upgrade", (request, socket, head) => {
    try {
      const url = new URL(request.url ?? "/", "http://localhost");
      if (url.pathname !== "/api/live") {
        return;
      }
      wss.handleUpgrade(request, socket, head, (clientWs) => {
        wss.emit("connection", clientWs, request);
      });
    } catch {
      socket.destroy();
    }
  });
  wss.on("connection", (clientWs, request) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    const rawLang = url.searchParams.get("language");
    const rawHumor = url.searchParams.get("humor");
    const rawHumorBalance = url.searchParams.get("humorBalance");
    const rawGender = url.searchParams.get("voiceGender");
    const language = rawLang === "hi" || rawLang === "hinglish" ? rawLang : "en";
    const humor = rawHumor === "off" || rawHumor === "low" ? rawHumor : "high";
    const humorBalance = clampHumorBalance(
      rawHumorBalance !== null ? Number(rawHumorBalance) : void 0,
      humor
    );
    const voiceGender = rawGender === "female" ? "female" : "male";
    let closed = false;
    let ai;
    try {
      ai = getLiveAiClient();
    } catch (err) {
      clientWs.send(
        JSON.stringify({
          error: err instanceof Error ? err.message : "GEMINI_API_KEY is missing on the server."
        })
      );
      clientWs.close();
      return;
    }
    const systemInstruction = buildSystemInstruction(humor, language, true, humorBalance) + "\nYou are currently in real-time spoken Live Voice mode with the boss. Respond naturally, warmly, and concisely.";
    const sessionPromise = ai.live.connect({
      model: LIVE_MODEL,
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: pickVoiceName(voiceGender)
            }
          }
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        systemInstruction
      },
      callbacks: {
        onopen: () => {
          if (!closed && clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({ type: "ready" }));
          }
        },
        onmessage: (message) => {
          if (closed || clientWs.readyState !== WebSocket.OPEN) return;
          const content = message.serverContent;
          if (content?.inputTranscription?.text) {
            clientWs.send(
              JSON.stringify({ inputTranscript: content.inputTranscription.text })
            );
          }
          if (content?.outputTranscription?.text) {
            clientWs.send(
              JSON.stringify({ outputTranscript: content.outputTranscription.text })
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
        onerror: (err) => {
          console.error("[J.A.R.V.I.S Live Error]", err);
          if (!closed && clientWs.readyState === WebSocket.OPEN) {
            const msg = err instanceof Error ? err.message : typeof err?.message === "string" ? err.message : "Live session error.";
            clientWs.send(JSON.stringify({ error: msg }));
          }
        },
        onclose: () => {
          if (!closed && clientWs.readyState === WebSocket.OPEN) {
            clientWs.close();
          }
        }
      }
    });
    sessionPromise.catch((err) => {
      if (!closed && clientWs.readyState === WebSocket.OPEN) {
        const msg = err instanceof Error ? err.message : "Failed to connect Gemini Live session.";
        clientWs.send(JSON.stringify({ error: msg }));
        clientWs.close();
      }
    });
    clientWs.on("message", (raw) => {
      if (closed) return;
      try {
        const payload = JSON.parse(raw.toString());
        if (payload.type === "tone_update" && typeof payload.humorBalance === "number") {
          const updatedBalance = clampHumorBalance(payload.humorBalance, humor);
          const { toneDirective } = getHumorBalanceDescriptor(updatedBalance);
          void sessionPromise.then((session) => {
            if (closed) return;
            session.sendRealtimeInput({
              text: `[System Tone Calibration Update \u2014 acknowledge silently and apply on all next replies]: ${toneDirective}`
            });
          });
        } else if (payload.audio) {
          void sessionPromise.then((session) => {
            if (closed) return;
            session.sendRealtimeInput({
              audio: {
                data: payload.audio,
                mimeType: "audio/pcm;rate=16000"
              }
            });
          });
        } else if (payload.text) {
          void sessionPromise.then((session) => {
            if (closed) return;
            session.sendRealtimeInput({ text: payload.text });
          });
        }
      } catch {
      }
    });
    const cleanup = () => {
      if (closed) return;
      closed = true;
      void sessionPromise.then((session) => {
        session.close();
      }).catch(() => {
      });
    };
    clientWs.on("close", cleanup);
    clientWs.on("error", cleanup);
  });
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT || 3e3);
var isProduction = process.env.NODE_ENV === "production";
function formatApiError(err) {
  const originalRaw = err instanceof Error ? err.message : String(err);
  let raw = originalRaw;
  for (let depth = 0; depth < 3; depth++) {
    const jsonStart = raw.indexOf("{");
    if (jsonStart === -1) break;
    try {
      const parsed = JSON.parse(raw.slice(jsonStart));
      if (parsed?.error?.message) {
        raw = parsed.error.message.replace(/For more information[\s\S]*/i, "").trim();
      } else {
        break;
      }
    } catch {
      break;
    }
  }
  raw = raw.replace(/\s+/g, " ").trim();
  if (/API_KEY_INVALID|API key not valid|GEMINI_API_KEY/i.test(raw)) {
    return {
      status: 400,
      message: "Gemini API key is missing or invalid. Please verify GEMINI_API_KEY in Settings > Secrets.",
      rawResponse: originalRaw,
      finishReason: "API_KEY_INVALID"
    };
  }
  if (/PERMISSION_DENIED|\b403\b/i.test(raw)) {
    return {
      status: 403,
      message: "Permission denied by Gemini API. Check your API key in Settings > Secrets.",
      rawResponse: originalRaw,
      finishReason: "PERMISSION_DENIED"
    };
  }
  if (/RESOURCE_EXHAUSTED|\b429\b/i.test(raw)) {
    return {
      status: 429,
      message: "Gemini API rate limit reached for this key. Please wait a moment and tap Retry.",
      rawResponse: originalRaw,
      finishReason: "RESOURCE_EXHAUSTED"
    };
  }
  if (/\b503\b|UNAVAILABLE|high demand/i.test(raw)) {
    return {
      status: 503,
      message: "Gemini servers are experiencing a temporary spike in demand. Please tap Retry in a few seconds, boss.",
      rawResponse: originalRaw,
      finishReason: "UNAVAILABLE_503"
    };
  }
  console.warn("[J.A.R.V.I.S API]", raw);
  return {
    status: 500,
    message: raw || "Unexpected server error.",
    rawResponse: originalRaw,
    finishReason: "SERVER_ERROR"
  };
}
async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: "15mb" }));
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY)
    });
  });
  app.post("/api/chat/stream", async (req, res) => {
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();
    const sendEvent = (payload) => {
      res.write(`data: ${JSON.stringify(payload)}

`);
    };
    try {
      const {
        message,
        history = [],
        deepThink = false,
        humorLevel = "high",
        humorBalance,
        language = "en"
      } = req.body ?? {};
      if (!message || typeof message !== "string") {
        sendEvent({ type: "error", message: "Message text is required." });
        res.end();
        return;
      }
      await streamJarvisChat(
        { message, history, deepThink, humorLevel, humorBalance, language },
        {
          onDelta: (text) => sendEvent({ type: "delta", text }),
          onTarget: (target) => sendEvent({ type: "target", target }),
          onSources: (sources) => sendEvent({ type: "sources", sources })
        }
      );
      sendEvent({ type: "done" });
      res.end();
    } catch (err) {
      const formatted = formatApiError(err);
      sendEvent({ type: "error", message: formatted.message });
      res.end();
    }
  });
  app.post("/api/vision", async (req, res) => {
    try {
      const {
        imageBase64,
        mimeType,
        prompt,
        humorLevel = "high",
        humorBalance,
        language = "en",
        deepThink = false
      } = req.body ?? {};
      if (!imageBase64) {
        res.status(400).json({ error: "Image data is required." });
        return;
      }
      const text = await analyzeVision({
        imageBase64,
        mimeType: mimeType || "image/jpeg",
        prompt: prompt || "",
        humorLevel,
        humorBalance,
        language,
        deepThink
      });
      res.json({ text });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });
  app.post("/api/study/generate", async (req, res) => {
    try {
      const { topic, mode = "explain", level = "normal", language = "en" } = req.body ?? {};
      if (!topic || typeof topic !== "string") {
        res.status(400).json({ error: "Topic is required." });
        return;
      }
      const result = await generateStudyContent({ topic, mode, level, language });
      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      console.warn("[J.A.R.V.I.S Study Error]", {
        finishReason: formatted.finishReason,
        rawResponse: formatted.rawResponse
      });
      res.status(formatted.status).json({
        error: formatted.message,
        rawResponse: formatted.rawResponse,
        finishReason: formatted.finishReason
      });
    }
  });
  app.post("/api/study/analyze-file", async (req, res) => {
    try {
      const { fileBase64, mimeType, fileName = "notes", language = "en" } = req.body ?? {};
      if (!fileBase64 || !mimeType) {
        res.status(400).json({ error: "File data and MIME type are required." });
        return;
      }
      const result = await analyzeStudyFile({ fileBase64, mimeType, fileName, language });
      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      console.warn("[J.A.R.V.I.S Study File Error]", {
        finishReason: formatted.finishReason,
        rawResponse: formatted.rawResponse
      });
      res.status(formatted.status).json({
        error: formatted.message,
        rawResponse: formatted.rawResponse,
        finishReason: formatted.finishReason
      });
    }
  });
  app.post("/api/solver/solve", async (req, res) => {
    try {
      const { problem = "", imageBase64, mimeType, deepThink = false } = req.body ?? {};
      if (!problem && !imageBase64) {
        res.status(400).json({ error: "Please enter a problem or upload an image." });
        return;
      }
      const result = await solveMathOrScience({ problem, imageBase64, mimeType, deepThink });
      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });
  app.post("/api/plans/generate", async (req, res) => {
    try {
      const { idea, deepThink = false } = req.body ?? {};
      if (!idea || typeof idea !== "string") {
        res.status(400).json({ error: "Please describe an idea or process." });
        return;
      }
      const result = await generateFlowchartAndPlan({ idea, deepThink });
      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });
  app.post("/api/build/generate", async (req, res) => {
    try {
      const { prompt = "", currentCode, improveInstruction, deepThink = false } = req.body ?? {};
      if (!prompt && !improveInstruction) {
        res.status(400).json({ error: "Please provide an app prompt." });
        return;
      }
      const result = await generateDemoWebApp({
        prompt,
        currentCode,
        improveInstruction,
        deepThink
      });
      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });
  app.post("/api/transcribe", async (req, res) => {
    try {
      const { audioBase64, mimeType = "audio/webm", language = "en" } = req.body ?? {};
      if (!audioBase64 || typeof audioBase64 !== "string") {
        res.status(400).json({ error: "Audio data is required." });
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
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer }
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build output not found.");
      }
    });
  }
  attachLiveVoiceServer(httpServer);
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`J.A.R.V.I.S server running on http://0.0.0.0:${PORT}`);
  });
}
startServer();
