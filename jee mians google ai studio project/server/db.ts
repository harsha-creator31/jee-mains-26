import fs from 'node:fs';
import path from 'node:path';
import { INITIAL_RESOURCES, INITIAL_SYLLABUS, INITIAL_USERS } from '../src/data/syllabus.ts';
import type {
  AppNotification,
  AuditEntry,
  CalendarEvent,
  ChatMessage,
  GameScoreRecord,
  LearningResource,
  LiveQuizRoom,
  LoginRecord,
  QuizAttempt,
  StudySprintPlan,
  SyllabusUnit,
  TopicMastery,
  UserAccount,
} from '../src/types.ts';

export interface UserCredentialRecord {
  passwordHash?: string;
  teacherAccessHash?: string;
}

export interface BackendDatabase {
  users: UserAccount[];
  adminPasswordHash?: string;
  credentialsByUser: Record<string, UserCredentialRecord>;
  syllabus: SyllabusUnit[];
  resources: LearningResource[];
  masteryMap: Record<string, TopicMastery>;
  progressByUser: Record<string, Record<string, TopicMastery>>;
  chatHistoryByUser: Record<string, ChatMessage[]>;
  loginHistory: LoginRecord[];
  quizHistory: QuizAttempt[];
  quizHistoryByUser: Record<string, QuizAttempt[]>;
  gameScores: GameScoreRecord[];
  soloGameScores: GameScoreRecord[];
  quizRooms: Record<string, LiveQuizRoom>;
  studyPlan: StudySprintPlan | null;
  calendarEvents: CalendarEvent[];
  notifications: AppNotification[];
  auditLogs: AuditEntry[];
}

const DB_FILE = path.resolve(process.cwd(), '.jeeverse-db.json');

export function createDefaultWelcomeChat(): ChatMessage[] {
  return [
    {
      id: 'msg-welcome',
      role: 'assistant',
      text: 'Welcome to JEEVERSE AI Tutor. Choose a Subject and Chapter Name above, then type or record any Physics, Chemistry, or Mathematics doubt.',
      timestamp: new Date().toTimeString().slice(0, 5),
    },
  ];
}

function createDefaultDb(): BackendDatabase {
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const dayAfter = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);

  return {
    users: INITIAL_USERS,
    adminPasswordHash: undefined,
    credentialsByUser: {},
    syllabus: INITIAL_SYLLABUS,
    resources: INITIAL_RESOURCES,
    masteryMap: {},
    progressByUser: {},
    chatHistoryByUser: {},
    loginHistory: [],
    quizHistory: [],
    quizHistoryByUser: {},
    gameScores: [],
    soloGameScores: [],
    quizRooms: {},
    studyPlan: null,
    calendarEvents: [
      {
        id: 'cal-1',
        title: 'Rotational Dynamics PYQ Drill (2021-2026)',
        subject: 'Physics',
        date: today,
        startTime: '17:00',
        durationMinutes: 90,
        notes: 'Focus on rolling without slipping and angular momentum conservation.',
        completed: false,
      },
      {
        id: 'cal-2',
        title: 'Ionic Equilibrium Buffer Numericals',
        subject: 'Chemistry',
        date: tomorrow,
        startTime: '18:30',
        durationMinutes: 60,
        notes: 'Review Henderson-Hasselbalch approximations and Ksp common-ion traps.',
        completed: false,
      },
      {
        id: 'cal-3',
        title: 'Definite Integration Full Timed Set',
        subject: 'Mathematics',
        date: dayAfter,
        startTime: '09:30',
        durationMinutes: 90,
        notes: 'Practice King property and Leibniz rule integrals under exam timing.',
        completed: false,
      },
    ],
    notifications: [
      {
        id: 'notif-1',
        targetRole: 'admin',
        title: 'Teacher Verification Pending',
        message: 'Dr. Meera Iyer applied for Chemistry Educator access.',
        createdAt: '2026-12-14',
        read: false,
      },
      {
        id: 'notif-2',
        targetRole: 'admin',
        title: '2 Resources Awaiting Review',
        message: 'New Chemistry and Mathematics study links are ready in the moderation queue.',
        createdAt: '2026-12-15',
        read: false,
      },
      {
        id: 'notif-3',
        targetRole: 'student',
        title: 'Connected Tools Ready',
        message: 'Use the Study Calendar, YouTube Lectures, Web Research, and AI Tutor from the sidebar.',
        createdAt: today,
        read: false,
      },
    ],
    auditLogs: [
      {
        id: 'aud-1',
        actor: 'Harsha Damireddy',
        role: 'admin',
        action: 'SYLLABUS_PUBLISHED',
        detail: 'Published JEE Main 2027 Paper 1 syllabus catalog.',
        timestamp: '2026-12-10 09:15',
      },
      {
        id: 'aud-2',
        actor: 'Prof. R. Narayanan',
        role: 'teacher',
        action: 'RESOURCE_SUBMITTED',
        detail: 'Submitted MIT OCW 8.01: Rotational Dynamics & Torque',
        timestamp: '2026-12-12 14:20',
      },
    ],
  };
}

