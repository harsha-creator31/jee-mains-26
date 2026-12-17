import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Gamepad2,
  HelpCircle,
  Loader2,
  QrCode,
  XCircle,
} from 'lucide-react';
import { QuizAttempt, QuizQuestion, StudyGameId, Subject, SyllabusUnit } from '../types';
import { MathContent } from './MathContent';

interface AiQuizPanelProps {
  syllabus: SyllabusUnit[];
  initialUnit?: SyllabusUnit | null;
  onConsumeInitialUnit?: () => void;
  onSaveAttempt: (attempt: Omit<QuizAttempt, 'id' | 'date'>) => void;
  onPlayGame?: (gameId: StudyGameId) => void;
  onOpenLiveRoom?: () => void;
  quizHistory: QuizAttempt[];
}

export function AiQuizPanel({
  syllabus,
  initialUnit,
  onConsumeInitialUnit,
  onSaveAttempt,
  onPlayGame,
  onOpenLiveRoom,
  quizHistory,
}: AiQuizPanelProps) {
  const [subject, setSubject] = useState<Subject | ''>(initialUnit?.subject || '');
  const [unitId, setUnitId] = useState<string>(initialUnit?.id || '');
  const [difficulty, setDifficulty] = useState<'Foundation' | 'JEE Main Standard' | 'JEE Advanced'>(
    'JEE Main Standard'
  );
  const [count, setCount] = useState<number>(5);

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [hintsOpen, setHintsOpen] = useState<Record<number, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialUnit) {
      setSubject(initialUnit.subject);
      setUnitId(initialUnit.id);
      onConsumeInitialUnit?.();
    }
  }, [initialUnit, onConsumeInitialUnit]);

  const subjectUnits = subject ? syllabus.filter((u) => u.subject === subject) : [];
  const selectedUnit = subjectUnits.find((u) => u.id === unitId) || null;

  const generateQuiz = async () => {
    if (!subject) {
      setError('Please select a subject and chapter name first.');
      return;
    }
    setLoading(true);
    setError(null);
    setSubmitted(false);
    setAnswers({});
    setHintsOpen({});

    try {
      const resp = await fetch('/api/ai/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          unitTitle: selectedUnit?.title || '',
          difficulty,
          count,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to generate JEE quiz.');
      }
      if (!Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error('No questions were returned. Please try again.');
      }
      setQuestions(data.questions as QuizQuestion[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate quiz.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitQuiz = () => {
    setSubmitted(true);
    const correctCount = questions.reduce(
      (acc, q, idx) => (answers[idx] === q.correctIndex ? acc + 1 : acc),
      0
    );
    const accuracy = questions.length ? Math.round((correctCount / questions.length) * 100) : 0;
    onSaveAttempt({
      subject: subject || 'Physics',
      unitTitle: selectedUnit?.title || `Mixed ${subject}`,
      score: correctCount,
      total: questions.length,
      accuracy,
    });
  };

  const correctTotal = questions.reduce(
    (acc, q, idx) => (answers[idx] === q.correctIndex ? acc + 1 : acc),
    0
  );
  const wrongTotal = questions.reduce(
    (acc, q, idx) => (answers[idx] !== undefined && answers[idx] !== q.correctIndex ? acc + 1 : acc),
    0
  );
  const ntaScore = correctTotal * 4 - wrongTotal;
  const maxNtaScore = questions.length * 4;

  return (
    <div className="space-y-6">
      {/* Configuration Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
              AI Practice Quiz Generator
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Single-correct JEE Main format (+4 / -1 marking) tailored to your syllabus unit.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {onOpenLiveRoom && (
              <button
                type="button"
                onClick={onOpenLiveRoom}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5 text-blue-600" />
                <span>Scan Teacher Quiz QR</span>
              </button>
            )}
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {quizHistory.length} quizzes logged
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Subject
            </label>
            <select
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value as Subject | '');
                setUnitId('');
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="">Select Subject</option>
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
              disabled={!subject}
              value={unitId}
              onChange={(e) => setUnitId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60"
            >
              <option value="">Select Chapter Name</option>
              {subjectUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  Unit {u.unitNumber}: {u.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Difficulty
            </label>
            <select
              value={difficulty}
              onChange={(e) =>
                setDifficulty(
                  e.target.value as 'Foundation' | 'JEE Main Standard' | 'JEE Advanced'
                )
              }
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="Foundation">Foundation</option>
              <option value="JEE Main Standard">JEE Main Standard</option>
              <option value="JEE Advanced">JEE Advanced</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              How Many Questions? (1–20)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={20}
                value={count}
                onChange={(e) =>
                  setCount(Math.min(20, Math.max(1, Number(e.target.value) || 1)))
                }
                aria-label="Number of questions"
                className="w-20 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 tabular-nums"
              />
              <div className="flex items-center gap-1 flex-wrap">
                {[3, 5, 10, 15].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCount(preset)}
                    className={`px-2 py-1.5 text-xs font-medium rounded-md border transition-colors tabular-nums ${
                      count === preset
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={loading}
            onClick={generateQuiz}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ClipboardList className="w-4 h-4" />
            )}
            <span>{loading ? 'Generating Quiz...' : 'Generate AI Quiz'}</span>
          </button>
        </div>
      </section>

      {/* Active Quiz Questions */}
      {questions.length > 0 && (
        <section className="space-y-4">
          {submitted && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Quiz Evaluation · +4 Correct / -1 Incorrect
                  </div>
                  <div className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50 mt-1 tabular-nums">
                    {ntaScore} / {maxNtaScore} Marks ({correctTotal} of {questions.length} correct)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={generateQuiz}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  Generate Fresh Set
                </button>
              </div>

              {onPlayGame && (correctTotal >= 1 || questions.length <= 2) && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <Gamepad2 className="w-4 h-4" />
                    <span>
                      Study Reward Unlocked — Pick an Online Game to Play with Classmates
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: 'formula-sprint', label: 'Formula Sprint Racer' },
                        { id: 'projectile-lab', label: 'Vector Trajectory Cannon' },
                        { id: 'memory-match', label: 'Formula & Constant Link' },
                        { id: 'equation-blitz', label: 'Reaction & Math Blitz' },
                      ] as const
                    ).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => onPlayGame(g.id)}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors whitespace-nowrap"
                      >
                        Play {g.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {!submitted && Object.keys(answers).length >= Math.min(2, questions.length) && onPlayGame && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-slate-700 dark:text-slate-300">
                <strong className="text-emerald-700 dark:text-emerald-400">
                  Checkpoint Reached:
                </strong>{' '}
                You answered {Object.keys(answers).length} questions — pick a study game break or finish & submit your quiz.
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onPlayGame('formula-sprint')}
                  className="px-3 py-1.5 rounded-lg border border-blue-600 text-xs font-medium text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 whitespace-nowrap"
                >
                  Formula Sprint
                </button>
                <button
                  type="button"
                  onClick={() => onPlayGame('projectile-lab')}
                  className="px-3 py-1.5 rounded-lg border border-blue-600 text-xs font-medium text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 whitespace-nowrap"
                >
                  Physics Cannon
                </button>
              </div>
            </div>
          )}

          {questions.map((q, qIdx) => {
            const chosen = answers[qIdx];
            const isCorrect = submitted && chosen === q.correctIndex;
            const isWrong = submitted && chosen !== undefined && chosen !== q.correctIndex;

            return (
              <article
                key={qIdx}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Question {qIdx + 1} · {q.conceptTag}
                    </div>
                    <div className="text-sm sm:text-base font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                      <MathContent text={q.prompt} />
                    </div>
                  </div>
                  {submitted && (
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-medium shrink-0 ${
                        isCorrect
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : isWrong
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {isCorrect ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>+4</span>
                        </>
                      ) : isWrong ? (
                        <>
                          <XCircle className="w-4 h-4" />
                          <span>-1</span>
                        </>
                      ) : (
                        <span>Unattempted</span>
                      )}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt, optIdx) => {
                    const selected = chosen === optIdx;
                    const revealCorrect = submitted && optIdx === q.correctIndex;
                    const revealWrong = submitted && selected && optIdx !== q.correctIndex;

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={submitted}
                        onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                        className={`text-left px-4 py-3 rounded-lg border text-sm transition-colors flex items-start gap-3 ${
                          revealCorrect
                            ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100'
                            : revealWrong
                              ? 'border-red-600 bg-red-50 dark:bg-red-950/40 text-red-950 dark:text-red-100'
                              : selected
                                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100'
                                : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <span className="font-mono text-xs font-semibold mt-0.5 shrink-0">
                          {String.fromCharCode(65 + optIdx)}.
                        </span>
                        <MathContent text={opt} inline />
                      </button>
                    );
                  })}
                </div>

                {!submitted && (
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setHintsOpen((prev) => ({ ...prev, [qIdx]: !prev[qIdx] }))
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>{hintsOpen[qIdx] ? 'Hide Hint' : 'Show Formula Hint'}</span>
                    </button>
                    {hintsOpen[qIdx] && (
                      <div className="mt-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                        <MathContent text={q.formulaHint} />
                      </div>
                    )}
                  </div>
                )}

                {submitted && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 leading-relaxed space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      Step-by-Step Solution
                    </div>
                    <MathContent text={q.explanation} />
                  </div>
                )}
              </article>
            );
          })}

          {!submitted && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSubmitQuiz}
                className="px-6 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium hover:bg-slate-800 dark:hover:bg-white transition-colors"
              >
                Submit & Grade Quiz
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
