import fs from 'node:fs';
import path from 'node:path';
import { INITIAL_RESOURCES, INITIAL_SYLLABUS, INITIAL_USERS } from '../src/data/syllabus.ts';
import type {
  AdminStudentStats,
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

function mergeSyllabusConcepts(existing: SyllabusUnit[] | undefined, defaults: SyllabusUnit[]): SyllabusUnit[] {
  if (!existing?.length) return defaults;
  const defaultUnitMap = new Map(defaults.map((u) => [u.id, u]));
  return existing.map((unit) => {
    const defUnit = defaultUnitMap.get(unit.id);
    if (!defUnit) return unit;
    const defTopicMap = new Map(defUnit.topics.map((t) => [t.id, t]));
    return {
      ...unit,
      topics: unit.topics.map((topic) => {
        const defTopic = defTopicMap.get(topic.id);
        if (!defTopic) return topic;
        return {
          ...topic,
          subConcepts:
            topic.subConcepts && topic.subConcepts.length > 0
              ? topic.subConcepts
              : defTopic.subConcepts,
        };
      }),
    };
  });
}

function mergeVerifiedInitialResources(existing: LearningResource[] | undefined): LearningResource[] {
  const defaultMap = new Map(INITIAL_RESOURCES.map((r) => [r.id, r]));
  const current = existing?.length ? existing : [];
  const customOrUpdated = current
    .filter((r) => !defaultMap.has(r.id))
    .map((r) => r);
  return [...INITIAL_RESOURCES, ...customOrUpdated];
}

export function readDb(): BackendDatabase {
  if (cachedDb) return cachedDb;
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<BackendDatabase>;
      const defaults = createDefaultDb();
      const finalResources = mergeVerifiedInitialResources(parsed.resources);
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
        syllabus: mergeSyllabusConcepts(parsed.syllabus, defaults.syllabus),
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

export function toPublicFacultyAccount(user: UserAccount): UserAccount {
  const tp = user.teacherProfile;
  return {
    id: user.id,
    name: user.name,
    email: '',
    role: 'teacher',
    teacherStatus: user.teacherStatus,
    createdAt: user.createdAt,
    teacherProfile: tp
      ? {
          primarySubject: tp.primarySubject,
          additionalSubjects: tp.additionalSubjects,
          joiningYear: tp.joiningYear,
          experienceYears: tp.experienceYears,
          highestQualification: tp.highestQualification,
          university: tp.university,
          currentInstitution: tp.currentInstitution,
          designation: tp.designation,
          specializations: tp.specializations,
          certifications: tp.certifications,
          resumeSummary: tp.resumeSummary,
          portfolioUrl: tp.portfolioUrl,
          credentialsVerified: tp.credentialsVerified,
          verifiedBy: tp.verifiedBy,
          verifiedAt: tp.verifiedAt,
        }
      : undefined,
  };
}

export function getAdminStudentStats(db: BackendDatabase): Record<string, AdminStudentStats> {
  const stats: Record<string, AdminStudentStats> = {};
  for (const u of db.users) {
    if (u.role !== 'student') continue;
    const progress = db.progressByUser[u.id] || {};
    const statuses = Object.values(progress);
    const quizzes = db.quizHistoryByUser[u.id] || [];
    const soloCount = db.soloGameScores.filter((s) => s.userId === u.id).length;
    const onlineCount = db.gameScores.filter((s) => s.userId === u.id).length;
    stats[u.id] = {
      masteredCount: statuses.filter((s) => s === 'mastered').length,
      completedCount: statuses.filter((s) => s === 'completed').length,
      inProgressCount: statuses.filter((s) => s === 'in_progress').length,
      quizCount: quizzes.length,
      soloScoreCount: soloCount,
      onlineScoreCount: onlineCount,
      recentQuizzes: quizzes.slice(0, 5),
    };
  }
  return stats;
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
