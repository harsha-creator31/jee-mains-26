import 'dotenv/config';
import express, { Request, Response } from 'express';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { WebSocket, WebSocketServer } from 'ws';
import QRCode from 'qrcode';
import {
  appendAuditLog,
  appendLoginRecord,
  BackendDatabase,
  createDefaultWelcomeChat,
  getAdminStudentStats,
  getUserChatHistory,
  getUserProgress,
  getUserQuizHistory,
  readDb,
  sanitizeUserForClient,
  toPublicFacultyAccount,
  writeDb,
} from './server/db.ts';
import type {
  CalendarEvent,
  ChatMessage,
  GameScoreRecord,
  GroundedSource,
  LearningResource,
  LiveQuizRoom,
  LiveRoomParticipant,
  LoginRecord,
  QuizAttempt,
  QuizQuestion,
  StudentProfile,
  StudyGameId,
  StudySprintPlan,
  Subject,
  TeacherProfile,
  TopicMastery,
  UserAccount,
  UserRole,
  YouTubeVideoResult,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const MODEL_TEXT = 'gemini-4-hydrogen';
const MODEL_LITE = 'gemini-3.5-flash-lite';
const MODEL_TTS = 'gemini-3.8-flash-lite-tts';
const MODEL_TRANSCRIBE = 'gemini-3.5-transcribe';

function hashSecret(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecret(plain: string, stored?: string): boolean {
  if (!plain || !stored) return false;
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(plain, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function verifyEnvSecret(plain: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(plain).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function signSessionToken(userId: string, role: UserRole): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, role, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token?: string): { uid: string; role: UserRole } | null {
  if (!token) return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!payload || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      role?: UserRole;
      exp?: number;
    };
    if (!parsed.uid || !parsed.role || !parsed.exp || Date.now() > parsed.exp) return null;
    return { uid: parsed.uid, role: parsed.role };
  } catch {
    return null;
  }
}

function getAdminAuthMeta(db: BackendDatabase) {
  const envPass = process.env.ADMIN_PASSCODE?.trim() || '';
  const hasEnvAdminPasscode = Boolean(envPass);
  const hasClaimedAdmin = Boolean(db.adminPasswordHash);
  return {
    hasEnvAdminPasscode,
    adminNeedsClaim: !hasEnvAdminPasscode && !hasClaimedAdmin,
  };
}

function verifyAdminPassword(db: BackendDatabase, candidate: string): boolean {
  const envPass = process.env.ADMIN_PASSCODE?.trim() || '';
  if (envPass) return verifyEnvSecret(candidate, envPass);
  return verifySecret(candidate, db.adminPasswordHash);
}

function isSafeHttpUrl(raw?: string): boolean {
  if (!raw || !raw.trim()) return true;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const ALLOWED_RESUME_MIME_PREFIXES = [
  'data:application/pdf;base64,',
  'data:text/plain;base64,',
  'data:application/msword;base64,',
  'data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,',
];

function isSafeResumeDataUrl(raw?: string): boolean {
  if (!raw || !raw.trim()) return true;
  if (raw.length > 3_200_000) return false;
  return ALLOWED_RESUME_MIME_PREFIXES.some((prefix) => raw.startsWith(prefix));
}

function scopeQuizRoomForUser(
  room: LiveQuizRoom,
  viewer: { id: string; role: UserRole }
): LiveQuizRoom {
  if (viewer.role !== 'student') return room;
  const ownParticipant = room.participants[viewer.id];
  return {
    ...room,
    participants: ownParticipant ? { [viewer.id]: ownParticipant } : {},
  };
}

function buildClientState(db: BackendDatabase, authUser: UserAccount) {
  const approvedPublicFaculty = db.users
    .filter(
      (u) =>
        u.role === 'teacher' &&
        u.teacherStatus === 'approved' &&
        u.id !== authUser.id
    )
    .map((u) => toPublicFacultyAccount(u));

  const sanitizedUsers =
    authUser.role === 'admin'
      ? db.users.map((u) => sanitizeUserForClient(db, u))
      : [sanitizeUserForClient(db, authUser), ...approvedPublicFaculty];

  const scopedLogins =
    authUser.role === 'admin'
      ? db.loginHistory
      : db.loginHistory.filter((item) => item.userId === authUser.id);
  const scopedResources =
    authUser.role === 'admin'
      ? db.resources
      : db.resources.filter((r) => r.status === 'approved' || r.submittedById === authUser.id);

  const scopedGameScores =
    authUser.role === 'student'
      ? db.gameScores.filter((s) => s.userId === authUser.id)
      : db.gameScores;

  const scopedQuizRooms: Record<string, LiveQuizRoom> =
    authUser.role === 'student'
      ? Object.fromEntries(
          Object.entries(db.quizRooms).map(([code, room]) => [
            code,
            scopeQuizRoomForUser(room, authUser),
          ])
        )
      : db.quizRooms;

  return {
    authenticated: true,
    ...getAdminAuthMeta(db),
    currentUser: sanitizeUserForClient(db, authUser),
    users: sanitizedUsers,
    syllabus: db.syllabus,
    resources: scopedResources,
    masteryMap: getUserProgress(db, authUser.id),
    quizHistory: getUserQuizHistory(db, authUser.id),
    gameScores: scopedGameScores,
    soloGameScores: db.soloGameScores.filter((s) => s.userId === authUser.id),
    quizRooms: scopedQuizRooms,
    studyPlan: db.studyPlan,
    calendarEvents: db.calendarEvents,
    tutorMessages: getUserChatHistory(db, authUser.id),
    loginHistory: scopedLogins,
    notifications: db.notifications.filter(
      (n) => n.targetRole === 'all' || n.targetRole === authUser.role
    ),
    auditLogs: authUser.role === 'admin' ? db.auditLogs : [],
    studentStats: authUser.role === 'admin' ? getAdminStudentStats(db) : {},
  };
}

let sharedAi: GoogleGenAI | null = null;
let sharedAudioAi: GoogleGenAI | null = null;
let hydrogenCooldownUntil = 0;

const MATH_STYLE_INSTRUCTION = [
  'Present all math and science solutions in clear, human-readable textbook writing and solving structure — NEVER in computer code or programming syntax.',
  'Always format equations, powers, roots, and fractions using standard LaTeX math delimiters ($...$ inline and $$...$$ on a separate line for key equations), such as $2^2 = 4$, $x^2 + y^2 = r^2$, $\\frac{1}{2}mv^2$, and $\\sqrt{2gR}$.',
  'Never output fenced code blocks (```), raw * multiplication, ** exponentiation, or programming functions like sqrt().',
  'When solving numerical or conceptual problems, structure the response clearly into Given, Formula Used, Step-by-Step Solving, and Final Answer.',
].join(' ');

function requireApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return apiKey;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = requireApiKey();
  if (!sharedAi) {
    sharedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return sharedAi;
}

function getAudioGeminiClient(): GoogleGenAI {
  const apiKey = requireApiKey();
  if (!sharedAudioAi) {
    sharedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return sharedAudioAi;
}

function isQuotaOrRateError(err: unknown): boolean {
  const anyErr = err as { status?: number; statusCode?: number; message?: string };
  const status = anyErr?.statusCode ?? anyErr?.status;
  const raw = err instanceof Error ? err.message : String(err);
  return (
    status === 429 ||
    raw.includes('429') ||
    raw.includes('too_many_requests') ||
    raw.includes('RESOURCE_EXHAUSTED') ||
    raw.toLowerCase().includes('rate limit') ||
    raw.toLowerCase().includes('quota')
  );
}

function isTransientUnavailableError(err: unknown): boolean {
  const anyErr = err as { status?: number; statusCode?: number; message?: string };
  const status = anyErr?.statusCode ?? anyErr?.status;
  const raw = err instanceof Error ? err.message : String(err);
  return (
    status === 503 ||
    raw.includes('503') ||
    raw.includes('UNAVAILABLE') ||
    raw.toLowerCase().includes('high demand')
  );
}

const NO_RETRY_OPTS = { retries: { strategy: 'none' } } as Record<string, unknown>;

interface TextInteractionResult {
  output_text?: string;
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      annotations?: Array<{ type?: string; url?: string; title?: string }>;
    }>;
  }>;
}

async function createTextInteractionWithFallback(
  params: Record<string, unknown>,
  allowHydrogen = true
): Promise<TextInteractionResult> {
  const ai = getGeminiClient();
  const canTryHydrogen = allowHydrogen && Date.now() > hydrogenCooldownUntil;

  if (canTryHydrogen) {
    try {
      return (await ai.interactions.create(
        { ...params, model: MODEL_TEXT, stream: false } as Parameters<typeof ai.interactions.create>[0],
        NO_RETRY_OPTS
      )) as TextInteractionResult;
    } catch (err) {
      if (!isQuotaOrRateError(err) && !isTransientUnavailableError(err)) throw err;
      if (isQuotaOrRateError(err)) {
        hydrogenCooldownUntil = Date.now() + 10 * 60 * 1000;
      }
    }
  }

  const liteParams = { ...params, model: MODEL_LITE, stream: false } as Record<string, unknown>;
  if (liteParams.generation_config && typeof liteParams.generation_config === 'object') {
    const gc = { ...(liteParams.generation_config as Record<string, unknown>) };
    delete gc.thinking_level;
    if (Object.keys(gc).length > 0) {
      liteParams.generation_config = gc;
    } else {
      delete liteParams.generation_config;
    }
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return (await ai.interactions.create(
        liteParams as Parameters<typeof ai.interactions.create>[0],
        NO_RETRY_OPTS
      )) as TextInteractionResult;
    } catch (err) {
      if (isTransientUnavailableError(err) && attempt < 2) {
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }

  throw new Error('AI service is temporarily busy. Please try again in a moment.');
}

function cleanTextForSpeech(text: string): string {
  return text
    .replace(/\$\$/g, ' ')
    .replace(/\$/g, ' ')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '$1 over $2')
    .replace(/\\sqrt\{([^}]+)\}/g, 'square root of $1')
    .replace(/\^2\b/g, ' squared')
    .replace(/\^3\b/g, ' cubed')
    .replace(/\^\{([^}]+)\}/g, ' to the power of $1')
    .replace(/\\times|\\cdot/g, ' times ')
    .replace(/\\pi/g, 'pi')
    .replace(/\\theta/g, 'theta')
    .replace(/[\\{}#*`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1400);
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return { status: 503, message: raw };
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'API key was rejected. Please verify your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (isQuotaOrRateError(err)) {
    return {
      status: 429,
      message: 'Daily free-tier AI quota was reached. Please wait a moment or switch to a billing-enabled key in Settings > Secrets.',
    };
  }
  return { status: 500, message: raw || 'Failed to complete AI request.' };
}

function extractYouTubeId(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      const embedIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
      if (embedIdx >= 0 && parts[embedIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[embedIdx + 1])) {
        return parts[embedIdx + 1];
      }
    }
  } catch {
    // ignore invalid url
  }
  return null;
}

const HIGH_DEMAND_CHANNELS = [
  'physics wallah',
  'jee wallah',
  'pw jee',
  'alakh pandey',
  'eduniti',
  'mohit goenka',
  'unacademy jee',
  'vedantu jee',
  'mohit tyagi',
  'competishun',
  'aman dhattarwal',
  'apni kaksha',
  'etoos',
  'khan academy',
  'mit opencourseware',
  'organic chemistry tutor',
  '3blue1brown',
  'vora classes',
  'dexterchem',
  'atp star',
  'esaral',
  'neha agrawal',
  'jee nexus',
  'namo kaul',
  'nv sir',
  'physics galaxy',
  'ashish arora',
  'arvind kalia',
  'rankers jee',
];

