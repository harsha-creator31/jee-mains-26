import { useEffect, useState } from 'react';
import { INITIAL_RESOURCES, INITIAL_SYLLABUS } from '../data/syllabus';
import {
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
  StudentProfile,
  StudyGameId,
  StudySprintPlan,
  Subject,
  SyllabusTopic,
  SyllabusUnit,
  TeacherProfile,
  TopicMastery,
  UserAccount,
  UserRole,
} from '../types';
import { apiFetch, setMemorySessionToken } from '../utils/authSession';

interface AppStoreState {
  authenticated: boolean;
  adminNeedsClaim: boolean;
  hasEnvAdminPasscode: boolean;
  currentUser: UserAccount | null;
  users: UserAccount[];
  syllabus: SyllabusUnit[];
  resources: LearningResource[];
  masteryMap: Record<string, TopicMastery>;
  quizHistory: QuizAttempt[];
  gameScores: GameScoreRecord[];
  soloGameScores: GameScoreRecord[];
  quizRooms: LiveQuizRoom[];
  studyPlan: StudySprintPlan | null;
  calendarEvents: CalendarEvent[];
  tutorMessages: ChatMessage[];
  loginHistory: LoginRecord[];
  notifications: AppNotification[];
  auditLogs: AuditEntry[];
  studentStats: Record<string, AdminStudentStats>;
  loading: boolean;
}

function getDefaultWelcomeMessages(): ChatMessage[] {
  return [
    {
      id: 'msg-welcome',
      role: 'assistant',
      text: 'Welcome to JEEVERSE AI Tutor. Choose a Subject and Chapter Name above, then type or record any Physics, Chemistry, or Mathematics doubt.',
      timestamp: '09:00',
    },
  ];
}

