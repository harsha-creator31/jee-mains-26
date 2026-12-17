import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FilePlus2,
  Loader2,
  QrCode,
  Users,
  XCircle,
} from 'lucide-react';
import {
  LearningResource,
  LiveQuizRoom,
  QuizQuestion,
  ResourceKind,
  StudyGameId,
  Subject,
  SyllabusUnit,
  UserAccount,
} from '../types';
import { apiFetch } from '../utils/authSession';

interface TeacherPortalProps {
  currentUser: UserAccount;
  syllabus: SyllabusUnit[];
  resources: LearningResource[];
  onSubmitResource: (input: {
    unitId: string;
    subject: Subject;
    title: string;
    url: string;
    kind: ResourceKind;
    description: string;
  }) => void;
}

const GAME_OPTIONS: Array<{ id: StudyGameId; label: string }> = [
  { id: 'formula-sprint', label: 'Formula Sprint Racer' },
  { id: 'projectile-lab', label: 'Vector Trajectory Cannon' },
  { id: 'memory-match', label: 'Formula & Constant Link' },
  { id: 'equation-blitz', label: 'Reaction & Math Blitz' },
];

export function TeacherPortal({
  currentUser,
  syllabus,
  resources,
  onSubmitResource,
}: TeacherPortalProps) {
  const [subject, setSubject] = useState<Subject | ''>('');
  const subjectUnits = subject ? syllabus.filter((u) => u.subject === subject) : [];
  const [unitId, setUnitId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [kind, setKind] = useState<ResourceKind>('Video Lecture');
  const [description, setDescription] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(false);

  // Live Quiz Room Creator State
  const [quizTitle, setQuizTitle] = useState('');
  const [quizSubject, setQuizSubject] = useState<Subject | ''>('');
  const [quizUnitId, setQuizUnitId] = useState('');
  const [quizDifficulty, setQuizDifficulty] = useState<
    'Foundation' | 'JEE Main Standard' | 'JEE Advanced'
  >('JEE Main Standard');
  const [quizCount, setQuizCount] = useState(5);
  const [unlockThreshold, setUnlockThreshold] = useState(2);
  const [allowedGames, setAllowedGames] = useState<StudyGameId[]>([
    'formula-sprint',
    'projectile-lab',
    'memory-match',
    'equation-blitz',
  ]);
  const [useCustomQuestions, setUseCustomQuestions] = useState(false);
  const [customPrompt, setCustomPrompt] = useState('');
  const [customOptA, setCustomOptA] = useState('');
  const [customOptB, setCustomOptB] = useState('');
  const [customOptC, setCustomOptC] = useState('');
  const [customOptD, setCustomOptD] = useState('');
  const [customCorrect, setCustomCorrect] = useState(0);
  const [customQuestions, setCustomQuestions] = useState<QuizQuestion[]>([]);

  const [creatingRoom, setCreatingRoom] = useState(false);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [rooms, setRooms] = useState<LiveQuizRoom[]>([]);
  const [activeRoom, setActiveRoom] = useState<LiveQuizRoom | null>(null);
  const [activeQrUrl, setActiveQrUrl] = useState<string>('');
  const [activeJoinUrl, setActiveJoinUrl] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState(false);

  const isApproved = currentUser.teacherStatus === 'approved';
  const isRejected = currentUser.teacherStatus === 'rejected';
  const mySubmissions = resources.filter((r) => r.submittedById === currentUser.id);

  const quizSubjectUnits = quizSubject
    ? syllabus.filter((u) => u.subject === quizSubject)
    : [];

  useEffect(() => {
    apiFetch('/api/quiz-rooms')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.rooms) {
          setRooms(data.rooms);
          if (data.rooms[0]) {
            selectRoomWithQr(data.rooms[0].code);
          }
        }
      })
      .catch(() => undefined);
  }, []);

  // Subscribe to WebSocket updates for activeRoom so teacher sees students live
  useEffect(() => {
    if (!activeRoom?.code) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'channel:join',
          channel: activeRoom.code,
          roomCode: activeRoom.code,
          userId: currentUser.id,
          userName: currentUser.name,
          role: currentUser.role,
        })
      );
    };
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as { type?: string; room?: LiveQuizRoom };
        if ((msg.type === 'room:updated' || msg.type === 'channel:state') && msg.room) {
          setActiveRoom(msg.room);
          setRooms((prev) =>
            prev.map((r) => (r.code === msg.room!.code ? msg.room! : r))
          );
        }
      } catch {
        // ignore
      }
    };
    return () => ws.close();
  }, [activeRoom?.code, currentUser.id, currentUser.name, currentUser.role]);

  const selectRoomWithQr = async (code: string) => {
    try {
      const resp = await apiFetch(`/api/quiz-rooms/${encodeURIComponent(code)}`);
      if (!resp.ok) return;
      const data = await resp.json();
      setActiveRoom(data.room);
      setActiveQrUrl(data.qrDataUrl || '');
      setActiveJoinUrl(`${window.location.origin}/?room=${data.room.code}`);
    } catch {
      // ignore
    }
  };

  const handleSubjectChange = (next: Subject | '') => {
    setSubject(next);
    setUnitId('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject || !unitId || !title.trim() || !url.trim() || !isApproved) return;
    onSubmitResource({ unitId, subject, title, url, kind, description });
    setTitle('');
    setUrl('');
    setDescription('');
    setSubmittedNotice(true);
    setTimeout(() => setSubmittedNotice(false), 3000);
  };

  const toggleAllowedGame = (gameId: StudyGameId) => {
    setAllowedGames((prev) =>
      prev.includes(gameId)
        ? prev.length > 1
          ? prev.filter((g) => g !== gameId)
          : prev
        : [...prev, gameId]
    );
  };

  const handleAddCustomQuestion = () => {
    if (!customPrompt.trim() || !customOptA.trim() || !customOptB.trim()) return;
    const nextQ: QuizQuestion = {
      prompt: customPrompt.trim(),
      options: [
        customOptA.trim(),
        customOptB.trim(),
        customOptC.trim() || 'None of these',
        customOptD.trim() || 'Insufficient data',
      ],
      correctIndex: customCorrect,
      formulaHint: 'Review core definitions and units.',
      explanation: 'Verify formula substitution carefully.',
      conceptTag: quizSubject || 'General',
    };
    setCustomQuestions((prev) => [...prev, nextQ]);
    setCustomPrompt('');
    setCustomOptA('');
    setCustomOptB('');
    setCustomOptC('');
    setCustomOptD('');
    setCustomCorrect(0);
  };

  const handleCreateLiveQuizRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isApproved) return;
    if (!quizTitle.trim() || !quizSubject) {
      setRoomError('Please enter a quiz title and select a Subject.');
      return;
    }
    if (useCustomQuestions && customQuestions.length === 0) {
      setRoomError('Please add at least one custom question or switch to AI generation.');
      return;
    }
    setCreatingRoom(true);
    setRoomError(null);
    const chosenUnit = quizSubjectUnits.find((u) => u.id === quizUnitId);

    try {
      const resp = await apiFetch('/api/quiz-rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: quizTitle.trim(),
          subject: quizSubject,
          unitTitle: chosenUnit?.title || '',
          difficulty: quizDifficulty,
          questionCount: useCustomQuestions ? customQuestions.length : quizCount,
          unlockThreshold,
          allowedGames,
          questions: useCustomQuestions ? customQuestions : undefined,
          originUrl: window.location.origin,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to create live quiz room.');
      setActiveRoom(data.room);
      setActiveQrUrl(data.qrDataUrl || '');
      setActiveJoinUrl(`${window.location.origin}/?room=${data.room.code}`);
      setRooms((prev) => [data.room, ...prev]);
      setQuizTitle('');
      setCustomQuestions([]);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'Unable to create quiz room.');
    } finally {
      setCreatingRoom(false);
    }
  };

  const copyJoinCodeOrLink = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const roomParticipants = activeRoom
    ? Object.values(activeRoom.participants).sort(
        (a, b) => b.quizScore + b.gameScore - (a.quizScore + a.gameScore)
      )
    : [];

  return (
    <div className="space-y-6">
      {/* Verification Status */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Educator Workspace · {currentUser.email}
          </div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-50 mt-1">
            {currentUser.name}
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
            {isApproved
              ? 'Your educator credentials are verified. Create Live Quiz Rooms with Join Codes & QR Codes, or submit syllabus resources.'
              : isRejected
                ? 'Your educator verification was declined by an Administrator.'
                : 'Your educator application is under Admin credential review. Once approved, the Admin will assign your Teacher Access Password.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-2 text-xs font-semibold shrink-0">
          {isApproved ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              <span>Approved Educator</span>
            </span>
          ) : isRejected ? (
            <span className="inline-flex items-center gap-1.5 text-red-700 dark:text-red-400">
              <XCircle className="w-4 h-4" />
              <span>Verification Declined</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
              <Clock className="w-4 h-4" />
              <span>Under Review</span>
            </span>
          )}
        </div>
      </section>

      {/* Live Quiz Room Creator (Code + QR Code) */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Create Live Quiz Room (Join Code & QR Code)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Students scan the QR code or enter the 6-character code to answer questions together and unlock live multiplayer study games.
            </p>
          </div>
          {rooms.length > 0 && (
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {rooms.length} created rooms
            </span>
          )}
        </div>

        <form onSubmit={handleCreateLiveQuizRoom} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Live Quiz Title
              </label>
              <input
                type="text"
                required
                disabled={!isApproved}
                value={quizTitle}
                onChange={(e) => setQuizTitle(e.target.value)}
                placeholder="e.g. Friday Kinematics Duel"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Subject
              </label>
              <select
                required
                disabled={!isApproved}
                value={quizSubject}
                onChange={(e) => {
                  setQuizSubject(e.target.value as Subject | '');
                  setQuizUnitId('');
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-50"
              >
                <option value="" disabled>
                  Select Subject
                </option>
                <option value="Physics">Physics</option>
                <option value="Chemistry">Chemistry</option>
                <option value="Mathematics">Mathematics</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Chapter Name
              </label>
              <select
                disabled={!isApproved || !quizSubject}
                value={quizUnitId}
                onChange={(e) => setQuizUnitId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-50"
              >
                <option value="">Select Chapter Name</option>
                {quizSubjectUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    Unit {u.unitNumber}: {u.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Difficulty
              </label>
              <select
                disabled={!isApproved}
                value={quizDifficulty}
                onChange={(e) =>
                  setQuizDifficulty(
                    e.target.value as 'Foundation' | 'JEE Main Standard' | 'JEE Advanced'
                  )
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-50"
              >
                <option value="Foundation">Foundation</option>
                <option value="JEE Main Standard">JEE Main Standard</option>
                <option value="JEE Advanced">JEE Advanced</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Number of Questions (1–20)
              </label>
              <input
                type="number"
                min={1}
                max={20}
                disabled={!isApproved || useCustomQuestions}
                value={useCustomQuestions ? customQuestions.length : quizCount}
                onChange={(e) =>
                  setQuizCount(Math.min(20, Math.max(1, Number(e.target.value) || 1)))
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 tabular-nums disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Unlock Games After (Correct Answers)
              </label>
              <input
                type="number"
                min={1}
                max={10}
                disabled={!isApproved}
                value={unlockThreshold}
                onChange={(e) =>
                  setUnlockThreshold(Math.min(10, Math.max(1, Number(e.target.value) || 1)))
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 tabular-nums disabled:opacity-50"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Reward Study Games Included in Room
            </div>
            <div className="flex flex-wrap gap-2">
              {GAME_OPTIONS.map((g) => {
                const selected = allowedGames.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    disabled={!isApproved}
                    onClick={() => toggleAllowedGame(g.id)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      selected
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {g.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Toggle AI vs Custom Questions */}
          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setUseCustomQuestions(false)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                !useCustomQuestions
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              Auto-Generate Questions with AI
            </button>
            <button
              type="button"
              onClick={() => setUseCustomQuestions(true)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                useCustomQuestions
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              Write Custom Questions ({customQuestions.length})
            </button>
          </div>

          {useCustomQuestions && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <input
                type="text"
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="Question prompt (use $...$ for math, e.g. Find $v$ when $2^2 = 4$)"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={customOptA}
                  onChange={(e) => setCustomOptA(e.target.value)}
                  placeholder="Option A"
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="text"
                  value={customOptB}
                  onChange={(e) => setCustomOptB(e.target.value)}
                  placeholder="Option B"
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="text"
                  value={customOptC}
                  onChange={(e) => setCustomOptC(e.target.value)}
                  placeholder="Option C"
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="text"
                  value={customOptD}
                  onChange={(e) => setCustomOptD(e.target.value)}
                  placeholder="Option D"
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <select
                  value={customCorrect}
                  onChange={(e) => setCustomCorrect(Number(e.target.value))}
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value={0}>Correct Answer: A</option>
                  <option value={1}>Correct Answer: B</option>
                  <option value={2}>Correct Answer: C</option>
                  <option value={3}>Correct Answer: D</option>
                </select>
                <button
                  type="button"
                  onClick={handleAddCustomQuestion}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium"
                >
                  + Add Question to Room
                </button>
              </div>
            </div>
          )}

          {roomError && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{roomError}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!isApproved || creatingRoom}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {creatingRoom ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <QrCode className="w-4 h-4" />
              )}
              <span>{creatingRoom ? 'Generating Code & QR...' : 'Create Quiz Room & QR'}</span>
            </button>
          </div>
        </form>

        {/* Active Room Code + QR Card + Live Participants */}
        {activeRoom && (
          <div className="pt-5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 p-5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col items-center text-center space-y-3">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {activeRoom.title} · {activeRoom.questionCount} questions
              </div>
              <div className="font-mono text-3xl font-bold tracking-widest text-blue-700 dark:text-blue-400">
                {activeRoom.code}
              </div>
              {activeQrUrl && (
                <img
                  src={activeQrUrl}
                  alt={`QR Code for quiz room ${activeRoom.code}`}
                  className="w-44 h-44 rounded-lg bg-white p-2 border border-slate-200"
                />
              )}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => copyJoinCodeOrLink(activeJoinUrl || activeRoom.code)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? 'Copied Link' : 'Copy Join Link'}</span>
                </button>
                {activeQrUrl && (
                  <a
                    href={activeQrUrl}
                    download={`jeeverse-quiz-${activeRoom.code}.png`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Save QR</span>
                  </a>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Users className="w-4 h-4 text-blue-600" />
                  <span>Live Connected Students ({roomParticipants.length})</span>
                </div>
                {rooms.length > 1 && (
                  <select
                    value={activeRoom.code}
                    onChange={(e) => selectRoomWithQr(e.target.value)}
                    className="px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    {rooms.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.code} — {r.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {roomParticipants.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-6">
                  Share code <strong>{activeRoom.code}</strong> or show the QR code so students can join from any device.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl px-4">
                  {roomParticipants.map((p, idx) => (
                    <div key={p.userId} className="py-3 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {idx + 1}. {p.userName}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 tabular-nums">
                          Answered {p.answeredCount}/{activeRoom.questionCount} · Correct {p.correctCount} · Game {p.gameScore} pts
                        </div>
                      </div>
                      <span className="font-mono font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                        {p.quizScore + p.gameScore} pts
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Resource Submission Form */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
            Submit Learning Resource
          </h2>
          {submittedNotice && (
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Submitted for Admin review
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Subject
              </label>
              <select
                required
                disabled={!isApproved}
                value={subject}
                onChange={(e) => handleSubjectChange(e.target.value as Subject | '')}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-50"
              >
                <option value="" disabled>
                  Select Subject
                </option>
                <option value="Physics">Physics</option>
                <option value="Chemistry">Chemistry</option>
                <option value="Mathematics">Mathematics</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Chapter Name
              </label>
              <select
                required
                disabled={!isApproved || !subject}
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-50"
              >
                <option value="" disabled>
                  Select Chapter Name
                </option>
                {subjectUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    Unit {u.unitNumber}: {u.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Resource Type
              </label>
              <select
                disabled={!isApproved}
                value={kind}
                onChange={(e) => setKind(e.target.value as ResourceKind)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-50"
              >
                <option value="Video Lecture">Video Lecture</option>
                <option value="Concept Notes">Concept Notes</option>
                <option value="PYQ Archive">PYQ Archive</option>
                <option value="Simulation">Simulation</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Resource Title
              </label>
              <input
                type="text"
                required
                disabled={!isApproved}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Rotational Dynamics Problem Walkthrough"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                HTTPS Link
              </label>
              <input
                type="url"
                required
                disabled={!isApproved}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-50"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Summary for Students
            </label>
            <textarea
              rows={2}
              required
              disabled={!isApproved}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what JEE concepts or solved examples this resource covers..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-50"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!isApproved}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>Add Resource</span>
            </button>
          </div>
        </form>
      </section>

      {/* Submitted Resources List */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
            My Submissions
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {mySubmissions.length} total
          </span>
        </div>

        {mySubmissions.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No resources submitted under this teacher account yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {mySubmissions.map((res) => {
              const unit = syllabus.find((u) => u.id === res.unitId);
              return (
                <div
                  key={res.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {res.subject} · {unit?.title || res.unitId} · {res.kind} · {res.createdAt}
                    </div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {res.title}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-xs font-medium capitalize ${
                        res.status === 'approved'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : res.status === 'rejected'
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {res.status}
                    </span>
                    <a
                      href={res.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                    >
                      <span>Link</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