let cachedDb: BackendDatabase | null = null;

export function readDb(): BackendDatabase {
  if (cachedDb) return cachedDb;
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<BackendDatabase>;
      const defaults = createDefaultDb();
      const mergedResources = parsed.resources?.length ? parsed.resources : defaults.resources;
      const hasRes0 = mergedResources.some((r) => r.id === 'res-0');
      const finalResources = hasRes0 ? mergedResources : [defaults.resources[0], ...mergedResources];
      const rawUsers = parsed.users?.length ? parsed.users : defaults.users;
      const existingCreds = parsed.credentialsByUser ?? {};
      // Remove legacy passwordless demo accounts unless they now have credentials
      const migratedUsers = rawUsers
        .filter((u) => {
          if (u.id === 'usr-student-1' && !existingCreds[u.id]?.passwordHash) return false;
          if (u.id === 'usr-teacher-1' && !existingCreds[u.id]?.passwordHash) return false;
          return true;
        })
        .map((u) => {
          if (u.id === 'usr-teacher-2' && !u.teacherProfile) {
            const seedTeacher = defaults.users.find((d) => d.id === 'usr-teacher-2');
            return seedTeacher ? { ...u, teacherProfile: seedTeacher.teacherProfile } : u;
          }
          return u;
        });

      const finalUsers = migratedUsers.some((u) => u.role === 'admin')
        ? migratedUsers
        : [defaults.users[0], ...migratedUsers];

      const progressByUser = { ...(parsed.progressByUser ?? {}) };
      if (!existingCreds['usr-student-1']?.passwordHash) {
        delete progressByUser['usr-student-1'];
      }

      cachedDb = {
        ...defaults,
        ...parsed,
        users: finalUsers,
        adminPasswordHash: parsed.adminPasswordHash,
        credentialsByUser: existingCreds,
        syllabus: parsed.syllabus?.length ? parsed.syllabus : defaults.syllabus,
        resources: finalResources,
        calendarEvents: parsed.calendarEvents ?? defaults.calendarEvents,
        masteryMap: {},
        progressByUser,
        chatHistoryByUser: parsed.chatHistoryByUser ?? {},
        loginHistory: parsed.loginHistory ?? [],
        quizHistory: [],
        quizHistoryByUser: parsed.quizHistoryByUser ?? {},
        gameScores: (parsed.gameScores ?? []).filter((g) => g.userId !== 'usr-student-1'),
        soloGameScores: parsed.soloGameScores ?? [],
        quizRooms: parsed.quizRooms ?? defaults.quizRooms,
        notifications: parsed.notifications ?? defaults.notifications,
        auditLogs: parsed.auditLogs ?? defaults.auditLogs,
      };
      return cachedDb;
    }
  } catch {
    // fallback to defaults if corrupt
  }
  cachedDb = createDefaultDb();
  writeDb(cachedDb);
  return cachedDb;
}

export function writeDb(nextDb: BackendDatabase): BackendDatabase {
  cachedDb = nextDb;
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(nextDb, null, 2), 'utf-8');
  } catch {
    // ignore ephemeral disk write failures
  }
  return cachedDb;
}

export function sanitizeUserForClient(db: BackendDatabase, user: UserAccount): UserAccount {
  return {
    ...user,
    hasTeacherAccessPass: Boolean(db.credentialsByUser?.[user.id]?.teacherAccessHash),
  };
}

export function getUserProgress(db: BackendDatabase, userId: string): Record<string, TopicMastery> {
  return db.progressByUser[userId] || {};
}

export function getUserQuizHistory(db: BackendDatabase, userId: string): QuizAttempt[] {
  return db.quizHistoryByUser[userId] || [];
}

export function getUserChatHistory(db: BackendDatabase, userId: string): ChatMessage[] {
  const existing = db.chatHistoryByUser[userId];
  return existing && existing.length > 0 ? existing : createDefaultWelcomeChat();
}

export function appendLoginRecord(
  db: BackendDatabase,
  user: UserAccount,
  action: LoginRecord['action'],
  device: string
): LoginRecord[] {
  const entry: LoginRecord = {
    id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    role: user.role,
    action,
    device: device || 'Web Browser',
    timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
  };
  return [entry, ...db.loginHistory].slice(0, 100);
}

export function appendAuditLog(
  db: BackendDatabase,
  actor: UserAccount,
  action: string,
  detail: string
): AuditEntry[] {
  const entry: AuditEntry = {
    id: `aud-${Date.now()}`,
    actor: actor.name,
    role: actor.role,
    action,
    detail,
    timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
  };
  return [entry, ...db.auditLogs].slice(0, 50);
}
