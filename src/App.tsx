import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AdminPortal } from './components/AdminPortal';
import { AiQuizPanel } from './components/AiQuizPanel';
import { AiTutorPanel } from './components/AiTutorPanel';
import { AuthGateway } from './components/AuthGateway';
import { FacultyDirectoryPanel } from './components/FacultyDirectoryPanel';
import { ActiveTab, PortalLayout } from './components/PortalLayout';
import { ProfileResumePanel } from './components/ProfileResumePanel';
import { StudentOverview } from './components/StudentOverview';
import { StudyCalendarPanel } from './components/StudyCalendarPanel';
import { StudyGamesPanel } from './components/StudyGamesPanel';
import { StudyPlannerPanel } from './components/StudyPlannerPanel';
import { SyllabusExplorer } from './components/SyllabusExplorer';
import { TeacherPortal } from './components/TeacherPortal';
import { WebResearchPanel } from './components/WebResearchPanel';
import { YouTubeStudioPanel } from './components/YouTubeStudioPanel';
import { useAppStore } from './store/useAppStore';
import { StudyGameId, Subject, SyllabusTopic, SyllabusUnit, UserAccount } from './types';

function getInitialRoomCode(): string {
  try {
    const code = new URLSearchParams(window.location.search).get('room');
    return code ? code.trim().toUpperCase() : '';
  } catch {
    return '';
  }
}

function getInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem('jv-theme');
    if (saved === 'dark') return 'dark';
    if (saved === 'light') return 'light';
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export default function App() {
  const {
    state,
    currentUser,
    claimAdminPassword,
    loginAccount,
    registerAccount,
    logout,
    updateUserProfile,
    setTopicMastery,
    addQuizAttempt,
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
    saveGameScore,
    setGameScores,
  } = useAppStore();

  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [roomSeedCode] = useState<string>(getInitialRoomCode);
  const [activeTab, setActiveTab] = useState<ActiveTab>(() =>
    getInitialRoomCode() ? 'games' : 'overview'
  );
  const [gameSeedId, setGameSeedId] = useState<StudyGameId | null>(null);
  const [unlockedPasses, setUnlockedPasses] = useState<number>(0);

  const [tutorSeed, setTutorSeed] = useState<{
    subject: Subject;
    unitTitle: string;
    prompt: string;
  } | null>(null);
  const [quizSeedUnit, setQuizSeedUnit] = useState<SyllabusUnit | null>(null);

  useEffect(() => {
    if (!roomSeedCode) return;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('room')) {
        url.searchParams.delete('room');
        window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      }
    } catch {
      // ignore
    }
  }, [roomSeedCode]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.dataset.theme = theme;
    try {
      localStorage.setItem('jv-theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const routeAfterAuth = (user: UserAccount) => {
    if (roomSeedCode && user.role !== 'admin') {
      setActiveTab('games');
      return;
    }
    if (user.role === 'admin') setActiveTab('admin-users');
    else if (user.role === 'teacher') setActiveTab('teacher-resources');
    else setActiveTab('overview');
  };

  const handleAskTutorTopic = (unit: SyllabusUnit, topic: SyllabusTopic) => {
    setTutorSeed({
      subject: unit.subject,
      unitTitle: unit.title,
      prompt: `Explain "${topic.title}" (${topic.keyConcept}) with key JEE Main equations and one numerical example.`,
    });
    setActiveTab('tutor');
  };

  const handleQuizUnit = (unit: SyllabusUnit) => {
    setQuizSeedUnit(unit);
    setActiveTab('quiz');
  };

  if (state.loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300">
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
          <span>Loading JEEVERSE AI...</span>
        </div>
      </div>
    );
  }

  if (!state.authenticated || !currentUser) {
    return (
      <AuthGateway
        adminNeedsClaim={state.adminNeedsClaim}
        hasEnvAdminPasscode={state.hasEnvAdminPasscode}
        pendingRoomCode={roomSeedCode}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onClaimAdmin={async (input) => {
          const user = await claimAdminPassword(input);
          routeAfterAuth(user);
          return user;
        }}
        onLogin={async (input) => {
          const user = await loginAccount(input);
          routeAfterAuth(user);
          return user;
        }}
        onRegister={async (input) => {
          const res = await registerAccount(input);
          if (!res.pendingApproval) {
            routeAfterAuth(res.user);
          }
          return res;
        }}
      />
    );
  }

  return (
    <PortalLayout
      currentUser={currentUser}
      loginHistory={state.loginHistory}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onLogout={() => {
        logout();
        setActiveTab('overview');
      }}
      notifications={state.notifications}
      onMarkNotificationsRead={markNotificationsRead}
      theme={theme}
      onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
    >
      {activeTab === 'overview' && (
        <StudentOverview
          currentUser={currentUser}
          syllabus={state.syllabus}
          masteryMap={state.masteryMap}
          quizHistory={state.quizHistory}
          onNavigate={setActiveTab}
          onStartUnitQuiz={handleQuizUnit}
          onUpdateGoals={updateStudentGoals}
        />
      )}

      {activeTab === 'profile' && (
        <ProfileResumePanel
          currentUser={currentUser}
          onUpdateProfile={updateUserProfile}
        />
      )}

      {activeTab === 'faculty' && <FacultyDirectoryPanel users={state.users} />}

      {activeTab === 'syllabus' && (
        <SyllabusExplorer
          syllabus={state.syllabus}
          resources={state.resources}
          masteryMap={state.masteryMap}
          onSetMastery={setTopicMastery}
          onAskTutorTopic={handleAskTutorTopic}
          onQuizUnit={handleQuizUnit}
        />
      )}

      {activeTab === 'tutor' && (
        <AiTutorPanel
          userId={currentUser.id}
          syllabus={state.syllabus}
          messages={state.tutorMessages}
          onUpdateMessages={setTutorMessages}
          onResetChat={clearTutorChat}
          initialSubject={tutorSeed?.subject}
          initialUnitTitle={tutorSeed?.unitTitle}
          initialPrompt={tutorSeed?.prompt}
          onConsumeInitialPrompt={() => setTutorSeed(null)}
        />
      )}

      {activeTab === 'quiz' && (
        <AiQuizPanel
          syllabus={state.syllabus}
          initialUnit={quizSeedUnit}
          onConsumeInitialUnit={() => setQuizSeedUnit(null)}
          onSaveAttempt={(attempt) => {
            addQuizAttempt(attempt);
            if (attempt.score >= 1) {
              setUnlockedPasses((p) => p + 1);
            }
          }}
          onPlayGame={(gameId) => {
            setUnlockedPasses((p) => p + 1);
            setGameSeedId(gameId);
            setActiveTab('games');
          }}
          onOpenLiveRoom={() => setActiveTab('games')}
          quizHistory={state.quizHistory}
        />
      )}

      {activeTab === 'games' && (
        <StudyGamesPanel
          currentUser={currentUser}
          gameScores={state.gameScores}
          soloGameScores={state.soloGameScores}
          initialRoomCode={roomSeedCode}
          initialGameId={gameSeedId}
          unlockedPasses={unlockedPasses}
          onConsumePass={() => setUnlockedPasses((p) => Math.max(0, p - 1))}
          onSaveGameScore={saveGameScore}
          onUpdateScoresList={setGameScores}
        />
      )}

      {activeTab === 'planner' && (
        <StudyPlannerPanel
          currentUser={currentUser}
          syllabus={state.syllabus}
          masteryMap={state.masteryMap}
          studyPlan={state.studyPlan}
          onSavePlan={saveStudyPlan}
          onOpenCalendar={() => setActiveTab('calendar')}
        />
      )}

      {activeTab === 'calendar' && (
        <StudyCalendarPanel
          events={state.calendarEvents}
          studyPlan={state.studyPlan}
          onAddEvent={addCalendarEvent}
          onToggleEvent={toggleCalendarEvent}
          onDeleteEvent={deleteCalendarEvent}
          onImportSprint={importSprintToCalendar}
          onGoToPlanner={() => setActiveTab('planner')}
        />
      )}

      {activeTab === 'youtube' && (
        <YouTubeStudioPanel
          syllabus={state.syllabus}
          canSaveResource={
            currentUser.role === 'admin' ||
            (currentUser.role === 'teacher' && currentUser.teacherStatus === 'approved')
          }
          onSaveToResources={submitResource}
        />
      )}

      {activeTab === 'research' && <WebResearchPanel />}

      {activeTab === 'teacher-resources' && (
        <TeacherPortal
          currentUser={currentUser}
          syllabus={state.syllabus}
          resources={state.resources}
          onSubmitResource={submitResource}
        />
      )}

      {(activeTab === 'admin-users' ||
        activeTab === 'admin-resources' ||
        activeTab === 'admin-syllabus' ||
        activeTab === 'admin-audit') && (
        <AdminPortal
          activeSection={activeTab}
          users={state.users}
          studentStats={state.studentStats}
          resources={state.resources}
          syllabus={state.syllabus}
          auditLogs={state.auditLogs}
          loginHistory={state.loginHistory}
          onUpdateTeacherStatus={updateTeacherStatus}
          onSetTeacherAccessPassword={setTeacherAccessPassword}
          onPromoteRole={promoteUserRole}
          onReviewResource={reviewResource}
          onAddTopic={addTopicToUnit}
        />
      )}
    </PortalLayout>
  );
}