function isPriorityEducationalChannel(channelTitle: string): boolean {
  const lower = channelTitle.toLowerCase();
  return HIGH_DEMAND_CHANNELS.some((name) => lower.includes(name));
}

function parseYouTubeViewCount(rawText?: string): number {
  if (!rawText) return 0;
  const cleaned = rawText.replace(/,/g, '').trim();
  const abbr = cleaned.match(/([\d.]+)\s*([KMB])\b/i);
  if (abbr) {
    const val = parseFloat(abbr[1]);
    const unit = abbr[2].toUpperCase();
    const mult = unit === 'B' ? 1e9 : unit === 'M' ? 1e6 : 1e3;
    return Number.isFinite(val) ? Math.round(val * mult) : 0;
  }
  const digits = cleaned.match(/\d+/);
  return digits ? parseInt(digits[0], 10) : 0;
}

function readYtText(field: any): string {
  if (!field) return '';
  if (typeof field.simpleText === 'string') return field.simpleText;
  if (Array.isArray(field.runs)) {
    return field.runs.map((r: any) => r?.text || '').join('');
  }
  return '';
}

function collectVideoRenderers(node: unknown, out: any[]): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) collectVideoRenderers(item, out);
    return;
  }
  const obj = node as Record<string, unknown>;
  if (obj.videoRenderer && typeof obj.videoRenderer === 'object') {
    out.push(obj.videoRenderer);
  }
  for (const val of Object.values(obj)) {
    if (val && typeof val === 'object') collectVideoRenderers(val, out);
  }
}

function sortYouTubeByDemand(videos: YouTubeVideoResult[]): YouTubeVideoResult[] {
  return [...videos].sort((a, b) => {
    const aPriority = a.isHighDemand ? 1 : 0;
    const bPriority = b.isHighDemand ? 1 : 0;
    if (aPriority !== bPriority) return bPriority - aPriority;
    const aViews = a.viewCount ?? 0;
    const bViews = b.viewCount ?? 0;
    return bViews - aViews;
  });
}

function parseDeviceFromUa(req: Request): string {
  const ua = String(req.headers['user-agent'] || '');
  if (!ua) return 'Web Browser';
  const os = /iPhone|iPad|iPod/i.test(ua)
    ? 'iOS'
    : /Android/i.test(ua)
      ? 'Android'
      : /Mac OS X|Macintosh/i.test(ua)
        ? 'macOS'
        : /Windows/i.test(ua)
          ? 'Windows'
          : /Linux/i.test(ua)
            ? 'Linux'
            : 'Web';
  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /Chrome\//i.test(ua) && !/Chromium/i.test(ua)
      ? 'Chrome'
      : /Firefox\//i.test(ua)
        ? 'Firefox'
        : /Safari\//i.test(ua)
          ? 'Safari'
          : 'Browser';
  return `${os} · ${browser}`;
}

async function fetchYouTubeOembed(videoId: string): Promise<YouTubeVideoResult | null> {
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  try {
    const resp = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
      { signal: AbortSignal.timeout(4500) }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
    };
    const channelTitle = data.author_name || 'YouTube Educator';
    return {
      videoId,
      title: data.title || 'JEE Lecture Video',
      channelTitle,
      url: watchUrl,
      thumbnailUrl: data.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      isHighDemand: isPriorityEducationalChannel(channelTitle),
    };
  } catch {
    return null;
  }
}

async function scrapeYouTubeVideos(searchQuery: string): Promise<YouTubeVideoResult[]> {
  try {
    const resp = await fetch(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(searchQuery)}`,
      {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: AbortSignal.timeout(7000),
      }
    );
    if (!resp.ok) return [];
    const html = await resp.text();

    const dataMatch = html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});<\/script>/);
    if (dataMatch) {
      try {
        const ytData = JSON.parse(dataMatch[1]);
        const renderers: any[] = [];
        collectVideoRenderers(ytData, renderers);
        const seen = new Set<string>();
        const parsed: YouTubeVideoResult[] = [];

        for (const r of renderers) {
          const videoId = typeof r?.videoId === 'string' ? r.videoId : '';
          if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId) || seen.has(videoId)) continue;
          seen.add(videoId);

          const title = readYtText(r.title) || 'JEE Lecture Video';
          const channelTitle = readYtText(r.ownerText) || readYtText(r.longBylineText) || 'YouTube Educator';
          const viewsLabel = readYtText(r.shortViewCountText) || readYtText(r.viewCountText);
          const viewCount = parseYouTubeViewCount(readYtText(r.viewCountText) || viewsLabel);
          const durationLabel = readYtText(r.lengthText);
          const isHighDemand =
            isPriorityEducationalChannel(channelTitle) || viewCount >= 250000;

          parsed.push({
            videoId,
            title,
            channelTitle,
            url: `https://www.youtube.com/watch?v=${videoId}`,
            thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            durationLabel: durationLabel || undefined,
            viewCount,
            viewsLabel: viewsLabel || undefined,
            isHighDemand,
          });
          if (parsed.length >= 18) break;
        }

        if (parsed.length > 0) {
          return sortYouTubeByDemand(parsed);
        }
      } catch {
        // fall through to regex fallback below
      }
    }

    const matches = html.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g);
    const seenIds = new Set<string>();
    for (const m of matches) {
      seenIds.add(m[1]);
      if (seenIds.size >= 8) break;
    }
    const oembeds = await Promise.all(Array.from(seenIds).map((id) => fetchYouTubeOembed(id)));
    return sortYouTubeByDemand(oembeds.filter((v): v is YouTubeVideoResult => v !== null));
  } catch {
    return [];
  }
}