export function useAppStore() {
  const [state, setState] = useState<AppStoreState>(() => ({
    authenticated: false,
    adminNeedsClaim: false,
    hasEnvAdminPasscode: false,
    currentUser: null,
    users: [],
    syllabus: INITIAL_SYLLABUS,
    resources: INITIAL_RESOURCES,
    masteryMap: {},
    quizHistory: [],
    gameScores: [],
    soloGameScores: [],
    quizRooms: [],
    studyPlan: null,
    calendarEvents: [],
    tutorMessages: getDefaultWelcomeMessages(),
    loginHistory: [],
    notifications: [],
    auditLogs: [],
    studentStats: {},
    loading: true,
  }));

  useEffect(() => {
    let active = true;
    apiFetch('/api/state')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed to load state'))))
      .then((data) => {
        if (!active) return;
        setState((prev) => ({
          ...prev,
          authenticated: Boolean(data.authenticated && data.currentUser),
          adminNeedsClaim: Boolean(data.adminNeedsClaim),
          hasEnvAdminPasscode: Boolean(data.hasEnvAdminPasscode),
          currentUser: data.currentUser || null,
          users: Array.isArray(data.users) ? data.users : [],
          syllabus: data.syllabus?.length ? data.syllabus : prev.syllabus,
          resources: data.resources || prev.resources,
          masteryMap: data.masteryMap || {},
          quizHistory: data.quizHistory || [],
          gameScores: data.gameScores || [],
          soloGameScores: data.soloGameScores || [],
          quizRooms: data.quizRooms ? Object.values(data.quizRooms) : [],
          studyPlan: data.studyPlan || null,
          calendarEvents: data.calendarEvents || [],
          tutorMessages:
            Array.isArray(data.tutorMessages) && data.tutorMessages.length > 0
              ? data.tutorMessages
              : prev.tutorMessages,
          loginHistory: data.loginHistory || [],
          notifications: data.notifications || [],
          auditLogs: data.auditLogs || [],
          studentStats: data.studentStats || {},
          loading: false,
        }));
      })
      .catch(() => {
        if (active) setState((prev) => ({ ...prev, loading: false }));
      });

    return () => {
      active = false;
    };
  }, []);

  const syncFromServer = (data: Partial<AppStoreState> & { currentUser?: UserAccount | null }) => {
    setState((prev) => ({
      ...prev,
      authenticated: data.authenticated ?? prev.authenticated,
      adminNeedsClaim: data.adminNeedsClaim ?? prev.adminNeedsClaim,
      hasEnvAdminPasscode: data.hasEnvAdminPasscode ?? prev.hasEnvAdminPasscode,
      currentUser: data.currentUser !== undefined ? data.currentUser : prev.currentUser,
      users: data.users ?? prev.users,
      syllabus: data.syllabus ?? prev.syllabus,
      resources: data.resources ?? prev.resources,
      masteryMap: data.masteryMap ?? prev.masteryMap,
      quizHistory: data.quizHistory ?? prev.quizHistory,
      gameScores: data.gameScores ?? prev.gameScores,
      soloGameScores: data.soloGameScores ?? prev.soloGameScores,
      studyPlan: data.studyPlan !== undefined ? data.studyPlan : prev.studyPlan,
      calendarEvents: data.calendarEvents ?? prev.calendarEvents,
      tutorMessages: data.tutorMessages ?? prev.tutorMessages,
      loginHistory: data.loginHistory ?? prev.loginHistory,
      notifications: data.notifications ?? prev.notifications,
      auditLogs: data.auditLogs ?? prev.auditLogs,
      studentStats: data.studentStats ?? prev.studentStats,
    }));
  };

  const applyAuthenticatedPayload = (data: {
    token: string;
    user: UserAccount;
    state: Partial<AppStoreState>;
    masteryMap?: Record<string, TopicMastery>;
    quizHistory?: QuizAttempt[];
    tutorMessages?: ChatMessage[];
    loginHistory?: LoginRecord[];
  }) => {
    setMemorySessionToken(data.token);
    setState((prev) => ({
      ...prev,
      authenticated: true,
      adminNeedsClaim: Boolean(data.state?.adminNeedsClaim),
      hasEnvAdminPasscode: Boolean(data.state?.hasEnvAdminPasscode),
      currentUser: data.user,
      users: data.state?.users ?? [data.user],
      syllabus: data.state?.syllabus?.length ? data.state.syllabus : prev.syllabus,
      resources: data.state?.resources ?? prev.resources,
      masteryMap: data.masteryMap ?? data.state?.masteryMap ?? {},
      quizHistory: data.quizHistory ?? data.state?.quizHistory ?? [],
      gameScores: data.state?.gameScores ?? prev.gameScores,
      soloGameScores: data.state?.soloGameScores ?? [],
      quizRooms: data.state?.quizRooms ? Object.values(data.state.quizRooms) : prev.quizRooms,
      studyPlan: data.state?.studyPlan ?? null,
      calendarEvents: data.state?.calendarEvents ?? prev.calendarEvents,
      tutorMessages: data.tutorMessages ?? data.state?.tutorMessages ?? getDefaultWelcomeMessages(),
      loginHistory: data.loginHistory ?? data.state?.loginHistory ?? [],
      notifications: data.state?.notifications ?? [],
      auditLogs: data.state?.auditLogs ?? [],
      studentStats: data.state?.studentStats ?? {},
      loading: false,
    }));
    return data.user;
  };

  const claimAdminPassword = async (input: {
    password: string;
    name?: string;
    email?: string;
  }): Promise<UserAccount> => {
    const resp = await fetch('/api/auth/admin/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || 'Unable to set administrator password.');
    }
    return applyAuthenticatedPayload(data);
  };

  const loginAccount = async (input: {
    email: string;
    password: string;
    teacherAccessPassword?: string;
    roleHint?: UserRole;
  }): Promise<UserAccount> => {
    const resp = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || 'Unable to sign in.');
    }
    return applyAuthenticatedPayload(data);
  };

  const registerAccount = async (input: {
    name: string;
    email: string;
    password: string;
    role: 'student' | 'teacher';
    targetExam?: string;
    targetScore?: number;
    dailyHours?: number;
    studentProfile?: StudentProfile;
    teacherProfile?: TeacherProfile;
  }): Promise<{ pendingApproval: boolean; message?: string; user: UserAccount }> => {
    const resp = await fetch('/api/users/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || 'Unable to register account.');
    }
    if (data.pendingApproval) {
      return {
        pendingApproval: true,
        message: data.message,
        user: data.user as UserAccount,
      };
    }
    const user = applyAuthenticatedPayload(data);
    return {
      pendingApproval: false,
      user,
    };
  };

  const logout = () => {
    setMemorySessionToken(null);
    setState((prev) => ({
      ...prev,
      authenticated: false,
      currentUser: null,
      users: [],
      masteryMap: {},
      quizHistory: [],
      soloGameScores: [],
      tutorMessages: getDefaultWelcomeMessages(),
      loginHistory: [],
      notifications: [],
      auditLogs: [],
      studentStats: {},
    }));
  };

  const updateUserProfile = async (
    userId: string,
    patch: {
      name?: string;
      targetExam?: string;
      targetScore?: number;
      dailyHours?: number;
      studentProfile?: StudentProfile;
      teacherProfile?: TeacherProfile;
    }
  ): Promise<UserAccount> => {
    const resp = await apiFetch(`/api/users/${encodeURIComponent(userId)}/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || 'Unable to save profile.');
    }
    syncFromServer(data);
    return data.user as UserAccount;
  };

  const setTopicMastery = async (topicId: string, mastery: TopicMastery) => {
    if (!state.currentUser) return;
    setState((prev) => ({
      ...prev,
      masteryMap: { ...prev.masteryMap, [topicId]: mastery },
    }));
    const resp = await apiFetch(`/api/progress/${encodeURIComponent(topicId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mastery, userId: state.currentUser.id }),
    });
    if (resp.ok) {
      const data = await resp.json();
      if (data.masteryMap) {
        setState((prev) => ({ ...prev, masteryMap: data.masteryMap }));
      }
    }
  };

  const addQuizAttempt = async (attempt: Omit<QuizAttempt, 'id' | 'date'>) => {
    const resp = await apiFetch('/api/quizzes/attempts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(attempt),
    });
    if (resp.ok) {
      const quizHistory = (await resp.json()) as QuizAttempt[];
      setState((prev) => ({ ...prev, quizHistory }));
    }
  };

  const saveGameScore = async (input: {
    gameId: StudyGameId;
    gameTitle: string;
    subject: Subject | 'Mixed';
    playMode?: 'solo' | 'online';
    score: number;
    streak: number;
    accuracy: number;
    roomCode?: string;
  }) => {
    if (!state.currentUser) return;
    const resp = await apiFetch('/api/games/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (resp.ok) {
      const data = await resp.json();
      setState((prev) => ({
        ...prev,
        gameScores: Array.isArray(data.gameScores) ? data.gameScores : prev.gameScores,
        soloGameScores: Array.isArray(data.soloGameScores)
          ? data.soloGameScores
          : prev.soloGameScores,
      }));
    }
  };

  const setGameScores = (gameScores: GameScoreRecord[]) => {
    setState((prev) => ({ ...prev, gameScores }));
  };

  const saveStudyPlan = async (plan: StudySprintPlan) => {
    setState((prev) => ({ ...prev, studyPlan: plan }));
    await apiFetch('/api/planner', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(plan),
    });
  };

  const setTutorMessages = (
    updater: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])
  ) => {
    setState((prev) => ({
      ...prev,
      tutorMessages: typeof updater === 'function' ? updater(prev.tutorMessages) : updater,
    }));
  };

  const clearTutorChat = async () => {
    if (!state.currentUser) return;
    const resp = await apiFetch(`/api/chat/${encodeURIComponent(state.currentUser.id)}`, {
      method: 'DELETE',
    });
    if (resp.ok) {
      const data = await resp.json();
      setState((prev) => ({
        ...prev,
        tutorMessages: data.messages || getDefaultWelcomeMessages(),
      }));
    } else {
      setState((prev) => ({
        ...prev,
        tutorMessages: getDefaultWelcomeMessages(),
      }));
    }
  };

  const submitResource = async (input: {
    unitId: string;
    subject: Subject;
    title: string;
    url: string;
    kind: LearningResource['kind'];
    description: string;
  }) => {
    const resp = await apiFetch('/api/resources', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (resp.ok) {
      syncFromServer(await resp.json());
    }
  };

  const reviewResource = async (resourceId: string, status: 'approved' | 'rejected') => {
    const resp = await apiFetch(`/api/resources/${encodeURIComponent(resourceId)}/review`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (resp.ok) {
      syncFromServer(await resp.json());
    }
  };

  const updateTeacherStatus = async (
    userId: string,
    input: {
      status: 'approved' | 'rejected';
      credentialsVerified?: boolean;
      teacherAccessPassword?: string;
    }
  ) => {
    const resp = await apiFetch(`/api/users/${encodeURIComponent(userId)}/teacher-status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || 'Unable to update teacher approval.');
    }
    syncFromServer(data);
  };

  const setTeacherAccessPassword = async (userId: string, teacherAccessPassword: string) => {
    const resp = await apiFetch(
      `/api/users/${encodeURIComponent(userId)}/teacher-access-password`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teacherAccessPassword }),
      }
    );
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || 'Unable to set teacher access password.');
    }
    syncFromServer(data);
  };

  const promoteUserRole = async (userId: string, role: UserRole) => {
    const resp = await apiFetch(`/api/users/${encodeURIComponent(userId)}/role`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    });
    if (resp.ok) {
      syncFromServer(await resp.json());
    }
  };

  const addTopicToUnit = async (
    unitId: string,
    topic: Pick<SyllabusTopic, 'title' | 'keyConcept' | 'estimatedHours'>
  ) => {
    const resp = await apiFetch('/api/syllabus/topics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ unitId, ...topic }),
    });
    if (resp.ok) {
      syncFromServer(await resp.json());
    }
  };

  const markNotificationsRead = async () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    await apiFetch('/api/notifications/mark-read', { method: 'POST' });
  };

  const updateStudentGoals = async (goals: {
    targetExam: string;
    targetScore: number;
    dailyHours: number;
  }) => {
    if (!state.currentUser) return;
    const resp = await apiFetch(`/api/users/${encodeURIComponent(state.currentUser.id)}/goals`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(goals),
    });
    if (resp.ok) {
      syncFromServer(await resp.json());
    }
  };

  const addCalendarEvent = async (input: Omit<CalendarEvent, 'id' | 'completed'>) => {
    const resp = await apiFetch('/api/calendar/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (resp.ok) {
      const calendarEvents = (await resp.json()) as CalendarEvent[];
      setState((prev) => ({ ...prev, calendarEvents }));
    }
  };

  const toggleCalendarEvent = async (eventId: string, completed: boolean) => {
    const resp = await apiFetch(`/api/calendar/events/${encodeURIComponent(eventId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed }),
    });
    if (resp.ok) {
      const calendarEvents = (await resp.json()) as CalendarEvent[];
      setState((prev) => ({ ...prev, calendarEvents }));
    }
  };

  const deleteCalendarEvent = async (eventId: string) => {
    const resp = await apiFetch(`/api/calendar/events/${encodeURIComponent(eventId)}`, {
      method: 'DELETE',
    });
    if (resp.ok) {
      const calendarEvents = (await resp.json()) as CalendarEvent[];
      setState((prev) => ({ ...prev, calendarEvents }));
    }
  };

  const importSprintToCalendar = async (startDate?: string) => {
    const resp = await apiFetch('/api/calendar/import-sprint', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ startDate }),
    });
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({ error: 'Unable to schedule study sprint.' }));
      throw new Error(err.error);
    }
    const calendarEvents = (await resp.json()) as CalendarEvent[];
    setState((prev) => ({ ...prev, calendarEvents }));
  };

  return {
    state,
    currentUser: state.currentUser,
    claimAdminPassword,
    loginAccount,
    registerAccount,
    logout,
    updateUserProfile,
    setTopicMastery,
    addQuizAttempt,
    saveGameScore,
    setGameScores,
    saveStudyPlan,
    setTutorMessages,
    clearTutorChat,
    submitResource,
    reviewResource,
    updateTeacherStatus,
    setTeacherAccessPassword,
    promoteUserRole,
    addTopicToUnit,
    markNotificationsRead,
    updateStudentGoals,
    addCalendarEvent,
    toggleCalendarEvent,
    deleteCalendarEvent,
    importSprintToCalendar,
  };
}