function toIcsTimestamp(dateStr: string, timeStr: string, addMinutes = 0): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = (timeStr || '09:00').split(':').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, hh || 9, mm || 0, 0));
  dt.setUTCMinutes(dt.getUTCMinutes() + addMinutes);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}T${pad(
    dt.getUTCHours()
  )}${pad(dt.getUTCMinutes())}00Z`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      ),
    });
  });

  // =========================================================
  // BACKEND PERSISTENCE REST API
  // =========================================================

  const getAuthenticatedUser = (req: Request, db: BackendDatabase): UserAccount | null => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const decoded = verifySessionToken(token);
    if (!decoded) return null;
    return db.users.find((u) => u.id === decoded.uid) || null;
  };

  const requireAuth = (req: Request, res: Response, db: BackendDatabase): UserAccount | null => {
    const user = getAuthenticatedUser(req, db);
    if (!user) {
      res.status(401).json({ error: 'Please sign in to access your JEEVERSE workspace.' });
      return null;
    }
    return user;
  };

  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const db = readDb();
    res.json(getAdminAuthMeta(db));
  });

  app.get('/api/state', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = getAuthenticatedUser(req, db);
    if (!authUser) {
      res.json({
        authenticated: false,
        ...getAdminAuthMeta(db),
        currentUser: null,
        users: [],
        syllabus: db.syllabus,
        resources: db.resources.filter((r) => r.status === 'approved'),
        masteryMap: {},
        quizHistory: [],
        gameScores: [],
        soloGameScores: [],
        quizRooms: {},
        studyPlan: null,
        calendarEvents: [],
        tutorMessages: createDefaultWelcomeChat(),
        loginHistory: [],
        notifications: [],
        auditLogs: [],
        studentStats: {},
      });
      return;
    }
    res.json(buildClientState(db, authUser));
  });

  app.post('/api/auth/admin/claim', (req: Request, res: Response) => {
    const { password, name, email } = req.body as {
      password?: string;
      name?: string;
      email?: string;
    };
    const db = readDb();
    const meta = getAdminAuthMeta(db);
    if (!meta.adminNeedsClaim) {
      res.status(403).json({
        error: 'Administrator credentials are already configured. Please use Admin Sign In.',
      });
      return;
    }
    if (!password || password.trim().length < 6) {
      res.status(400).json({ error: 'Please choose an Admin password of at least 6 characters.' });
      return;
    }

    let adminUser = db.users.find((u) => u.role === 'admin');
    let nextUsers = [...db.users];
    if (!adminUser) {
      adminUser = {
        id: 'usr-admin-1',
        name: name?.trim() || 'Administrator',
        email: email?.trim() || 'admin@jeeverse.edu',
        role: 'admin',
        createdAt: new Date().toISOString().slice(0, 10),
      };
      nextUsers = [adminUser, ...nextUsers];
    } else if (name?.trim() || email?.trim()) {
      adminUser = {
        ...adminUser,
        name: name?.trim() || adminUser.name,
        email: email?.trim() || adminUser.email,
      };
      nextUsers = nextUsers.map((u) => (u.id === adminUser!.id ? adminUser! : u));
    }

    const device = parseDeviceFromUa(req);
    const updated = writeDb({
      ...db,
      users: nextUsers,
      adminPasswordHash: hashSecret(password.trim()),
      loginHistory: appendLoginRecord(db, adminUser, 'login', device),
      auditLogs: appendAuditLog(db, adminUser, 'ADMIN_CREDENTIAL_CLAIMED', `${adminUser.name} (${device})`),
    });

    const token = signSessionToken(adminUser.id, adminUser.role);
    const clientState = buildClientState(updated, adminUser);
    res.json({
      token,
      user: clientState.currentUser,
      state: clientState,
      masteryMap: clientState.masteryMap,
      quizHistory: clientState.quizHistory,
      tutorMessages: clientState.tutorMessages,
      loginHistory: clientState.loginHistory,
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { email, password, teacherAccessPassword, roleHint } = req.body as {
      email?: string;
      password?: string;
      teacherAccessPassword?: string;
      roleHint?: UserRole;
    };
    const db = readDb();
    const normalizedEmail = email?.trim().toLowerCase();

    if (roleHint === 'admin') {
      const meta = getAdminAuthMeta(db);
      if (meta.adminNeedsClaim) {
        res.status(400).json({ error: 'Administrator password is not claimed yet. Use Setup Admin Password first.' });
        return;
      }
      if (!password || !verifyAdminPassword(db, password.trim())) {
        res.status(401).json({ error: 'Invalid Administrator password.' });
        return;
      }
      const adminUser =
        (normalizedEmail
          ? db.users.find((u) => u.role === 'admin' && u.email.toLowerCase() === normalizedEmail)
          : undefined) || db.users.find((u) => u.role === 'admin');
      if (!adminUser) {
        res.status(404).json({ error: 'Administrator account not found.' });
        return;
      }
      const device = parseDeviceFromUa(req);
      const updated = writeDb({
        ...db,
        loginHistory: appendLoginRecord(db, adminUser, 'login', device),
        auditLogs: appendAuditLog(db, adminUser, 'ADMIN_SIGNED_IN', `${adminUser.name} (${device})`),
      });
      const token = signSessionToken(adminUser.id, adminUser.role);
      const clientState = buildClientState(updated, adminUser);
      res.json({
        token,
        user: clientState.currentUser,
        state: clientState,
        masteryMap: clientState.masteryMap,
        quizHistory: clientState.quizHistory,
        tutorMessages: clientState.tutorMessages,
        loginHistory: clientState.loginHistory,
      });
      return;
    }

    if (!normalizedEmail || !password) {
      res.status(400).json({ error: 'Email address and password are required.' });
      return;
    }

    const targetUser = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!targetUser) {
      res.status(401).json({ error: 'No account matched that email address.' });
      return;
    }

    if (targetUser.role === 'admin') {
      const meta = getAdminAuthMeta(db);
      if (meta.adminNeedsClaim || !verifyAdminPassword(db, password.trim())) {
        res.status(401).json({ error: 'Invalid Administrator password.' });
        return;
      }
    } else {
      const creds = db.credentialsByUser[targetUser.id];
      if (!creds?.passwordHash || !verifySecret(password, creds.passwordHash)) {
        res.status(401).json({ error: 'Incorrect email or password.' });
        return;
      }
      if (targetUser.role === 'teacher') {
        if (targetUser.teacherStatus === 'pending') {
          res.status(403).json({
            error:
              'Your teacher application is awaiting Administrator credential verification and Teacher Access Password approval.',
          });
          return;
        }
        if (targetUser.teacherStatus === 'rejected') {
          res.status(403).json({
            error: 'Your teacher application was declined by the Administrator.',
          });
          return;
        }
        if (!teacherAccessPassword?.trim()) {
          res.status(403).json({
            error: 'Teacher Access Password issued by the Administrator is required to sign in.',
          });
          return;
        }
        if (!creds.teacherAccessHash || !verifySecret(teacherAccessPassword.trim(), creds.teacherAccessHash)) {
          res.status(403).json({
            error: 'Invalid Admin-issued Teacher Access Password.',
          });
          return;
        }
      }
    }

    const device = parseDeviceFromUa(req);
    const updated = writeDb({
      ...db,
      loginHistory: appendLoginRecord(db, targetUser, 'login', device),
      auditLogs: appendAuditLog(db, targetUser, 'USER_SIGNED_IN', `${targetUser.name} (${device})`),
    });

    const token = signSessionToken(targetUser.id, targetUser.role);
    const clientState = buildClientState(updated, targetUser);
    res.json({
      token,
      user: clientState.currentUser,
      state: clientState,
      masteryMap: clientState.masteryMap,
      quizHistory: clientState.quizHistory,
      tutorMessages: clientState.tutorMessages,
      loginHistory: clientState.loginHistory,
    });
  });

  app.get('/api/auth/login-history', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    const history =
      authUser.role === 'admin'
        ? db.loginHistory
        : db.loginHistory.filter((item) => item.userId === authUser.id);
    res.json({ loginHistory: history });
  });

  app.post('/api/users/register', (req: Request, res: Response) => {
    const {
      name,
      email,
      password,
      role,
      targetExam,
      targetScore,
      dailyHours,
      studentProfile,
      teacherProfile,
    } = req.body as {
      name?: string;
      email?: string;
      password?: string;
      role?: 'student' | 'teacher';
      targetExam?: string;
      targetScore?: number;
      dailyHours?: number;
      studentProfile?: StudentProfile;
      teacherProfile?: TeacherProfile;
    };

    if (!name?.trim() || !email?.trim() || !password || !role) {
      res.status(400).json({ error: 'Name, email, password, and role are required.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }
    if (role !== 'student' && role !== 'teacher') {
      res.status(400).json({ error: 'Invalid registration role.' });
      return;
    }

    const db = readDb();
    const cleanEmail = email.trim();
    if (db.users.some((u) => u.email.toLowerCase() === cleanEmail.toLowerCase())) {
      res.status(409).json({ error: 'An account with this email already exists. Try signing in instead.' });
      return;
    }

    if (role === 'teacher') {
      if (
        !teacherProfile?.highestQualification?.trim() ||
        !teacherProfile?.joiningYear ||
        !teacherProfile?.resumeSummary?.trim()
      ) {
        res.status(400).json({
          error: 'Teachers must submit qualification, joining year, and professional resume summary.',
        });
        return;
      }
      if (!isSafeHttpUrl(teacherProfile.portfolioUrl)) {
        res.status(400).json({ error: 'Portfolio URL must start with http:// or https://.' });
        return;
      }
      if (!isSafeResumeDataUrl(teacherProfile.resumeFileDataUrl)) {
        res.status(400).json({ error: 'Uploaded resume must be a PDF, DOC, DOCX, or TXT file under 2 MB.' });
        return;
      }
    }

    const sanitizedStudentProfile: StudentProfile | undefined =
      role === 'student'
        ? {
            classLevel: studentProfile?.classLevel || 'Class 11',
            board: studentProfile?.board?.trim() || '',
            schoolName: studentProfile?.schoolName?.trim() || '',
            phone: studentProfile?.phone?.trim() || '',
            city: studentProfile?.city?.trim() || '',
            dateOfBirth: studentProfile?.dateOfBirth?.trim() || '',
            bloodGroup: studentProfile?.bloodGroup?.trim() || '',
            fatherName: studentProfile?.fatherName?.trim() || '',
            fatherOccupation: studentProfile?.fatherOccupation?.trim() || '',
            fatherPhone: studentProfile?.fatherPhone?.trim() || '',
            motherName: studentProfile?.motherName?.trim() || '',
            motherOccupation: studentProfile?.motherOccupation?.trim() || '',
            motherPhone: studentProfile?.motherPhone?.trim() || '',
            hobbies: Array.isArray(studentProfile?.hobbies)
              ? studentProfile!.hobbies.map((h) => h.trim()).filter(Boolean).slice(0, 15)
              : [],
            skills: Array.isArray(studentProfile?.skills)
              ? studentProfile!.skills.map((s) => s.trim()).filter(Boolean).slice(0, 15)
              : [],
            achievements: studentProfile?.achievements?.trim() || '',
            bio: studentProfile?.bio?.trim() || '',
          }
        : undefined;

    const sanitizedTeacherProfile: TeacherProfile | undefined =
      role === 'teacher' && teacherProfile
        ? {
            phone: typeof teacherProfile.phone === 'string' ? teacherProfile.phone.trim() : '',
            primarySubject: teacherProfile.primarySubject || 'Physics',
            additionalSubjects: Array.isArray(teacherProfile.additionalSubjects)
              ? (teacherProfile.additionalSubjects as unknown[]).map(String).join(', ')
              : typeof teacherProfile.additionalSubjects === 'string'
                ? teacherProfile.additionalSubjects.trim()
                : '',
            joiningYear: Number(teacherProfile.joiningYear) || new Date().getFullYear(),
            experienceYears: Math.max(0, Number(teacherProfile.experienceYears) || 0),
            highestQualification: String(teacherProfile.highestQualification).trim(),
            university: typeof teacherProfile.university === 'string' ? teacherProfile.university.trim() : '',
            currentInstitution:
              typeof teacherProfile.currentInstitution === 'string'
                ? teacherProfile.currentInstitution.trim()
                : '',
            designation:
              typeof teacherProfile.designation === 'string' ? teacherProfile.designation.trim() : '',
            specializations: Array.isArray(teacherProfile.specializations)
              ? teacherProfile.specializations.map((s) => String(s).trim()).filter(Boolean).slice(0, 15)
              : [],
            certifications:
              typeof teacherProfile.certifications === 'string'
                ? teacherProfile.certifications.trim()
                : '',
            resumeSummary: String(teacherProfile.resumeSummary).trim(),
            portfolioUrl:
              typeof teacherProfile.portfolioUrl === 'string' ? teacherProfile.portfolioUrl.trim() : '',
            resumeFileName:
              typeof teacherProfile.resumeFileName === 'string'
                ? teacherProfile.resumeFileName.trim()
                : undefined,
            resumeFileDataUrl: teacherProfile.resumeFileDataUrl || undefined,
            credentialsVerified: false,
          }
        : undefined;

    const newUser: UserAccount = {
      id: `usr-${Date.now()}`,
      name: name.trim(),
      email: cleanEmail,
      role,
      teacherStatus: role === 'teacher' ? 'pending' : undefined,
      targetExam: role === 'student' ? targetExam?.trim() || 'JEE Main 2027 Session 1' : undefined,
      targetScore: role === 'student' ? Number(targetScore) || 240 : undefined,
      dailyHours: role === 'student' ? Number(dailyHours) || 6 : undefined,
      studentProfile: sanitizedStudentProfile,
      teacherProfile: sanitizedTeacherProfile,
      hasTeacherAccessPass: false,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    const nextNotifications =
      role === 'teacher'
        ? [
            {
              id: `notif-${Date.now()}`,
              targetRole: 'admin' as const,
              title: 'New Teacher Resume Submitted',
              message: `${newUser.name} (${sanitizedTeacherProfile?.primarySubject}) submitted credentials for verification.`,
              createdAt: newUser.createdAt,
              read: false,
            },
            ...db.notifications,
          ]
        : db.notifications;

    const welcomeChat = createDefaultWelcomeChat();
    const updated = writeDb({
      ...db,
      users: [newUser, ...db.users],
      credentialsByUser: {
        ...db.credentialsByUser,
        [newUser.id]: {
          passwordHash: hashSecret(password),
        },
      },
      progressByUser: {
        ...db.progressByUser,
        [newUser.id]: {},
      },
      quizHistoryByUser: {
        ...db.quizHistoryByUser,
        [newUser.id]: [],
      },
      chatHistoryByUser: {
        ...db.chatHistoryByUser,
        [newUser.id]: welcomeChat,
      },
      loginHistory:
        role === 'student'
          ? appendLoginRecord(db, newUser, 'register', parseDeviceFromUa(req))
          : db.loginHistory,
      notifications: nextNotifications,
      auditLogs: appendAuditLog(db, newUser, 'ACCOUNT_REGISTERED', `${newUser.name} (${newUser.role})`),
    });

    if (role === 'teacher') {
      res.json({
        pendingApproval: true,
        user: sanitizeUserForClient(updated, newUser),
        message:
          'Teacher application & resume submitted. An Administrator must inspect your details, approve your account, and issue your Teacher Access Password before you can sign in.',
      });
      return;
    }

    const token = signSessionToken(newUser.id, newUser.role);
    const clientState = buildClientState(updated, newUser);
    res.json({
      token,
      pendingApproval: false,
      user: clientState.currentUser,
      state: clientState,
      masteryMap: {},
      quizHistory: [],
      tutorMessages: welcomeChat,
      loginHistory: clientState.loginHistory,
    });
  });

  app.patch('/api/users/:id/profile', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    const { id } = req.params;
    if (authUser.id !== id && authUser.role !== 'admin') {
      res.status(403).json({ error: 'You can only edit your own profile.' });
      return;
    }

    const target = db.users.find((u) => u.id === id);
    if (!target) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }

    const { name, targetExam, targetScore, dailyHours, studentProfile, teacherProfile } = req.body as {
      name?: string;
      targetExam?: string;
      targetScore?: number;
      dailyHours?: number;
      studentProfile?: StudentProfile;
      teacherProfile?: TeacherProfile;
    };

    if (teacherProfile) {
      if (!isSafeHttpUrl(teacherProfile.portfolioUrl)) {
        res.status(400).json({ error: 'Portfolio URL must start with http:// or https://.' });
        return;
      }
      if (!isSafeResumeDataUrl(teacherProfile.resumeFileDataUrl)) {
        res.status(400).json({ error: 'Resume upload must be PDF, DOC, DOCX, or TXT under 2 MB.' });
        return;
      }
    }

    const updatedUsers = db.users.map((u) => {
      if (u.id !== id) return u;
      return {
        ...u,
        name: name?.trim() || u.name,
        targetExam: targetExam !== undefined ? targetExam.trim() : u.targetExam,
        targetScore: targetScore !== undefined ? Number(targetScore) || u.targetScore : u.targetScore,
        dailyHours: dailyHours !== undefined ? Number(dailyHours) || u.dailyHours : u.dailyHours,
        studentProfile: studentProfile ? { ...u.studentProfile, ...studentProfile } : u.studentProfile,
        teacherProfile: teacherProfile
          ? {
              ...u.teacherProfile,
              ...teacherProfile,
              credentialsVerified: u.teacherProfile?.credentialsVerified,
              verifiedBy: u.teacherProfile?.verifiedBy,
              verifiedAt: u.teacherProfile?.verifiedAt,
            }
          : u.teacherProfile,
      };
    });

    const updated = writeDb({
      ...db,
      users: updatedUsers,
      auditLogs: appendAuditLog(db, authUser, 'PROFILE_UPDATED', target.name),
    });

    const updatedTarget = updated.users.find((u) => u.id === id)!;
    const stateUser = authUser.id === id ? updatedTarget : authUser;
    res.json({
      user: sanitizeUserForClient(updated, updatedTarget),
      ...buildClientState(updated, stateUser),
    });
  });

  app.patch('/api/users/:id/teacher-status', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    if (authUser.role !== 'admin') {
      res.status(403).json({ error: 'Only an Administrator can verify and approve teachers.' });
      return;
    }

    const { id } = req.params;
    const { status, credentialsVerified, teacherAccessPassword } = req.body as {
      status?: 'approved' | 'rejected';
      credentialsVerified?: boolean;
      teacherAccessPassword?: string;
    };
    if (!status) {
      res.status(400).json({ error: 'Status is required.' });
      return;
    }

    const target = db.users.find((u) => u.id === id);
    if (!target) {
      res.status(404).json({ error: 'Teacher account not found.' });
      return;
    }

    const existingCreds = db.credentialsByUser[id] || {};
    if (status === 'approved') {
      if (!credentialsVerified) {
        res.status(400).json({
          error: 'Confirm that you inspected the teacher’s resume & credentials before approving.',
        });
        return;
      }
      const trimmedPass = teacherAccessPassword?.trim() || '';
      if (!trimmedPass && !existingCreds.teacherAccessHash) {
        res.status(400).json({
          error: 'Please set a Teacher Access Password (min 6 characters) for this teacher.',
        });
        return;
      }
      if (trimmedPass && trimmedPass.length < 6) {
        res.status(400).json({ error: 'Teacher Access Password must be at least 6 characters.' });
        return;
      }
    }

    const nextCreds = { ...db.credentialsByUser };
    if (status === 'approved' && teacherAccessPassword?.trim()) {
      nextCreds[id] = {
        ...existingCreds,
        teacherAccessHash: hashSecret(teacherAccessPassword.trim()),
      };
    }

    const verifiedAt = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const updated = writeDb({
      ...db,
      credentialsByUser: nextCreds,
      users: db.users.map((u) =>
        u.id === id
          ? {
              ...u,
              teacherStatus: status,
              hasTeacherAccessPass: Boolean(nextCreds[id]?.teacherAccessHash),
              teacherProfile: u.teacherProfile
                ? {
                    ...u.teacherProfile,
                    credentialsVerified: status === 'approved',
                    verifiedBy: status === 'approved' ? authUser.name : undefined,
                    verifiedAt: status === 'approved' ? verifiedAt : undefined,
                  }
                : undefined,
            }
          : u
      ),
      auditLogs: appendAuditLog(
        db,
        authUser,
        status === 'approved' ? 'TEACHER_APPROVED_WITH_PASS' : 'TEACHER_REJECTED',
        `${target.name} (${target.email})`
      ),
    });

    res.json(buildClientState(updated, authUser));
  });

  app.patch('/api/users/:id/teacher-access-password', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    if (authUser.role !== 'admin') {
      res.status(403).json({ error: 'Only an Administrator can set Teacher Access Passwords.' });
      return;
    }

    const { id } = req.params;
    const { teacherAccessPassword } = req.body as { teacherAccessPassword?: string };
    if (!teacherAccessPassword || teacherAccessPassword.trim().length < 6) {
      res.status(400).json({ error: 'Teacher Access Password must be at least 6 characters.' });
      return;
    }
    const target = db.users.find((u) => u.id === id && u.role === 'teacher');
    if (!target) {
      res.status(404).json({ error: 'Teacher account not found.' });
      return;
    }

    const nextCreds = {
      ...db.credentialsByUser,
      [id]: {
        ...(db.credentialsByUser[id] || {}),
        teacherAccessHash: hashSecret(teacherAccessPassword.trim()),
      },
    };
    const updated = writeDb({
      ...db,
      credentialsByUser: nextCreds,
      users: db.users.map((u) => (u.id === id ? { ...u, hasTeacherAccessPass: true } : u)),
      auditLogs: appendAuditLog(db, authUser, 'TEACHER_PASS_UPDATED', `${target.name} (${target.email})`),
    });
    res.json(buildClientState(updated, authUser));
  });

  app.patch('/api/users/:id/role', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    if (authUser.role !== 'admin') {
      res.status(403).json({ error: 'Only an Administrator can update user roles.' });
      return;
    }
    const { id } = req.params;
    const { role } = req.body as { role?: UserRole };
    if (!role) {
      res.status(400).json({ error: 'Role is required.' });
      return;
    }
    const target = db.users.find((u) => u.id === id);
    const updated = writeDb({
      ...db,
      users: db.users.map((u) =>
        u.id === id
          ? {
              ...u,
              role,
              teacherStatus: role === 'teacher' ? (u.teacherStatus || 'pending') : undefined,
            }
          : u
      ),
      auditLogs: appendAuditLog(
        db,
        authUser,
        'ROLE_UPDATED',
        target ? `${target.name} -> ${role}` : id
      ),
    });
    res.json(buildClientState(updated, authUser));
  });

  app.patch('/api/users/:id/goals', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    const { id } = req.params;
    if (authUser.id !== id && authUser.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    const { targetExam, targetScore, dailyHours } = req.body as {
      targetExam?: string;
      targetScore?: number;
      dailyHours?: number;
    };
    const updated = writeDb({
      ...db,
      users: db.users.map((u) =>
        u.id === id
          ? {
              ...u,
              targetExam: targetExam ?? u.targetExam,
              targetScore: targetScore ?? u.targetScore,
              dailyHours: dailyHours ?? u.dailyHours,
            }
          : u
      ),
    });
    const refreshedAuth = updated.users.find((u) => u.id === authUser.id) || authUser;
    res.json(buildClientState(updated, refreshedAuth));
  });

  app.put('/api/progress/:topicId', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    const { topicId } = req.params;
    const { mastery, userId } = req.body as { mastery?: TopicMastery; userId?: string };
    const allowed: TopicMastery[] = ['not_started', 'in_progress', 'completed', 'mastered'];
    if (!mastery || !allowed.includes(mastery)) {
      res.status(400).json({ error: 'Valid mastery status is required.' });
      return;
    }
    const uid = userId && authUser.role === 'admin' ? userId.trim() : authUser.id;
    const currentProgress = getUserProgress(db, uid);
    const nextProgress = { ...currentProgress, [topicId]: mastery };
    const updated = writeDb({
      ...db,
      progressByUser: {
        ...db.progressByUser,
        [uid]: nextProgress,
      },
    });
    res.json({ masteryMap: getUserProgress(updated, uid) });
  });

  app.get('/api/chat/:userId', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    const targetId = authUser.role === 'admin' ? req.params.userId : authUser.id;
    res.json({ messages: getUserChatHistory(db, targetId) });
  });

  app.put('/api/chat/:userId', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    const targetId = authUser.role === 'admin' ? req.params.userId : authUser.id;
    const { messages } = req.body as { messages?: ChatMessage[] };
    if (!Array.isArray(messages)) {
      res.status(400).json({ error: 'Messages array is required.' });
      return;
    }
    const sanitized = messages
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim())
      .slice(-60);
    const finalMessages = sanitized.length > 0 ? sanitized : createDefaultWelcomeChat();
    const updated = writeDb({
      ...db,
      chatHistoryByUser: {
        ...db.chatHistoryByUser,
        [targetId]: finalMessages,
      },
    });
    res.json({ messages: updated.chatHistoryByUser[targetId] });
  });

  app.delete('/api/chat/:userId', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    const targetId = authUser.role === 'admin' ? req.params.userId : authUser.id;
    const resetMessages = createDefaultWelcomeChat();
    const updated = writeDb({
      ...db,
      chatHistoryByUser: {
        ...db.chatHistoryByUser,
        [targetId]: resetMessages,
      },
    });
    res.json({ messages: updated.chatHistoryByUser[targetId] });
  });

  app.post('/api/resources', (req: Request, res: Response) => {
    const db = readDb();
    const actor = requireAuth(req, res, db);
    if (!actor) return;
    if (actor.role !== 'admin' && !(actor.role === 'teacher' && actor.teacherStatus === 'approved')) {
      res.status(403).json({ error: 'Only approved teachers or administrators can publish resources.' });
      return;
    }
    const { unitId, subject, title, url, kind, description } = req.body as {
      unitId?: string;
      subject?: Subject;
      title?: string;
      url?: string;
      kind?: LearningResource['kind'];
      description?: string;
    };
    if (!unitId || !subject || !title?.trim() || !url?.trim() || !kind) {
      res.status(400).json({ error: 'Missing required resource fields.' });
      return;
    }
    if (!isSafeHttpUrl(url)) {
      res.status(400).json({ error: 'Resource URL must start with http:// or https://.' });
      return;
    }
    const autoApprove = actor.role === 'admin';
    const newRes: LearningResource = {
      id: `res-${Date.now()}`,
      unitId,
      subject,
      title: title.trim(),
      url: url.trim(),
      kind,
      description: (description || '').trim(),
      submittedBy: actor.name,
      submittedById: actor.id,
      status: autoApprove ? 'approved' : 'pending',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    const updated = writeDb({
      ...db,
      resources: [newRes, ...db.resources],
      notifications: autoApprove
        ? db.notifications
        : [
            {
              id: `notif-${Date.now()}`,
              targetRole: 'admin',
              title: 'Resource Submitted for Review',
              message: `${actor.name} submitted "${newRes.title}".`,
              createdAt: newRes.createdAt,
              read: false,
            },
            ...db.notifications,
          ],
      auditLogs: appendAuditLog(
        db,
        actor,
        'RESOURCE_SUBMITTED',
        `${newRes.title} (${newRes.status})`
      ),
    });
    res.json(buildClientState(updated, actor));
  });

  app.patch('/api/resources/:id/review', (req: Request, res: Response) => {
    const db = readDb();
    const actor = requireAuth(req, res, db);
    if (!actor) return;
    if (actor.role !== 'admin') {
      res.status(403).json({ error: 'Only an Administrator can review submitted resources.' });
      return;
    }
    const { id } = req.params;
    const { status } = req.body as {
      status?: 'approved' | 'rejected';
    };
    if (!status) {
      res.status(400).json({ error: 'Review status is required.' });
      return;
    }
    const target = db.resources.find((r) => r.id === id);
    const updated = writeDb({
      ...db,
      resources: db.resources.map((r) => (r.id === id ? { ...r, status } : r)),
      auditLogs: appendAuditLog(
        db,
        actor,
        status === 'approved' ? 'RESOURCE_APPROVED' : 'RESOURCE_REJECTED',
        target ? target.title : id
      ),
    });
    res.json(buildClientState(updated, actor));
  });

  app.post('/api/syllabus/topics', (req: Request, res: Response) => {
    const db = readDb();
    const actor = requireAuth(req, res, db);
    if (!actor) return;
    if (actor.role !== 'admin') {
      res.status(403).json({ error: 'Only an Administrator can add syllabus topics.' });
      return;
    }
    const { unitId, title, keyConcept, estimatedHours } = req.body as {
      unitId?: string;
      title?: string;
      keyConcept?: string;
      estimatedHours?: number;
    };
    if (!unitId || !title?.trim() || !keyConcept?.trim()) {
      res.status(400).json({ error: 'Unit, title, and key concept are required.' });
      return;
    }
    const newTopic = {
      id: `top-${Date.now()}`,
      unitId,
      title: title.trim(),
      keyConcept: keyConcept.trim(),
      estimatedHours: Number(estimatedHours) || 2,
    };
    const updated = writeDb({
      ...db,
      syllabus: db.syllabus.map((u) =>
        u.id === unitId ? { ...u, topics: [...u.topics, newTopic] } : u
      ),
      auditLogs: appendAuditLog(db, actor, 'SYLLABUS_TOPIC_ADDED', newTopic.title),
    });
    res.json(buildClientState(updated, actor));
  });

  app.post('/api/quizzes/attempts', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    const { subject, unitTitle, score, total, accuracy } = req.body as Partial<QuizAttempt>;
    if (!subject || !unitTitle || score === undefined || !total) {
      res.status(400).json({ error: 'Invalid quiz attempt payload.' });
      return;
    }
    const attempt: QuizAttempt = {
      id: `qz-${Date.now()}`,
      subject,
      unitTitle,
      score,
      total,
      accuracy: accuracy ?? Math.round((score / total) * 100),
      date: new Date().toISOString().slice(0, 10),
    };
    const prevList = getUserQuizHistory(db, authUser.id);
    const nextList = [attempt, ...prevList].slice(0, 30);
    const updated = writeDb({
      ...db,
      quizHistoryByUser: {
        ...db.quizHistoryByUser,
        [authUser.id]: nextList,
      },
    });
    res.json(getUserQuizHistory(updated, authUser.id));
  });

  app.put('/api/planner', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    const plan = req.body as StudySprintPlan;
    const updated = writeDb({ ...db, studyPlan: plan });
    res.json(updated.studyPlan);
  });

  app.post('/api/notifications/mark-read', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    const updated = writeDb({
      ...db,
      notifications: db.notifications.map((n) =>
        n.targetRole === 'all' || n.targetRole === authUser.role ? { ...n, read: true } : n
      ),
    });
    res.json(
      updated.notifications.filter(
        (n) => n.targetRole === 'all' || n.targetRole === authUser.role
      )
    );
  });

  // =========================================================
  // WEBSOCKET LIVE MULTIPLAYER & ONLINE QUIZ ROOMS
  // =========================================================

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  interface WsPeerMeta {
    socket: WebSocket;
    channel: string;
    userId: string;
    userName: string;
    role: UserRole;
  }

  interface LiveArcadePlayer {
    userId: string;
    userName: string;
    gameId?: StudyGameId;
    progress: number;
    score: number;
    finished: boolean;
    updatedAt: number;
  }

  const wsPeers = new Map<WebSocket, WsPeerMeta>();
  const channelPlayers = new Map<string, Map<string, LiveArcadePlayer>>();

  const getOnlinePlayersForChannel = (channel: string): LiveArcadePlayer[] => {
    const map = channelPlayers.get(channel);
    if (!map) return [];
    const cutoff = Date.now() - 10 * 60 * 1000;
    const active: LiveArcadePlayer[] = [];
    for (const [uid, p] of map.entries()) {
      if (p.updatedAt >= cutoff) active.push(p);
      else map.delete(uid);
    }
    return active.sort((a, b) => b.score - a.score);
  };

  const broadcastChannel = (
    channel: string,
    makeEvent: (peer: WsPeerMeta) => Record<string, unknown>
  ) => {
    for (const peer of wsPeers.values()) {
      if (peer.channel === channel && peer.socket.readyState === WebSocket.OPEN) {
        peer.socket.send(JSON.stringify(makeEvent(peer)));
      }
    }
  };

  const scopePlayersForPeer = (players: LiveArcadePlayer[], peer: WsPeerMeta): LiveArcadePlayer[] =>
    peer.role === 'student' ? players.filter((p) => p.userId === peer.userId) : players;

  const generateRoomCode = (existing: Record<string, LiveQuizRoom>): string => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let attempt = 0; attempt < 25; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
      if (!existing[code]) return code;
    }
    return `JV${String(Date.now()).slice(-4)}`;
  };

  wss.on('connection', (socket) => {
    wsPeers.set(socket, {
      socket,
      channel: 'LOBBY',
      userId: '',
      userName: 'Student',
      role: 'student',
    });

    socket.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as {
          type?: string;
          channel?: string;
          roomCode?: string;
          userId?: string;
          userName?: string;
          role?: UserRole;
          gameId?: StudyGameId;
          progress?: number;
          score?: number;
          finished?: boolean;
        };

        const meta = wsPeers.get(socket);
        if (!meta) return;

        if (msg.type === 'channel:join') {
          const nextChannel = (msg.roomCode || msg.channel || 'LOBBY').toUpperCase();
          if (meta.channel && meta.userId && meta.channel !== nextChannel) {
            channelPlayers.get(meta.channel)?.delete(meta.userId);
            const prevPlayers = getOnlinePlayersForChannel(meta.channel);
            broadcastChannel(meta.channel, (peer) => ({
              type: 'channel:presence',
              channel: meta.channel,
              players: scopePlayersForPeer(prevPlayers, peer),
            }));
          }

          meta.channel = nextChannel;
          meta.userId = msg.userId || meta.userId || `guest-${Date.now()}`;
          meta.userName = msg.userName || meta.userName || 'Student';
          meta.role = msg.role || meta.role || 'student';

          if (!channelPlayers.has(nextChannel)) {
            channelPlayers.set(nextChannel, new Map());
          }
          const existingPlayer = channelPlayers.get(nextChannel)!.get(meta.userId);
          channelPlayers.get(nextChannel)!.set(meta.userId, {
            userId: meta.userId,
            userName: meta.userName,
            gameId: existingPlayer?.gameId,
            progress: existingPlayer?.progress ?? 0,
            score: existingPlayer?.score ?? 0,
            finished: existingPlayer?.finished ?? false,
            updatedAt: Date.now(),
          });

          const db = readDb();
          const room = nextChannel !== 'LOBBY' ? db.quizRooms[nextChannel] : undefined;
          const allPlayers = getOnlinePlayersForChannel(nextChannel);
          const scopedScores =
            meta.role === 'student'
              ? db.gameScores.filter((s) => s.userId === meta.userId).slice(0, 30)
              : db.gameScores.slice(0, 30);

          socket.send(
            JSON.stringify({
              type: 'channel:state',
              channel: nextChannel,
              players: scopePlayersForPeer(allPlayers, meta),
              room: room ? scopeQuizRoomForUser(room, { id: meta.userId, role: meta.role }) : null,
              gameScores: scopedScores,
            })
          );

          broadcastChannel(nextChannel, (peer) => ({
            type: 'channel:presence',
            channel: nextChannel,
            players: scopePlayersForPeer(allPlayers, peer),
          }));
          return;
        }

        if (msg.type === 'game:update') {
          const channel = (msg.roomCode || msg.channel || meta.channel || 'LOBBY').toUpperCase();
          const uid = msg.userId || meta.userId;
          if (!uid) return;
          if (!channelPlayers.has(channel)) channelPlayers.set(channel, new Map());

          channelPlayers.get(channel)!.set(uid, {
            userId: uid,
            userName: msg.userName || meta.userName || 'Student',
            gameId: msg.gameId,
            progress: Math.max(0, Math.min(100, Number(msg.progress ?? 0))),
            score: Math.max(0, Number(msg.score ?? 0)),
            finished: Boolean(msg.finished),
            updatedAt: Date.now(),
          });

          if (channel !== 'LOBBY') {
            const db = readDb();
            const room = db.quizRooms[channel];
            if (room && room.participants[uid]) {
              room.participants[uid] = {
                ...room.participants[uid],
                selectedGame: msg.gameId || room.participants[uid].selectedGame,
                gameProgress: Math.max(0, Math.min(100, Number(msg.progress ?? 0))),
                gameScore: Math.max(
                  room.participants[uid].gameScore,
                  Math.max(0, Number(msg.score ?? 0))
                ),
                online: true,
                lastActive: new Date().toTimeString().slice(0, 5),
              };
              writeDb({ ...db, quizRooms: { ...db.quizRooms, [channel]: room } });
              broadcastChannel(channel, (peer) => ({
                type: 'room:updated',
                room: scopeQuizRoomForUser(room, { id: peer.userId, role: peer.role }),
              }));
            }
          }

          const allPlayers = getOnlinePlayersForChannel(channel);
          broadcastChannel(channel, (peer) => ({
            type: 'channel:presence',
            channel,
            players: scopePlayersForPeer(allPlayers, peer),
          }));
        }
      } catch {
        // ignore malformed ws message
      }
    });

    socket.on('close', () => {
      const meta = wsPeers.get(socket);
      wsPeers.delete(socket);
      if (meta?.channel && meta.userId) {
        channelPlayers.get(meta.channel)?.delete(meta.userId);
        const remainingPlayers = getOnlinePlayersForChannel(meta.channel);
        broadcastChannel(meta.channel, (peer) => ({
          type: 'channel:presence',
          channel: meta.channel,
          players: scopePlayersForPeer(remainingPlayers, peer),
        }));
      }
    });
  });

  app.get('/api/games/scores', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    res.json({
      gameScores:
        authUser.role === 'student'
          ? db.gameScores.filter((s) => s.userId === authUser.id)
          : db.gameScores,
      soloGameScores: db.soloGameScores.filter((s) => s.userId === authUser.id),
    });
  });

  app.post('/api/games/scores', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    const { gameId, gameTitle, subject, playMode, score, streak, accuracy, roomCode } =
      req.body as Partial<GameScoreRecord>;
    if (!gameId || !gameTitle || score === undefined) {
      res.status(400).json({ error: 'Invalid game score payload.' });
      return;
    }

    const mode: 'solo' | 'online' = playMode === 'solo' ? 'solo' : 'online';
    const record: GameScoreRecord = {
      id: `gs-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: authUser.id,
      userName: authUser.name,
      gameId,
      gameTitle,
      subject: subject || 'Mixed',
      playMode: mode,
      score: Math.max(0, Math.round(Number(score))),
      streak: Math.max(0, Math.round(Number(streak || 0))),
      accuracy: Math.max(0, Math.min(100, Math.round(Number(accuracy || 0)))),
      roomCode: mode === 'online' ? roomCode?.trim().toUpperCase() || undefined : undefined,
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    };

    if (mode === 'solo') {
      const nextSoloScores = [record, ...db.soloGameScores].slice(0, 150);
      const updated = writeDb({
        ...db,
        soloGameScores: nextSoloScores,
      });
      res.json({
        record,
        gameScores:
          authUser.role === 'student'
            ? updated.gameScores.filter((s) => s.userId === authUser.id)
            : updated.gameScores,
        soloGameScores: updated.soloGameScores.filter((s) => s.userId === authUser.id),
      });
      return;
    }

    const nextRooms = { ...db.quizRooms };
    const normalizedCode = record.roomCode;
    if (normalizedCode && nextRooms[normalizedCode]) {
      const room = nextRooms[normalizedCode];
      const existing = room.participants[authUser.id];
      if (existing) {
        room.participants[authUser.id] = {
          ...existing,
          selectedGame: gameId,
          gameScore: Math.max(existing.gameScore, record.score),
          gameProgress: 100,
          lastActive: new Date().toTimeString().slice(0, 5),
        };
        nextRooms[normalizedCode] = room;
        broadcastChannel(normalizedCode, (peer) => ({
          type: 'room:updated',
          room: scopeQuizRoomForUser(room, { id: peer.userId, role: peer.role }),
        }));
      }
    }

    const nextScores = [record, ...db.gameScores].slice(0, 100);
    const updated = writeDb({
      ...db,
      gameScores: nextScores,
      quizRooms: nextRooms,
    });

    broadcastChannel('LOBBY', (peer) => ({
      type: 'game:score_saved',
      gameScores:
        peer.role === 'student'
          ? updated.gameScores.filter((s) => s.userId === peer.userId)
          : updated.gameScores,
    }));
    if (normalizedCode) {
      broadcastChannel(normalizedCode, (peer) => ({
        type: 'game:score_saved',
        gameScores:
          peer.role === 'student'
            ? updated.gameScores.filter((s) => s.userId === peer.userId)
            : updated.gameScores,
      }));
    }
    res.json({
      record,
      gameScores:
        authUser.role === 'student'
          ? updated.gameScores.filter((s) => s.userId === authUser.id)
          : updated.gameScores,
      soloGameScores: updated.soloGameScores.filter((s) => s.userId === authUser.id),
    });
  });

  app.get('/api/quiz-rooms', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    const rooms = Object.values(db.quizRooms)
      .map((room) => scopeQuizRoomForUser(room, authUser))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ rooms });
  });

  app.post('/api/quiz-rooms', async (req: Request, res: Response) => {
    try {
      const db = readDb();
      const creator = requireAuth(req, res, db);
      if (!creator) return;
      if (
        creator.role !== 'admin' &&
        !(creator.role === 'teacher' && creator.teacherStatus === 'approved')
      ) {
        res.status(403).json({ error: 'Only approved teachers or administrators can create live quiz rooms.' });
        return;
      }

      const {
        title,
        subject,
        unitTitle,
        difficulty,
        questionCount,
        unlockThreshold,
        allowedGames,
        questions,
        originUrl,
      } = req.body as {
        title?: string;
        subject?: Subject;
        unitTitle?: string;
        difficulty?: LiveQuizRoom['difficulty'];
        questionCount?: number;
        unlockThreshold?: number;
        allowedGames?: StudyGameId[];
        questions?: QuizQuestion[];
        originUrl?: string;
      };

      if (!title?.trim() || !subject) {
        res.status(400).json({ error: 'Quiz title and subject are required.' });
        return;
      }

      const safeCount = Math.min(Math.max(Number(questionCount) || 5, 1), 20);
      let roomQuestions = Array.isArray(questions) ? questions.filter((q) => q.prompt?.trim()) : [];

      if (roomQuestions.length === 0) {
        const prompt = [
          `Generate ${safeCount} authentic single-correct JEE Main 2027 Paper 1 multiple-choice questions for a live classroom quiz.`,
          `Subject: ${subject}`,
          unitTitle ? `Unit: ${unitTitle}` : '',
          `Difficulty Level: ${difficulty || 'JEE Main Standard'}`,
          'Each question must have 4 distinct options, one unambiguous correctIndex (0-3), a concise formulaHint, and a clear explanation in human textbook math ($...$).',
        ]
          .filter(Boolean)
          .join('\n');

        const interaction = await createTextInteractionWithFallback({
          input: prompt,
          system_instruction: [
            'You are an NTA JEE Main paper setter creating live classroom quiz questions.',
            MATH_STYLE_INSTRUCTION,
          ].join('\n'),
          generation_config: { thinking_level: 'medium' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                questions: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      prompt: { type: 'string' },
                      options: { type: 'array', items: { type: 'string' } },
                      correctIndex: { type: 'integer' },
                      formulaHint: { type: 'string' },
                      explanation: { type: 'string' },
                      conceptTag: { type: 'string' },
                    },
                    required: [
                      'prompt',
                      'options',
                      'correctIndex',
                      'formulaHint',
                      'explanation',
                      'conceptTag',
                    ],
                  },
                },
              },
              required: ['questions'],
            },
          },
        });
        const parsed = JSON.parse(interaction.output_text?.trim() || '{"questions":[]}');
        roomQuestions = parsed.questions || [];
      }

      if (roomQuestions.length === 0) {
        res.status(500).json({ error: 'Unable to generate questions for the live room.' });
        return;
      }

      const code = generateRoomCode(db.quizRooms);
      const room: LiveQuizRoom = {
        code,
        title: title.trim(),
        subject,
        unitTitle: unitTitle || `${subject} Live Assessment`,
        difficulty: difficulty || 'JEE Main Standard',
        questionCount: roomQuestions.length,
        unlockThreshold: Math.min(Math.max(Number(unlockThreshold) || 2, 1), roomQuestions.length),
        allowedGames:
          allowedGames && allowedGames.length > 0
            ? allowedGames
            : ['formula-sprint', 'memory-match', 'projectile-lab', 'equation-blitz'],
        status: 'active',
        createdById: creator.id,
        createdByName: creator.name,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        questions: roomQuestions,
        participants: {},
      };

      const baseOrigin =
        originUrl?.trim() ||
        process.env.APP_URL ||
        `${req.protocol}://${req.get('host')}`;
      const joinUrl = `${baseOrigin.replace(/\/$/, '')}/?room=${code}`;
      const qrDataUrl = await QRCode.toDataURL(joinUrl, {
        width: 280,
        margin: 2,
        color: { dark: '#0f172a', light: '#ffffff' },
      });

      const updated = writeDb({
        ...db,
        quizRooms: {
          ...db.quizRooms,
          [code]: room,
        },
        auditLogs: appendAuditLog(
          db,
          creator,
          'LIVE_QUIZ_CREATED',
          `${room.title} (${code}, ${room.questionCount} questions)`
        ),
      });

      res.json({ room, joinUrl, qrDataUrl, rooms: Object.values(updated.quizRooms) });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.get('/api/quiz-rooms/:code', async (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    const code = req.params.code.trim().toUpperCase();
    const room = db.quizRooms[code];
    if (!room) {
      res.status(404).json({ error: `Quiz room "${code}" was not found.` });
      return;
    }
    const baseOrigin = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const joinUrl = `${baseOrigin.replace(/\/$/, '')}/?room=${code}`;
    const qrDataUrl = await QRCode.toDataURL(joinUrl, {
      width: 280,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    });
    res.json({ room: scopeQuizRoomForUser(room, authUser), joinUrl, qrDataUrl });
  });

  app.patch('/api/quiz-rooms/:code/status', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    if (
      authUser.role !== 'admin' &&
      !(authUser.role === 'teacher' && authUser.teacherStatus === 'approved')
    ) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    const code = req.params.code.trim().toUpperCase();
    const { status } = req.body as { status?: LiveQuizRoom['status'] };
    const room = db.quizRooms[code];
    if (!room || !status) {
      res.status(404).json({ error: 'Room or status not found.' });
      return;
    }
    const nextRoom: LiveQuizRoom = { ...room, status };
    writeDb({
      ...db,
      quizRooms: { ...db.quizRooms, [code]: nextRoom },
    });
    broadcastChannel(code, (peer) => ({
      type: 'room:updated',
      room: scopeQuizRoomForUser(nextRoom, { id: peer.userId, role: peer.role }),
    }));
    res.json({ room: nextRoom });
  });

  app.post('/api/quiz-rooms/:code/join', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    const code = req.params.code.trim().toUpperCase();
    const room = db.quizRooms[code];
    if (!room) {
      res.status(404).json({ error: `No live quiz room found with code "${code}".` });
      return;
    }
    const uid = authUser.id;
    const existing = room.participants[uid];
    const participant: LiveRoomParticipant = existing
      ? {
          ...existing,
          userName: authUser.name,
          online: true,
          lastActive: new Date().toTimeString().slice(0, 5),
        }
      : {
          userId: uid,
          userName: authUser.name,
          role: authUser.role,
          quizScore: 0,
          answeredCount: 0,
          correctCount: 0,
          gameScore: 0,
          gameProgress: 0,
          online: true,
          lastActive: new Date().toTimeString().slice(0, 5),
        };

    const nextRoom: LiveQuizRoom = {
      ...room,
      participants: {
        ...room.participants,
        [uid]: participant,
      },
    };

    writeDb({
      ...db,
      quizRooms: { ...db.quizRooms, [code]: nextRoom },
    });
    broadcastChannel(code, (peer) => ({
      type: 'room:updated',
      room: scopeQuizRoomForUser(nextRoom, { id: peer.userId, role: peer.role }),
    }));
    res.json({ room: scopeQuizRoomForUser(nextRoom, authUser), participant });
  });

  app.post('/api/quiz-rooms/:code/answer', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    const code = req.params.code.trim().toUpperCase();
    const { questionIndex, selectedIndex } = req.body as {
      questionIndex?: number;
      selectedIndex?: number;
    };
    const room = db.quizRooms[code];
    if (!room) {
      res.status(404).json({ error: 'Quiz room not found.' });
      return;
    }
    const qIdx = Number(questionIndex);
    const question = room.questions[qIdx];
    if (!question) {
      res.status(400).json({ error: 'Invalid question index.' });
      return;
    }
    const isCorrect = Number(selectedIndex) === question.correctIndex;
    const prev = room.participants[authUser.id] || {
      userId: authUser.id,
      userName: authUser.name,
      role: authUser.role,
      quizScore: 0,
      answeredCount: 0,
      correctCount: 0,
      gameScore: 0,
      gameProgress: 0,
      online: true,
      lastActive: new Date().toTimeString().slice(0, 5),
    };

    const nextParticipant: LiveRoomParticipant = {
      ...prev,
      quizScore: Math.max(0, prev.quizScore + (isCorrect ? 4 : -1)),
      answeredCount: Math.max(prev.answeredCount, qIdx + 1),
      correctCount: prev.correctCount + (isCorrect ? 1 : 0),
      online: true,
      lastActive: new Date().toTimeString().slice(0, 5),
    };

    const nextRoom: LiveQuizRoom = {
      ...room,
      participants: {
        ...room.participants,
        [authUser.id]: nextParticipant,
      },
    };

    writeDb({
      ...db,
      quizRooms: { ...db.quizRooms, [code]: nextRoom },
    });
    broadcastChannel(code, (peer) => ({
      type: 'room:updated',
      room: scopeQuizRoomForUser(nextRoom, { id: peer.userId, role: peer.role }),
    }));
    res.json({ room: scopeQuizRoomForUser(nextRoom, authUser), isCorrect, participant: nextParticipant });
  });

  // =========================================================
  // STUDY CALENDAR & .ICS EXPORT API
  // =========================================================

  app.get('/api/calendar/events', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    res.json(db.calendarEvents);
  });

  app.post('/api/calendar/events', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    const { title, subject, date, startTime, durationMinutes, notes } = req.body as Partial<CalendarEvent>;
    if (!title?.trim() || !date) {
      res.status(400).json({ error: 'Title and date are required.' });
      return;
    }
    const event: CalendarEvent = {
      id: `cal-${Date.now()}`,
      title: title.trim(),
      subject: subject || 'Physics',
      date,
      startTime: startTime || '17:00',
      durationMinutes: Number(durationMinutes) || 60,
      notes: (notes || '').trim(),
      completed: false,
    };
    const updated = writeDb({
      ...db,
      calendarEvents: [...db.calendarEvents, event].sort((a, b) =>
        `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)
      ),
    });
    res.json(updated.calendarEvents);
  });

  app.patch('/api/calendar/events/:id', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    const { id } = req.params;
    const patch = req.body as Partial<CalendarEvent>;
    const updated = writeDb({
      ...db,
      calendarEvents: db.calendarEvents.map((ev) => (ev.id === id ? { ...ev, ...patch } : ev)),
    });
    res.json(updated.calendarEvents);
  });

  app.delete('/api/calendar/events/:id', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    const { id } = req.params;
    const updated = writeDb({
      ...db,
      calendarEvents: db.calendarEvents.filter((ev) => ev.id !== id),
    });
    res.json(updated.calendarEvents);
  });

  app.post('/api/calendar/import-sprint', (req: Request, res: Response) => {
    const db = readDb();
    const authUser = requireAuth(req, res, db);
    if (!authUser) return;
    const { startDate } = req.body as { startDate?: string };
    if (!db.studyPlan || !db.studyPlan.days.length) {
      res.status(400).json({ error: 'Generate an AI Study Sprint first before scheduling it.' });
      return;
    }
    const baseMs = startDate ? new Date(`${startDate}T00:00:00`).getTime() : Date.now();
    const created: CalendarEvent[] = [];

    db.studyPlan.days.forEach((day, dayIdx) => {
      const dateStr = new Date(baseMs + dayIdx * 86400000).toISOString().slice(0, 10);
      let hourCursor = 9;
      day.blocks.forEach((blk, bIdx) => {
        const subNorm: CalendarEvent['subject'] =
          blk.subject.toLowerCase().includes('chem')
            ? 'Chemistry'
            : blk.subject.toLowerCase().includes('math')
              ? 'Mathematics'
              : blk.subject.toLowerCase().includes('phy')
                ? 'Physics'
                : 'Revision';
        const durMins = Math.max(30, Math.round((blk.durationHours || 1) * 60));
        created.push({
          id: `cal-sprint-${Date.now()}-${dayIdx}-${bIdx}`,
          title: `${day.dayLabel}: ${blk.subject} — ${blk.task.slice(0, 64)}`,
          subject: subNorm,
          date: dateStr,
          startTime: `${String(Math.min(hourCursor, 21)).padStart(2, '0')}:00`,
          durationMinutes: durMins,
          notes: `${day.theme}: ${blk.task}`,
          completed: false,
        });
        hourCursor += Math.max(1, Math.ceil(durMins / 60));
      });
    });

    const updated = writeDb({
      ...db,
      calendarEvents: [...db.calendarEvents, ...created].sort((a, b) =>
        `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)
      ),
    });
    res.json(updated.calendarEvents);
  });

  app.get('/api/calendar/export.ics', (_req: Request, res: Response) => {
    const events = readDb().calendarEvents;
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//JEEVERSE AI//Study Schedule//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
    ];
    for (const ev of events) {
      const dtStart = toIcsTimestamp(ev.date, ev.startTime, 0);
      const dtEnd = toIcsTimestamp(ev.date, ev.startTime, ev.durationMinutes);
      lines.push(
        'BEGIN:VEVENT',
        `UID:${ev.id}@jeeverse.ai`,
        `DTSTAMP:${toIcsTimestamp(new Date().toISOString().slice(0, 10), '00:00', 0)}`,
        `DTSTART:${dtStart}`,
        `DTEND:${dtEnd}`,
        `SUMMARY:${ev.title.replace(/\n/g, ' ')}`,
        `DESCRIPTION:${(ev.subject + ' — ' + ev.notes).replace(/\n/g, ' ')}`,
        'END:VEVENT'
      );
    }
    lines.push('END:VCALENDAR');

    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="jeeverse-study-schedule.ics"');
    res.send(lines.join('\r\n'));
  });

  // =========================================================
  // YOUTUBE LECTURE DISCOVERY & GOOGLE SEARCH GROUNDING
  // =========================================================

  app.post('/api/youtube/search', async (req: Request, res: Response) => {
    try {
      const { query, subject } = req.body as { query?: string; subject?: string };
      if (!query?.trim()) {
        res.status(400).json({ error: 'Search query is required.' });
        return;
      }

      const fullQuery = `${query.trim()} ${subject || ''} JEE Main lecture`;
      const resultsMap = new Map<string, YouTubeVideoResult>();

      // Source 1: Direct YouTube ytInitialData extraction (includes channel & view counts)
      const scrapedVideos = await scrapeYouTubeVideos(fullQuery);
      for (const vid of scrapedVideos) {
        resultsMap.set(vid.videoId, vid);
      }

      // Source 2: Google Search grounding enrichment if fewer than 4 videos matched
      if (
        resultsMap.size < 4 &&
        process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      ) {
        try {
          const ai = getGeminiClient();
          const interaction = await ai.interactions.create(
            {
              model: MODEL_LITE,
              input: `Find popular educational YouTube lecture videos for JEE Main preparation on: ${fullQuery}. Include youtube.com/watch links.`,
              tools: [{ type: 'google_search' }],
              store: false,
            },
            NO_RETRY_OPTS
          );
          const extraIds: string[] = [];
          for (const step of interaction.steps ?? []) {
            if (step.type === 'model_output') {
              for (const block of step.content ?? []) {
                if (block.type === 'text') {
                  for (const ann of block.annotations ?? []) {
                    if (ann.type === 'url_citation' && ann.url) {
                      const id = extractYouTubeId(ann.url);
                      if (id && !resultsMap.has(id) && !extraIds.includes(id)) {
                        extraIds.push(id);
                      }
                    }
                  }
                }
              }
            }
          }
          const extraOembeds = await Promise.all(
            extraIds.slice(0, 6).map((id) => fetchYouTubeOembed(id))
          );
          for (const vid of extraOembeds) {
            if (vid && !resultsMap.has(vid.videoId)) {
              resultsMap.set(vid.videoId, vid);
            }
          }
        } catch {
          // continue with scraped videos
        }
      }

      const videos = sortYouTubeByDemand(Array.from(resultsMap.values())).slice(0, 12);
      res.json({ videos });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to search YouTube lectures.',
      });
    }
  });

  const TRUSTED_ACADEMIC_DOMAINS = [
    'nta.ac.in',
    'jeemain.nta.nic.in',
    'ncert.nic.in',
    'epathshala.nic.in',
    'nptel.ac.in',
    'swayam.gov.in',
    'mit.edu',
    'ocw.mit.edu',
    'openstax.org',
    'khanacademy.org',
    'libretexts.org',
    'chem.libretexts.org',
    'math.libretexts.org',
    'phys.libretexts.org',
    'phet.colorado.edu',
    'tutorial.math.lamar.edu',
    'geogebra.org',
    'desmos.com',
    'brilliant.org',
    'wikipedia.org',
    'britannica.com',
    'iitk.ac.in',
    'iitb.ac.in',
    'iitd.ac.in',
    'iitm.ac.in',
    'iisc.ac.in',
  ];

  const enrichGroundedSource = (rawUrl: string, rawTitle?: string): GroundedSource | null => {
    try {
      const parsed = new URL(rawUrl.trim());
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
      const domain = parsed.hostname.replace(/^www\./, '').toLowerCase();
      if (!domain || domain.includes('localhost')) return null;
      const trusted = TRUSTED_ACADEMIC_DOMAINS.some(
        (d) => domain === d || domain.endsWith(`.${d}`)
      );
      const cleanTitle =
        rawTitle && rawTitle.trim() && !rawTitle.startsWith('http')
          ? rawTitle.trim()
          : `${domain} — Educational Reference`;
      return {
        url: parsed.toString(),
        title: cleanTitle,
        domain,
        trusted,
      };
    } catch {
      return null;
    }
  };

  app.post('/api/google/search', async (req: Request, res: Response) => {
    try {
      const { query, referenceUrl } = req.body as { query?: string; referenceUrl?: string };
      if (!query?.trim()) {
        res.status(400).json({ error: 'Please enter a JEE research or PYQ question.' });
        return;
      }

      const tools: Array<{ type: 'google_search' } | { type: 'url_context' }> = [
        { type: 'google_search' },
      ];
      let prompt = query.trim();
      if (referenceUrl?.trim()) {
        if (!isSafeHttpUrl(referenceUrl)) {
          res.status(400).json({ error: 'Reference URL must start with http:// or https://.' });
          return;
        }
        tools.push({ type: 'url_context' });
        prompt = `${prompt}\n\nAlso reference this URL if helpful: ${referenceUrl.trim()}`;
      }

      const sysInstruction = [
        'You are an academic research assistant for JEE Main 2027 aspirants.',
        'Prioritize official, trusted academic sources such as NTA (jeemain.nta.nic.in / nta.ac.in), NCERT (ncert.nic.in), NPTEL (nptel.ac.in), MIT OpenCourseWare (ocw.mit.edu), OpenStax (openstax.org), LibreTexts (chem.libretexts.org), PhET (phet.colorado.edu), Khan Academy (khanacademy.org), and Paul\'s Online Math Notes (tutorial.math.lamar.edu).',
        MATH_STYLE_INSTRUCTION,
      ].join('\n');

      let interaction: Awaited<ReturnType<typeof createTextInteractionWithFallback>>;
      let usedSearchFallback = false;

      try {
        interaction = await createTextInteractionWithFallback({
          input: prompt,
          system_instruction: sysInstruction,
          tools,
          store: false,
        });
      } catch (err) {
        if (!isQuotaOrRateError(err)) throw err;
        usedSearchFallback = true;
        interaction = await createTextInteractionWithFallback(
          {
            input: prompt,
            system_instruction: sysInstruction,
            store: false,
          },
          false
        );
      }

      const sourceMap = new Map<string, GroundedSource>();
      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              for (const ann of block.annotations ?? []) {
                if (ann.type === 'url_citation' && ann.url && !sourceMap.has(ann.url)) {
                  const enriched = enrichGroundedSource(ann.url, ann.title);
                  if (enriched) sourceMap.set(enriched.url, enriched);
                }
              }
            }
          }
        }
      }

      const sortedSources = Array.from(sourceMap.values()).sort(
        (a, b) => Number(Boolean(b.trusted)) - Number(Boolean(a.trusted))
      );

      res.json({
        answer: interaction.output_text || '',
        sources: sortedSources,
        note: usedSearchFallback
          ? 'Live web citations temporarily reached the daily search limit; showing direct academic summary.'
          : undefined,
      });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // =========================================================
  // MULTI-MODEL AI ENDPOINTS
  // =========================================================

  // 1. Streaming AI STEM Tutor (with automatic fast fallback + server chat persistence)
  app.post('/api/ai/tutor', async (req: Request, res: Response) => {
    try {
      const { messages, subject, unitTitle, topicTitle, mode, userId } = req.body as {
        messages?: Array<{ role: 'user' | 'assistant'; text: string }>;
        subject?: string;
        unitTitle?: string;
        topicTitle?: string;
        mode?: 'socratic' | 'step-by-step' | 'exam-shortcut';
        userId?: string;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: 'Please provide a question or conversation history.' });
        return;
      }

      const contextLines: string[] = [];
      if (subject) contextLines.push(`Subject: ${subject}`);
      if (unitTitle) contextLines.push(`Syllabus Unit: ${unitTitle}`);
      if (topicTitle) contextLines.push(`Topic: ${topicTitle}`);

      const modeInstruction =
        mode === 'socratic'
          ? 'Guide the student with targeted hints and probing questions before revealing the final answer.'
          : mode === 'exam-shortcut'
            ? 'Prioritize fast JEE Main exam techniques: dimensional analysis, limiting cases, symmetry, and shortcut formulas.'
            : 'Provide a clear, rigorous step-by-step derivation and numerical solution.';

      const systemInstruction = [
        'You are JEEVERSE AI Tutor, an expert IIT-JEE Physics, Chemistry, and Mathematics teacher.',
        MATH_STYLE_INSTRUCTION,
        'Highlight common NTA JEE Main pitfalls and verify units/sign conventions.',
        modeInstruction,
        contextLines.length ? `Active syllabus focus — ${contextLines.join(' | ')}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const transcript = messages
        .slice(-10)
        .map((m) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.text}`)
        .join('\n\n');

      const ai = getGeminiClient();
      const openStream = async (useLite: boolean) => {
        const model = useLite ? MODEL_LITE : MODEL_TEXT;
        return await ai.interactions.create(
          {
            model,
            input: transcript,
            system_instruction: systemInstruction,
            ...(useLite ? {} : { generation_config: { thinking_level: 'medium' } }),
            stream: true,
            store: false,
          } as Parameters<typeof ai.interactions.create>[0],
          NO_RETRY_OPTS
        );
      };

      let stream: Awaited<ReturnType<typeof openStream>>;
      if (Date.now() > hydrogenCooldownUntil) {
        try {
          stream = await openStream(false);
        } catch (err) {
          if (!isQuotaOrRateError(err)) throw err;
          hydrogenCooldownUntil = Date.now() + 10 * 60 * 1000;
          stream = await openStream(true);
        }
      } else {
        stream = await openStream(true);
      }

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');

      let fullReply = '';
      for await (const event of stream as AsyncIterable<Record<string, any>>) {
        if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
          fullReply += event.delta.text;
          res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
        } else if (
          event.event_type === 'interaction.completed' &&
          fullReply.length === 0 &&
          event.interaction?.output_text
        ) {
          fullReply += event.interaction.output_text;
          res.write(`data: ${JSON.stringify({ delta: event.interaction.output_text })}\n\n`);
        }
      }

      if (fullReply.length === 0) {
        const fallback = await createTextInteractionWithFallback(
          {
            input: transcript,
            system_instruction: systemInstruction,
            store: false,
          },
          false
        );
        if (fallback.output_text) {
          fullReply = fallback.output_text;
          res.write(`data: ${JSON.stringify({ delta: fallback.output_text })}\n\n`);
        }
      }

      if (fullReply.length === 0) {
        res.write(
          `data: ${JSON.stringify({ error: 'No response was returned. Please try rephrasing your question.' })}\n\n`
        );
      } else {
        if (userId?.trim()) {
          const db = readDb();
          const nowTime = new Date().toTimeString().slice(0, 5);
          const storedHistory: ChatMessage[] = [
            ...messages.map((m, idx) => ({
              id: `msg-sync-${Date.now()}-${idx}`,
              role: (m.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
              text: m.text,
              timestamp: nowTime,
            })),
            {
              id: `msg-a-${Date.now()}`,
              role: 'assistant' as const,
              text: fullReply,
              timestamp: nowTime,
            },
          ].slice(-60);
          writeDb({
            ...db,
            chatHistoryByUser: {
              ...db.chatHistoryByUser,
              [userId.trim()]: storedHistory,
            },
          });
        }
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      }
      res.end();
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      if (!res.headersSent) {
        res.status(status).json({ error: message });
      } else {
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        res.end();
      }
    }
  });

  // 2. Adaptive JEE Practice Quiz Generator
  app.post('/api/ai/quiz', async (req: Request, res: Response) => {
    try {
      const { subject, unitTitle, topicTitle, difficulty, count } = req.body as {
        subject?: string;
        unitTitle?: string;
        topicTitle?: string;
        difficulty?: string;
        count?: number;
      };

      const safeCount = Math.min(Math.max(Number(count) || 5, 1), 20);

      const prompt = [
        `Generate ${safeCount} authentic single-correct JEE Main 2027 Paper 1 multiple-choice questions.`,
        `Subject: ${subject || 'Physics'}`,
        unitTitle ? `Unit: ${unitTitle}` : '',
        topicTitle ? `Topic Focus: ${topicTitle}` : '',
        `Difficulty Level: ${difficulty || 'JEE Main Standard'}`,
        'Each question must have 4 distinct, realistic options with common JEE distractor traps, one unambiguous correct option index (0-3), a concise formula hint, and a clear step-by-step solution written in human textbook math format ($...$).',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await createTextInteractionWithFallback({
        input: prompt,
        system_instruction: [
          'You are an NTA JEE Main paper setter. Create mathematically accurate, unambiguous questions with verified numerical calculations.',
          MATH_STYLE_INSTRUCTION,
        ].join('\n'),
        generation_config: { thinking_level: 'medium' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    prompt: { type: 'string' },
                    options: { type: 'array', items: { type: 'string' } },
                    correctIndex: { type: 'integer' },
                    formulaHint: { type: 'string' },
                    explanation: { type: 'string' },
                    conceptTag: { type: 'string' },
                  },
                  required: [
                    'prompt',
                    'options',
                    'correctIndex',
                    'formulaHint',
                    'explanation',
                    'conceptTag',
                  ],
                },
              },
            },
            required: ['questions'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{"questions":[]}');
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. Topic Concept Breakdown
  app.post('/api/ai/explain', async (req: Request, res: Response) => {
    try {
      const { subject, unitTitle, topicTitle } = req.body as {
        subject?: string;
        unitTitle?: string;
        topicTitle?: string;
      };

      if (!topicTitle) {
        res.status(400).json({ error: 'Topic title is required.' });
        return;
      }

      const interaction = await createTextInteractionWithFallback({
        input: `Create a high-yield JEE Main 2027 revision brief for:\nSubject: ${subject || 'STEM'}\nUnit: ${unitTitle || ''}\nTopic: ${topicTitle}`,
        system_instruction: [
          'You are a top JEE academic author. Produce concise, crystal-clear revision notes with accurate formulas, JEE trap warnings, and one worked numerical example in human textbook math notation ($...$).',
          MATH_STYLE_INSTRUCTION,
        ].join('\n'),
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              coreIdea: { type: 'string' },
              keyFormulas: { type: 'array', items: { type: 'string' } },
              commonTrap: { type: 'string' },
              workedExample: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  solution: { type: 'string' },
                },
                required: ['question', 'solution'],
              },
            },
            required: ['coreIdea', 'keyFormulas', 'commonTrap', 'workedExample'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 4. Personalized 7-Day JEE Study Sprint Planner
  app.post('/api/ai/planner', async (req: Request, res: Response) => {
    try {
      const { targetExam, dailyHours, focusSubjects, pendingUnits, targetScore } = req.body as {
        targetExam?: string;
        dailyHours?: number;
        focusSubjects?: string[];
        pendingUnits?: string[];
        targetScore?: number;
      };

      const prompt = [
        `Build a focused 7-day JEE Main study sprint schedule.`,
        `Target Exam Window: ${targetExam || 'JEE Main 2027 Session 1'}`,
        `Daily Available Hours: ${dailyHours || 6} hours/day`,
        `Target Score: ${targetScore || 240}/300`,
        `Subjects Focus: ${(focusSubjects || ['Physics', 'Chemistry', 'Mathematics']).join(', ')}`,
        pendingUnits && pendingUnits.length
          ? `Priority Incomplete Syllabus Units: ${pendingUnits.slice(0, 10).join('; ')}`
          : '',
        'Balance concept revision, PYQ problem-solving blocks, and active recall checks.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await createTextInteractionWithFallback({
        input: prompt,
        system_instruction:
          'You are an academic strategist for JEE aspirants. Create actionable, realistic daily study blocks without overloading hours.',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              strategySummary: { type: 'string' },
              days: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    dayLabel: { type: 'string' },
                    theme: { type: 'string' },
                    blocks: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          subject: { type: 'string' },
                          durationHours: { type: 'number' },
                          task: { type: 'string' },
                        },
                        required: ['subject', 'durationHours', 'task'],
                      },
                    },
                  },
                  required: ['dayLabel', 'theme', 'blocks'],
                },
              },
            },
            required: ['strategySummary', 'days'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{"strategySummary":"","days":[]}');
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 5. Instant Active-Recall Flashcards
  app.post('/api/ai/flashcards', async (req: Request, res: Response) => {
    try {
      const { subject, unitTitle } = req.body as { subject?: string; unitTitle?: string };
      if (!unitTitle) {
        res.status(400).json({ error: 'Unit title is required.' });
        return;
      }

      const interaction = await createTextInteractionWithFallback(
        {
          input: `Create 6 concise active-recall JEE Main flashcards for ${subject || 'Physics'} — ${unitTitle}.`,
          system_instruction: [
            'Generate crisp, high-retention JEE flashcards with a recall prompt on the front, concise explanation on the back, and key formula if applicable.',
            MATH_STYLE_INSTRUCTION,
          ].join('\n'),
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                cards: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      front: { type: 'string' },
                      back: { type: 'string' },
                      formula: { type: 'string' },
                    },
                    required: ['front', 'back'],
                  },
                },
              },
              required: ['cards'],
            },
          },
        },
        false
      );

      const parsed = JSON.parse(interaction.output_text?.trim() || '{"cards":[]}');
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 6. Audio Revision TTS (gemini-3.8-flash-lite-tts via v1beta audioAi)
  app.post('/api/ai/tts', async (req: Request, res: Response) => {
    try {
      const { text } = req.body as { text?: string };
      if (!text?.trim()) {
        res.status(400).json({ error: 'Text is required for audio readout.' });
        return;
      }

      const audioAi = getAudioGeminiClient();
      const cleanText = cleanTextForSpeech(text);

      const interaction = await audioAi.interactions.create(
        {
          model: MODEL_TTS,
          input: [
            {
              type: 'text',
              text: cleanText,
              annotations: [
                {
                  type: 'speech_metadata',
                  style: 'Clear, encouraging science and mathematics tutor',
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [{ language: 'en-US', voice: 'Kore' }],
          },
          store: false,
        },
        NO_RETRY_OPTS
      );

      const audio = interaction.output_audio;
      if (!audio?.data) {
        throw new Error('No audio returned from speech synthesis.');
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
      });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 7. Voice Doubt Transcription (gemini-3.5-transcribe via v1beta audioAi)
  app.post('/api/ai/transcribe', async (req: Request, res: Response) => {
    try {
      const { audioBase64, mimeType } = req.body as {
        audioBase64?: string;
        mimeType?: string;
      };
      if (!audioBase64) {
        res.status(400).json({ error: 'Audio recording data is required.' });
        return;
      }

      const audioAi = getAudioGeminiClient();
      const interaction = await audioAi.interactions.create(
        {
          model: MODEL_TRANSCRIBE,
          input: [
            {
              type: 'audio',
              data: audioBase64,
              mime_type: mimeType || 'audio/webm',
            },
            {
              type: 'text',
              text: 'Transcribe this student academic question clearly, preserving physics, chemistry, and math terms.',
            },
          ],
          store: false,
        },
        NO_RETRY_OPTS
      );

      res.json({ text: interaction.output_text?.trim() || '' });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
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
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`JEEVERSE AI server + WebSocket listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
