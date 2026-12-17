import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Crosshair,
  Flame,
  Gamepad2,
  Layers,
  Lock,
  Play,
  QrCode,
  Radio,
  RotateCcw,
  ScanLine,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  GameScoreRecord,
  LiveQuizRoom,
  StudyGameId,
  Subject,
  UserAccount,
} from '../types';
import { apiFetch } from '../utils/authSession';
import { playSfx } from '../utils/gameAudio';
import { MathContent } from './MathContent';
import { QrScannerModal } from './QrScannerModal';

export interface OnlineArcadePeer {
  userId: string;
  userName: string;
  gameId?: StudyGameId;
  progress: number;
  score: number;
  finished: boolean;
}

interface StudyGamesPanelProps {
  currentUser: UserAccount;
  gameScores: GameScoreRecord[];
  soloGameScores: GameScoreRecord[];
  initialRoomCode?: string;
  initialGameId?: StudyGameId | null;
  unlockedPasses: number;
  onConsumePass?: () => void;
  onSaveGameScore: (input: {
    gameId: StudyGameId;
    gameTitle: string;
    subject: Subject | 'Mixed';
    playMode?: 'solo' | 'online';
    score: number;
    streak: number;
    accuracy: number;
    roomCode?: string;
  }) => Promise<void>;
  onUpdateScoresList?: (scores: GameScoreRecord[]) => void;
}

interface GameCatalogItem {
  id: StudyGameId;
  title: string;
  tagline: string;
  subjectTag: Subject | 'Mixed';
  modeLabel: string;
  icon: React.ReactNode;
}

const GAME_CATALOG: GameCatalogItem[] = [
  {
    id: 'formula-sprint',
    title: 'Formula Sprint Racer',
    tagline: 'Live multiplayer STEM speed duel. Solve rapid JEE prompts to boost your rover across the track.',
    subjectTag: 'Mixed',
    modeLabel: 'Live Multiplayer',
    icon: <Zap className="w-5 h-5 text-amber-600 dark:text-amber-400" />,
  },
  {
    id: 'projectile-lab',
    title: 'Vector Trajectory Cannon',
    tagline: 'Interactive 2D physics simulation. Aim angle & velocity using real kinematics to hit targets.',
    subjectTag: 'Physics',
    modeLabel: '2D Physics Canvas',
    icon: <Crosshair className="w-5 h-5 text-blue-600 dark:text-blue-400" />,
  },
  {
    id: 'memory-match',
    title: 'Formula & Constant Link',
    tagline: 'Match JEE formulas, SI units, reagents, and calculus identities with fewest flips.',
    subjectTag: 'Mixed',
    modeLabel: 'Memory Challenge',
    icon: <Layers className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />,
  },
  {
    id: 'equation-blitz',
    title: 'Reaction & Math Blitz',
    tagline: 'Fast-paced 45s arcade reflex drill — solve falling calculation cards before they drop.',
    subjectTag: 'Mathematics',
    modeLabel: 'Timed Arcade',
    icon: <Flame className="w-5 h-5 text-rose-600 dark:text-rose-400" />,
  },
];

interface SprintPrompt {
  prompt: string;
  options: string[];
  correctIndex: number;
  subject: Subject;
}

const SPRINT_BANK: SprintPrompt[] = [
  {
    prompt: 'Dimensional formula of Planck constant $h$ is:',
    options: ['$[ML^2T^{-1}]$', '$[ML^2T^{-2}]$', '$[MLT^{-1}]$', '$[M^0L^2T^{-1}]$'],
    correctIndex: 0,
    subject: 'Physics',
  },
  {
    prompt: 'Escape velocity from Earth surface of radius $R$ is:',
    options: ['$\\sqrt{gR}$', '$\\sqrt{2gR}$', '$2\\sqrt{gR}$', '$\\frac{gR}{2}$'],
    correctIndex: 1,
    subject: 'Physics',
  },
  {
    prompt: 'Hybridization of $\\text{SF}_6$ central atom is:',
    options: ['$sp^3$', '$sp^3d$', '$sp^3d^2$', '$dsp^2$'],
    correctIndex: 2,
    subject: 'Chemistry',
  },
  {
    prompt: 'Derivative of $\\ln(\\sec x + \\tan x)$ is:',
    options: ['$\\sec x$', '$\\tan x$', '$\\sec^2 x$', '$\\csc x$'],
    correctIndex: 0,
    subject: 'Mathematics',
  },
  {
    prompt: 'Maximum horizontal range for speed $u$ occurs at angle:',
    options: ['$30^\\circ$', '$45^\\circ$', '$60^\\circ$', '$75^\\circ$'],
    correctIndex: 1,
    subject: 'Physics',
  },
  {
    prompt: 'Bond order of $\\text{O}_2$ molecule via MOT is:',
    options: ['$1$', '$1.5$', '$2$', '$2.5$'],
    correctIndex: 2,
    subject: 'Chemistry',
  },
  {
    prompt: 'Value of $\\int_0^{\\pi/2} \\frac{\\sin x}{\\sin x + \\cos x}\\,dx$ is:',
    options: ['$\\frac{\\pi}{2}$', '$\\frac{\\pi}{4}$', '$1$', '$0$'],
    correctIndex: 1,
    subject: 'Mathematics',
  },
  {
    prompt: 'SI unit of magnetic flux is:',
    options: ['Tesla', 'Weber', 'Henry', 'Gauss'],
    correctIndex: 1,
    subject: 'Physics',
  },
  {
    prompt: 'pH of $10^{-3}\\text{ M HCl}$ solution at $25^\\circ\\text{C}$ is:',
    options: ['$1$', '$2$', '$3$', '$11$'],
    correctIndex: 2,
    subject: 'Chemistry',
  },
  {
    prompt: 'Sum of infinite GP $1 + \\frac{1}{2} + \\frac{1}{4} + \\dots$ is:',
    options: ['$1.5$', '$2$', '$2.5$', '$4$'],
    correctIndex: 1,
    subject: 'Mathematics',
  },
  {
    prompt: 'Moment of inertia of a solid sphere about diameter is:',
    options: ['$\\frac{2}{5}MR^2$', '$\\frac{2}{3}MR^2$', '$\\frac{1}{2}MR^2$', '$MR^2$'],
    correctIndex: 0,
    subject: 'Physics',
  },
  {
    prompt: 'If $\\omega$ is cube root of unity, $1 + \\omega + \\omega^2 =$:',
    options: ['$1$', '$3$', '$0$', '$-1$'],
    correctIndex: 2,
    subject: 'Mathematics',
  },
];

const MEMORY_PAIRS: Array<{ id: string; left: string; right: string; subject: Subject }> = [
  { id: 'm1', left: "Ohm's Law", right: '$V = IR$', subject: 'Physics' },
  { id: 'm2', left: 'Ideal Gas Law', right: '$PV = nRT$', subject: 'Chemistry' },
  { id: 'm3', left: 'Kinetic Energy', right: '$\\frac{1}{2}mv^2$', subject: 'Physics' },
  { id: 'm4', left: '$\\frac{d}{dx}(\\sin x)$', right: '$\\cos x$', subject: 'Mathematics' },
  { id: 'm5', left: 'Quadratic Roots Sum', right: '$-b/a$', subject: 'Mathematics' },
  { id: 'm6', left: 'Avogadro Constant', right: '$6.022 \\times 10^{23}$', subject: 'Chemistry' },
];

export function StudyGamesPanel({
  currentUser,
  gameScores,
  soloGameScores,
  initialRoomCode = '',
  initialGameId = null,
  unlockedPasses,
  onConsumePass,
  onSaveGameScore,
  onUpdateScoresList,
}: StudyGamesPanelProps) {
  const [selectedGame, setSelectedGame] = useState<StudyGameId>(initialGameId || 'formula-sprint');
  const [muted, setMuted] = useState(false);
  const [playMode, setPlayMode] = useState<'online' | 'solo'>('online');
  const [qrScannerOpen, setQrScannerOpen] = useState(false);
  const [scoreBoardTab, setScoreBoardTab] = useState<'online' | 'solo'>('online');

  // Room + WebSocket state
  const [roomInput, setRoomInput] = useState(initialRoomCode);
  const [activeRoom, setActiveRoom] = useState<LiveQuizRoom | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [roomLoading, setRoomLoading] = useState(false);
  const [roomAnswers, setRoomAnswers] = useState<Record<number, number>>({});
  const [roomCorrectMap, setRoomCorrectMap] = useState<Record<number, boolean>>({});
  const [roomView, setRoomView] = useState<'quiz' | 'games'>('quiz');

  const [wsConnected, setWsConnected] = useState(false);
  const [onlinePeers, setOnlinePeers] = useState<OnlineArcadePeer[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const activeChannel = activeRoom?.code || 'LOBBY';
  const effectiveMode: 'online' | 'solo' = activeRoom ? 'online' : playMode;

  // Join room helper
  const joinLiveRoom = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim().toUpperCase();
      if (!code) return;
      setRoomLoading(true);
      setRoomError(null);
      try {
        const resp = await apiFetch(`/api/quiz-rooms/${encodeURIComponent(code)}/join`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: currentUser.id,
            userName: currentUser.name,
            role: currentUser.role,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Could not join quiz room.');
        setActiveRoom(data.room as LiveQuizRoom);
        setPlayMode('online');
        setScoreBoardTab('online');
        setRoomAnswers({});
        setRoomCorrectMap({});
        setRoomView('quiz');
      } catch (err) {
        setRoomError(err instanceof Error ? err.message : 'Unable to join room.');
      } finally {
        setRoomLoading(false);
      }
    },
    [currentUser.id, currentUser.name, currentUser.role]
  );

  useEffect(() => {
    if (initialRoomCode) {
      setRoomInput(initialRoomCode);
      joinLiveRoom(initialRoomCode);
    }
  }, [initialRoomCode, joinLiveRoom]);

  useEffect(() => {
    if (initialGameId) {
      setSelectedGame(initialGameId);
      if (activeRoom) setRoomView('games');
    }
  }, [initialGameId, activeRoom]);

  // Real WebSocket connection with auto-reconnect
  useEffect(() => {
    let closedByUser = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = socket;

      socket.onopen = () => {
        setWsConnected(true);
        socket.send(
          JSON.stringify({
            type: 'channel:join',
            channel: activeChannel,
            roomCode: activeRoom?.code,
            userId: currentUser.id,
            userName: currentUser.name,
            role: currentUser.role,
          })
        );
      };

      socket.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as {
            type?: string;
            players?: OnlineArcadePeer[];
            room?: LiveQuizRoom | null;
            gameScores?: GameScoreRecord[];
          };
          if (msg.type === 'channel:state') {
            if (msg.players) setOnlinePeers(msg.players);
            if (msg.room) setActiveRoom(msg.room);
            if (msg.gameScores && onUpdateScoresList) onUpdateScoresList(msg.gameScores);
          } else if (msg.type === 'channel:presence' && msg.players) {
            setOnlinePeers(msg.players);
          } else if (msg.type === 'room:updated' && msg.room) {
            setActiveRoom(msg.room);
          } else if (msg.type === 'game:score_saved' && msg.gameScores && onUpdateScoresList) {
            onUpdateScoresList(msg.gameScores);
          }
        } catch {
          // ignore
        }
      };

      socket.onclose = () => {
        setWsConnected(false);
        if (!closedByUser) {
          reconnectTimer = setTimeout(connect, 2000);
        }
      };
    };

    connect();
    return () => {
      closedByUser = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [activeChannel, activeRoom?.code, currentUser.id, currentUser.name, currentUser.role, onUpdateScoresList]);

  const emitGameProgress = useCallback(
    (gameId: StudyGameId, progress: number, score: number, finished = false) => {
      if (effectiveMode === 'solo') return;
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'game:update',
            channel: activeChannel,
            roomCode: activeRoom?.code,
            userId: currentUser.id,
            userName: currentUser.name,
            gameId,
            progress,
            score,
            finished,
          })
        );
      }
    },
    [effectiveMode, activeChannel, activeRoom?.code, currentUser.id, currentUser.name]
  );

  // =========================================================
  // GAME 1: FORMULA SPRINT RACER (Live Multiplayer)
  // =========================================================
  const [sprintState, setSprintState] = useState<'idle' | 'playing' | 'finished'>('idle');
  const [sprintDeck, setSprintDeck] = useState<SprintPrompt[]>([]);
  const [sprintIdx, setSprintIdx] = useState(0);
  const [sprintScore, setSprintScore] = useState(0);
  const [sprintStreak, setSprintStreak] = useState(0);
  const [sprintBestStreak, setSprintBestStreak] = useState(0);
  const [sprintCorrect, setSprintCorrect] = useState(0);
  const [sprintFeedback, setSprintFeedback] = useState<'correct' | 'wrong' | null>(null);

  const startFormulaSprint = () => {
    const shuffled = [...SPRINT_BANK].sort(() => Math.random() - 0.5).slice(0, 8);
    setSprintDeck(shuffled);
    setSprintIdx(0);
    setSprintScore(0);
    setSprintStreak(0);
    setSprintBestStreak(0);
    setSprintCorrect(0);
    setSprintFeedback(null);
    setSprintState('playing');
    emitGameProgress('formula-sprint', 0, 0, false);
  };

  const handleSprintAnswer = async (optIdx: number) => {
    if (sprintState !== 'playing' || sprintFeedback !== null) return;
    const currentQ = sprintDeck[sprintIdx];
    const ok = optIdx === currentQ.correctIndex;
    const nextStreak = ok ? sprintStreak + 1 : 0;
    const nextBest = Math.max(sprintBestStreak, nextStreak);
    const delta = ok ? 50 + nextStreak * 15 : 0;
    const nextScore = sprintScore + delta;
    const nextCorrect = sprintCorrect + (ok ? 1 : 0);
    const progress = Math.round(((sprintIdx + 1) / sprintDeck.length) * 100);

    playSfx(ok ? 'correct' : 'wrong', muted);
    setSprintFeedback(ok ? 'correct' : 'wrong');
    setSprintScore(nextScore);
    setSprintStreak(nextStreak);
    setSprintBestStreak(nextBest);
    setSprintCorrect(nextCorrect);
    emitGameProgress('formula-sprint', progress, nextScore, sprintIdx + 1 >= sprintDeck.length);

    setTimeout(async () => {
      setSprintFeedback(null);
      if (sprintIdx + 1 >= sprintDeck.length) {
        setSprintState('finished');
        playSfx('victory', muted);
        const accuracy = Math.round((nextCorrect / sprintDeck.length) * 100);
        await onSaveGameScore({
          gameId: 'formula-sprint',
          gameTitle: 'Formula Sprint Racer',
          subject: 'Mixed',
          playMode: effectiveMode,
          score: nextScore,
          streak: nextBest,
          accuracy,
          roomCode: effectiveMode === 'online' ? activeRoom?.code : undefined,
        });
      } else {
        setSprintIdx((i) => i + 1);
      }
    }, 450);
  };

  // =========================================================
  // GAME 2: FORMULA & CONSTANT MEMORY MATCH
  // =========================================================
  interface MemoryCard {
    uid: string;
    pairId: string;
    label: string;
    matched: boolean;
  }
  const [memState, setMemState] = useState<'idle' | 'playing' | 'finished'>('idle');
  const [memCards, setMemCards] = useState<MemoryCard[]>([]);
  const [memFlipped, setMemFlipped] = useState<number[]>([]);
  const [memMoves, setMemMoves] = useState(0);
  const [memSeconds, setMemSeconds] = useState(0);
  const [memFinalScore, setMemFinalScore] = useState(0);

  useEffect(() => {
    if (memState !== 'playing') return;
    const id = setInterval(() => setMemSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [memState]);

  const startMemoryMatch = () => {
    const raw: MemoryCard[] = MEMORY_PAIRS.flatMap((pair) => [
      { uid: `${pair.id}-L`, pairId: pair.id, label: pair.left, matched: false },
      { uid: `${pair.id}-R`, pairId: pair.id, label: pair.right, matched: false },
    ]).sort(() => Math.random() - 0.5);
    setMemCards(raw);
    setMemFlipped([]);
    setMemMoves(0);
    setMemSeconds(0);
    setMemFinalScore(0);
    setMemState('playing');
    emitGameProgress('memory-match', 0, 0, false);
  };

  const handleMemoryFlip = (idx: number) => {
    if (memState !== 'playing') return;
    if (memFlipped.length >= 2 || memFlipped.includes(idx) || memCards[idx].matched) return;
    playSfx('flip', muted);
    const nextFlipped = [...memFlipped, idx];
    setMemFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      const nextMoves = memMoves + 1;
      setMemMoves(nextMoves);
      const [firstIdx, secondIdx] = nextFlipped;
      const isMatch = memCards[firstIdx].pairId === memCards[secondIdx].pairId;

      if (isMatch) {
        playSfx('correct', muted);
        const updated = memCards.map((c, i) =>
          i === firstIdx || i === secondIdx ? { ...c, matched: true } : c
        );
        setMemCards(updated);
        setMemFlipped([]);
        const matchedCount = updated.filter((c) => c.matched).length;
        const progress = Math.round((matchedCount / updated.length) * 100);
        const liveScore = Math.max(120, 720 - nextMoves * 25 - memSeconds * 2);
        emitGameProgress('memory-match', progress, liveScore, matchedCount === updated.length);

        if (matchedCount === updated.length) {
          setMemFinalScore(liveScore);
          setMemState('finished');
          playSfx('victory', muted);
          const accuracy = Math.min(100, Math.round((MEMORY_PAIRS.length / nextMoves) * 100));
          onSaveGameScore({
            gameId: 'memory-match',
            gameTitle: 'Formula & Constant Link',
            subject: 'Mixed',
            playMode: effectiveMode,
            score: liveScore,
            streak: MEMORY_PAIRS.length,
            accuracy,
            roomCode: effectiveMode === 'online' ? activeRoom?.code : undefined,
          });
        }
      } else {
        setTimeout(() => setMemFlipped([]), 650);
      }
    }
  };

  // =========================================================
  // GAME 3: VECTOR TRAJECTORY CANNON (2D Canvas Physics)
  // =========================================================
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [projState, setProjState] = useState<'idle' | 'playing' | 'finished'>('idle');
  const [angleDeg, setAngleDeg] = useState(45);
  const [speedV0, setSpeedV0] = useState(32);
  const [projShotsLeft, setProjShotsLeft] = useState(6);
  const [projScore, setProjScore] = useState(0);
  const [projHits, setProjHits] = useState(0);
  const [targetPos, setTargetPos] = useState<{ x: number; y: number }>({ x: 85, y: 12 });
  const [lastShotNote, setLastShotNote] = useState<string>('Aim angle & speed to strike the floating beacon.');
  const animRef = useRef<number | null>(null);
  const activeBallRef = useRef<{ x: number; y: number; vx: number; vy: number; trail: Array<{ x: number; y: number }> } | null>(null);

  const spawnTarget = () => ({
    x: 45 + Math.round(Math.random() * 68),
    y: 4 + Math.round(Math.random() * 24),
  });

  const theoreticalRange = useMemo(() => {
    const rad = (angleDeg * Math.PI) / 180;
    return ((speedV0 * speedV0 * Math.sin(2 * rad)) / 9.8).toFixed(1);
  }, [angleDeg, speedV0]);

  const drawProjectileScene = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const scaleX = w / 130;
    const scaleY = (h - 24) / 60;
    const groundY = h - 24;

    ctx.clearRect(0, 0, w, h);

    // Dark telemetry sky
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    // Subtle meter grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let xm = 20; xm <= 120; xm += 20) {
      const px = xm * scaleX;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, groundY);
      ctx.stroke();
    }
    for (let ym = 10; ym <= 50; ym += 10) {
      const py = groundY - ym * scaleY;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.stroke();
    }

    // Ground
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, groundY, w, 24);

    // Launcher barrel
    const originX = 8 * scaleX;
    const originY = groundY;
    const rad = (angleDeg * Math.PI) / 180;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(originX + Math.cos(rad) * 28, originY - Math.sin(rad) * 28);
    ctx.stroke();

    // Target beacon
    const tx = targetPos.x * scaleX;
    const ty = groundY - targetPos.y * scaleY;
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(tx, ty, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tx, ty, 18, 0, Math.PI * 2);
    ctx.stroke();

    // Trail & Projectile
    const ball = activeBallRef.current;
    if (ball) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ball.trail.forEach((pt, idx) => {
        const px = pt.x * scaleX;
        const py = groundY - pt.y * scaleY;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ball.x * scaleX, groundY - ball.y * scaleY, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [angleDeg, targetPos]);

  useEffect(() => {
    drawProjectileScene();
  }, [drawProjectileScene]);

  useEffect(() => {
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, []);

  const startProjectileLab = () => {
    if (animRef.current) cancelAnimationFrame(animRef.current);
    activeBallRef.current = null;
    setProjScore(0);
    setProjHits(0);
    setProjShotsLeft(6);
    setTargetPos(spawnTarget());
    setLastShotNote('Adjust θ and v₀ then click Fire.');
    setProjState('playing');
    emitGameProgress('projectile-lab', 0, 0, false);
  };

  const fireProjectile = () => {
    if (projState !== 'playing' || activeBallRef.current || projShotsLeft <= 0) return;
    playSfx('shoot', muted);
    const rad = (angleDeg * Math.PI) / 180;
    const vx = speedV0 * Math.cos(rad);
    const vy = speedV0 * Math.sin(rad);
    activeBallRef.current = { x: 8, y: 0, vx, vy, trail: [{ x: 8, y: 0 }] };

    const stepMs = 0.04;
    let t = 0;

    const tick = () => {
      const ball = activeBallRef.current;
      if (!ball) return;
      t += stepMs;
      ball.x = 8 + ball.vx * t;
      ball.y = ball.vy * t - 0.5 * 9.8 * t * t;
      ball.trail.push({ x: ball.x, y: ball.y });
      drawProjectileScene();

      const dist = Math.hypot(ball.x - targetPos.x, ball.y - targetPos.y);
      if (dist <= 5.5) {
        activeBallRef.current = null;
        playSfx('hit', muted);
        const nextScore = projScore + 120;
        const nextHits = projHits + 1;
        const nextShots = projShotsLeft - 1;
        setProjScore(nextScore);
        setProjHits(nextHits);
        setProjShotsLeft(nextShots);
        setTargetPos(spawnTarget());
        setLastShotNote('Direct hit! +120 pts');
        const progress = Math.round(((6 - nextShots) / 6) * 100);
        emitGameProgress('projectile-lab', progress, nextScore, nextShots <= 0);
        if (nextShots <= 0) {
          setProjState('finished');
          playSfx('victory', muted);
          onSaveGameScore({
            gameId: 'projectile-lab',
            gameTitle: 'Vector Trajectory Cannon',
            subject: 'Physics',
            playMode: effectiveMode,
            score: nextScore,
            streak: nextHits,
            accuracy: Math.round((nextHits / 6) * 100),
            roomCode: effectiveMode === 'online' ? activeRoom?.code : undefined,
          });
        }
        drawProjectileScene();
        return;
      }

      if (ball.y < 0 || ball.x > 135) {
        activeBallRef.current = null;
        playSfx('wrong', muted);
        const nextShots = projShotsLeft - 1;
        setProjShotsLeft(nextShots);
        setLastShotNote(`Missed target (landed at x=${Math.round(ball.x)}m).`);
        const progress = Math.round(((6 - nextShots) / 6) * 100);
        emitGameProgress('projectile-lab', progress, projScore, nextShots <= 0);
        if (nextShots <= 0) {
          setProjState('finished');
          onSaveGameScore({
            gameId: 'projectile-lab',
            gameTitle: 'Vector Trajectory Cannon',
            subject: 'Physics',
            playMode: effectiveMode,
            score: projScore,
            streak: projHits,
            accuracy: Math.round((projHits / 6) * 100),
            roomCode: effectiveMode === 'online' ? activeRoom?.code : undefined,
          });
        }
        drawProjectileScene();
        return;
      }

      animRef.current = requestAnimationFrame(tick);
    };

    animRef.current = requestAnimationFrame(tick);
  };

  // =========================================================
  // GAME 4: REACTION & MATH BLITZ (45s Reflex Arcade)
  // =========================================================
  const [blitzState, setBlitzState] = useState<'idle' | 'playing' | 'finished'>('idle');
  const [blitzSeconds, setBlitzSeconds] = useState(45);
  const [blitzPrompt, setBlitzPrompt] = useState<{ text: string; options: number[]; answer: number }>({
    text: '12 × 13',
    options: [146, 156, 166, 136],
    answer: 156,
  });
  const [blitzScore, setBlitzScore] = useState(0);
  const [blitzStreak, setBlitzStreak] = useState(0);
  const [blitzBestStreak, setBlitzBestStreak] = useState(0);
  const [blitzAnswered, setBlitzAnswered] = useState(0);
  const [blitzCorrect, setBlitzCorrect] = useState(0);

  const makeBlitzRound = () => {
    const mode = Math.floor(Math.random() * 3);
    let text = '';
    let answer = 0;
    if (mode === 0) {
      const a = 11 + Math.floor(Math.random() * 14);
      const b = 6 + Math.floor(Math.random() * 9);
      text = `${a} × ${b} = ?`;
      answer = a * b;
    } else if (mode === 1) {
      const base = 6 + Math.floor(Math.random() * 15);
      text = `${base}² − ${base} = ?`;
      answer = base * base - base;
    } else {
      const n = 2 + Math.floor(Math.random() * 7);
      text = `Molar mass of ${n} mol H₂O (g)`;
      answer = n * 18;
    }
    const opts = new Set<number>([answer]);
    while (opts.size < 4) {
      const delta = (Math.floor(Math.random() * 5) + 1) * (Math.random() > 0.5 ? 2 : -2);
      const cand = Math.max(2, answer + delta);
      opts.add(cand);
    }
    return { text, options: Array.from(opts).sort(() => Math.random() - 0.5), answer };
  };

  useEffect(() => {
    if (blitzState !== 'playing') return;
    if (blitzSeconds <= 0) {
      setBlitzState('finished');
      playSfx('victory', muted);
      emitGameProgress('equation-blitz', 100, blitzScore, true);
      const acc = blitzAnswered > 0 ? Math.round((blitzCorrect / blitzAnswered) * 100) : 0;
      onSaveGameScore({
        gameId: 'equation-blitz',
        gameTitle: 'Reaction & Math Blitz',
        subject: 'Mathematics',
        playMode: effectiveMode,
        score: blitzScore,
        streak: blitzBestStreak,
        accuracy: acc,
        roomCode: effectiveMode === 'online' ? activeRoom?.code : undefined,
      });
      return;
    }
    const id = setTimeout(() => setBlitzSeconds((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [
    blitzState,
    blitzSeconds,
    blitzScore,
    blitzAnswered,
    blitzCorrect,
    blitzBestStreak,
    effectiveMode,
    activeRoom?.code,
    muted,
    emitGameProgress,
    onSaveGameScore,
  ]);

  const startBlitz = () => {
    setBlitzScore(0);
    setBlitzStreak(0);
    setBlitzBestStreak(0);
    setBlitzAnswered(0);
    setBlitzCorrect(0);
    setBlitzSeconds(45);
    setBlitzPrompt(makeBlitzRound());
    setBlitzState('playing');
    emitGameProgress('equation-blitz', 0, 0, false);
  };

  const handleBlitzAnswer = (choice: number) => {
    if (blitzState !== 'playing') return;
    const ok = choice === blitzPrompt.answer;
    const nextStreak = ok ? blitzStreak + 1 : 0;
    const nextBest = Math.max(blitzBestStreak, nextStreak);
    const nextScore = Math.max(0, blitzScore + (ok ? 30 + nextStreak * 10 : -10));
    playSfx(ok ? 'correct' : 'wrong', muted);
    setBlitzScore(nextScore);
    setBlitzStreak(nextStreak);
    setBlitzBestStreak(nextBest);
    setBlitzAnswered((c) => c + 1);
    if (ok) setBlitzCorrect((c) => c + 1);
    setBlitzPrompt(makeBlitzRound());
    emitGameProgress('equation-blitz', Math.round(((45 - blitzSeconds) / 45) * 100), nextScore, false);
  };

  // =========================================================
  // LIVE QUIZ ROOM ANSWER HANDLER
  // =========================================================
  const handleRoomAnswer = async (qIdx: number, optIdx: number) => {
    if (!activeRoom || roomAnswers[qIdx] !== undefined) return;
    setRoomAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
    try {
      const resp = await apiFetch(`/api/quiz-rooms/${encodeURIComponent(activeRoom.code)}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          userName: currentUser.name,
          questionIndex: qIdx,
          selectedIndex: optIdx,
        }),
      });
      const data = await resp.json();
      if (resp.ok) {
        setActiveRoom(data.room as LiveQuizRoom);
        setRoomCorrectMap((prev) => ({ ...prev, [qIdx]: Boolean(data.isCorrect) }));
        playSfx(data.isCorrect ? 'correct' : 'wrong', muted);
      }
    } catch {
      // ignore transient network error
    }
  };

  const myRoomParticipant = activeRoom?.participants?.[currentUser.id];
  const roomGamesUnlocked = activeRoom
    ? (myRoomParticipant?.correctCount || 0) >= activeRoom.unlockThreshold ||
      (myRoomParticipant?.answeredCount || 0) >= activeRoom.questionCount
    : true;

  const sortedRoomPlayers = activeRoom
    ? Object.values(activeRoom.participants).sort(
        (a, b) => b.quizScore + b.gameScore - (a.quizScore + a.gameScore)
      )
    : [];

  return (
    <div className="space-y-6">
      {/* Top Bar: Join Live Teacher Quiz Room by Code / QR + Solo vs Online Mode + Presence */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
              Study Games & Live Quiz Arena
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Scan a teacher QR code for live quizzes, play multiplayer STEM games with peers, or switch to Solo Mode with separate score tracking.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            {!activeRoom && (
              <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setPlayMode('online');
                    setScoreBoardTab('online');
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-colors ${
                    effectiveMode === 'online'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Online Arena</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlayMode('solo');
                    setScoreBoardTab('solo');
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-colors ${
                    effectiveMode === 'solo'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Solo Single-Player</span>
                </button>
              </div>
            )}

            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300 tabular-nums">
              <Radio
                className={`w-3.5 h-3.5 ${
                  wsConnected ? 'text-emerald-600' : 'text-slate-400'
                }`}
              />
              <span>
                {wsConnected ? 'Live Sync' : 'Connecting'} · {Math.max(1, onlinePeers.length)} online
              </span>
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span className="text-slate-600 dark:text-slate-300 tabular-nums">
              Game Passes: <strong>{unlockedPasses}</strong>
            </span>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Unmute game audio' : 'Mute game audio'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Join Room Form + QR Scanner Button */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            joinLiveRoom(roomInput);
          }}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800"
        >
          <div className="relative flex-1 max-w-sm">
            <QrCode className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={roomInput}
              onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
              placeholder="Enter 6-character Quiz Code"
              className="w-full pl-9 pr-3 py-2 text-sm font-mono uppercase rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            disabled={roomLoading || !roomInput.trim()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
          >
            <Users className="w-4 h-4" />
            <span>{roomLoading ? 'Joining...' : 'Join Live Room'}</span>
          </button>
          <button
            type="button"
            onClick={() => setQrScannerOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <ScanLine className="w-4 h-4 text-blue-600" />
            <span>Scan QR Code</span>
          </button>
          {activeRoom && (
            <button
              type="button"
              onClick={() => {
                setActiveRoom(null);
                setRoomInput('');
                setRoomView('games');
              }}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Leave Room ({activeRoom.code})
            </button>
          )}
        </form>

        {roomError && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {roomError}
          </div>
        )}
      </section>

      <QrScannerModal
        open={qrScannerOpen}
        onClose={() => setQrScannerOpen(false)}
        onDetectedRoomCode={(code) => {
          setRoomInput(code);
          joinLiveRoom(code);
        }}
      />

      {/* Active Teacher Live Quiz Room Banner & Questions */}
      {activeRoom && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Room {activeRoom.code} · {activeRoom.subject} · {activeRoom.unitTitle} · Host:{' '}
                {activeRoom.createdByName}
              </div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50 mt-0.5">
                {activeRoom.title}
              </h2>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setRoomView('quiz')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  roomView === 'quiz'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Room Quiz ({myRoomParticipant?.answeredCount || 0}/{activeRoom.questionCount})
              </button>
              <button
                type="button"
                onClick={() => {
                  if (roomGamesUnlocked) setRoomView('games');
                }}
                disabled={!roomGamesUnlocked}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  roomView === 'games'
                    ? 'bg-blue-600 text-white'
                    : roomGamesUnlocked
                      ? 'text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-900/60'
                      : 'text-slate-400 dark:text-slate-600 cursor-not-allowed'
                }`}
              >
                {!roomGamesUnlocked && <Lock className="w-3 h-3" />}
                <span>
                  {roomGamesUnlocked
                    ? 'Play Unlocked Games'
                    : `Answer ${activeRoom.unlockThreshold} right to unlock`}
                </span>
              </button>
            </div>
          </div>

          {roomView === 'quiz' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 space-y-4">
                {activeRoom.questions.map((q, qIdx) => {
                  const chosen = roomAnswers[qIdx];
                  const answered = chosen !== undefined;
                  const isOk = roomCorrectMap[qIdx];
                  return (
                    <article
                      key={qIdx}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          <span className="font-mono text-xs text-slate-500 mr-2">Q{qIdx + 1}.</span>
                          <MathContent text={q.prompt} inline />
                        </div>
                        {answered && (
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-medium shrink-0 ${
                              isOk
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-red-700 dark:text-red-400'
                            }`}
                          >
                            {isOk ? (
                              <>
                                <CheckCircle2 className="w-4 h-4" />
                                <span>+4</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="w-4 h-4" />
                                <span>-1</span>
                              </>
                            )}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt, optIdx) => {
                          const picked = chosen === optIdx;
                          const revealCorrect = answered && optIdx === q.correctIndex;
                          const revealWrong = answered && picked && optIdx !== q.correctIndex;
                          return (
                            <button
                              key={optIdx}
                              type="button"
                              disabled={answered}
                              onClick={() => handleRoomAnswer(qIdx, optIdx)}
                              className={`text-left px-3 py-2.5 rounded-lg border text-xs sm:text-sm transition-colors flex items-start gap-2 ${
                                revealCorrect
                                  ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100'
                                  : revealWrong
                                    ? 'border-red-600 bg-red-50 dark:bg-red-950/40 text-red-950 dark:text-red-100'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500 text-slate-800 dark:text-slate-200'
                              }`}
                            >
                              <span className="font-mono font-semibold shrink-0">
                                {String.fromCharCode(65 + optIdx)}.
                              </span>
                              <MathContent text={opt} inline />
                            </button>
                          );
                        })}
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="lg:col-span-4 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Live Room Standings
                  </h3>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {sortedRoomPlayers.length} joined
                  </span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sortedRoomPlayers.map((p, idx) => (
                    <div key={p.userId} className="py-2.5 flex items-center justify-between text-xs">
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          {idx + 1}. {p.userName}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 tabular-nums">
                          Quiz {p.quizScore} pts · Game {p.gameScore} pts
                        </div>
                      </div>
                      <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                        {p.quizScore + p.gameScore}
                      </span>
                    </div>
                  ))}
                </div>
                {roomGamesUnlocked && (
                  <button
                    type="button"
                    onClick={() => setRoomView('games')}
                    className="w-full py-2.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 transition-colors"
                  >
                    Reward Unlocked — Pick a Study Game!
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Study Games Picker & Interactive Arena */}
      {(!activeRoom || roomView === 'games') && (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {GAME_CATALOG.map((g) => {
              const active = selectedGame === g.id;
              const allowed = !activeRoom || activeRoom.allowedGames.includes(g.id);
              return (
                <button
                  key={g.id}
                  type="button"
                  disabled={!allowed}
                  onClick={() => {
                    setSelectedGame(g.id);
                    if (unlockedPasses > 0 && onConsumePass) onConsumePass();
                  }}
                  className={`text-left p-5 rounded-xl border transition-colors space-y-2 ${
                    active
                      ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                  } disabled:opacity-45`}
                >
                  <div className="flex items-center justify-between">
                    {g.icon}
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {g.modeLabel}
                    </span>
                  </div>
                  <div className="font-display text-sm font-bold text-slate-900 dark:text-slate-50">
                    {g.title}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {g.tagline}
                  </p>
                </button>
              );
            })}
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Active Game Stage */}
            <section className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
              {/* GAME 1: FORMULA SPRINT RACER */}
              {selectedGame === 'formula-sprint' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
                        Formula Sprint Racer
                      </h2>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        Score: {sprintScore} · Streak: {sprintStreak}x · Progress:{' '}
                        {sprintState === 'playing'
                          ? `${sprintIdx + 1}/${sprintDeck.length}`
                          : sprintState === 'finished'
                            ? 'Complete'
                            : 'Ready'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={startFormulaSprint}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                    >
                      {sprintState === 'idle' ? <Play className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
                      <span>{sprintState === 'idle' ? 'Start Race' : 'Restart Race'}</span>
                    </button>
                  </div>

                  {/* Live Multiplayer Track (hidden when playing Solo Single-Player) */}
                  {effectiveMode === 'online' ? (
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Live Online Race Track ({Math.max(1, onlinePeers.length)} players)
                      </div>
                      {(onlinePeers.length > 0
                        ? onlinePeers
                        : [
                            {
                              userId: currentUser.id,
                              userName: currentUser.name,
                              progress:
                                sprintState === 'finished'
                                  ? 100
                                  : sprintDeck.length
                                    ? Math.round((sprintIdx / sprintDeck.length) * 100)
                                    : 0,
                              score: sprintScore,
                              finished: sprintState === 'finished',
                            },
                          ]
                      ).map((peer) => (
                        <div key={peer.userId} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-slate-800 dark:text-slate-200">
                              {peer.userName} {peer.userId === currentUser.id ? '(You)' : ''}
                            </span>
                            <span className="font-mono text-slate-500 tabular-nums">
                              {peer.progress}% · {peer.score} pts
                            </span>
                          </div>
                          <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-200 ${
                                peer.userId === currentUser.id ? 'bg-blue-600' : 'bg-emerald-500'
                              }`}
                              style={{ width: `${Math.max(4, peer.progress)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                      Solo Single-Player Mode active — your finish score saves separately to your Solo Scores history.
                    </div>
                  )}

                  {sprintState === 'idle' && (
                    <div className="py-8 text-center space-y-3">
                      <Gamepad2 className="w-10 h-10 text-blue-600 mx-auto" />
                      <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                        Answer 8 rapid-fire Physics, Chemistry & Calculus formula questions. Build streaks for bonus turbo points and outrun online classmates!
                      </p>
                      <button
                        type="button"
                        onClick={startFormulaSprint}
                        className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
                      >
                        Start Sprint Race
                      </button>
                    </div>
                  )}

                  {sprintState === 'playing' && sprintDeck[sprintIdx] && (
                    <div className="space-y-4">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {sprintDeck[sprintIdx].subject} · Question {sprintIdx + 1} of {sprintDeck.length}
                      </div>
                      <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        <MathContent text={sprintDeck[sprintIdx].prompt} />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {sprintDeck[sprintIdx].options.map((opt, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleSprintAnswer(idx)}
                            className="p-3.5 text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-blue-600 text-sm text-slate-900 dark:text-slate-100 transition-colors"
                          >
                            <MathContent text={opt} inline />
                          </button>
                        ))}
                      </div>
                      {sprintFeedback && (
                        <div
                          className={`text-xs font-semibold ${
                            sprintFeedback === 'correct'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {sprintFeedback === 'correct'
                            ? `Turbo Boost! Streak ${sprintStreak}x`
                            : 'Missed — streak reset'}
                        </div>
                      )}
                    </div>
                  )}

                  {sprintState === 'finished' && (
                    <div className="p-6 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-center space-y-2">
                      <Trophy className="w-8 h-8 text-emerald-600 mx-auto" />
                      <div className="font-display text-xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">
                        Finish Score: {sprintScore} pts
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                        {sprintCorrect}/{sprintDeck.length} accurate · Best streak {sprintBestStreak}x · Saved to leaderboard
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* GAME 2: MEMORY MATCH */}
              {selectedGame === 'memory-match' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
                        Formula & Constant Link
                      </h2>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        Moves: {memMoves} · Elapsed: {memSeconds}s
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={startMemoryMatch}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                    >
                      {memState === 'idle' ? <Play className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
                      <span>{memState === 'idle' ? 'Deal Cards' : 'New Shuffle'}</span>
                    </button>
                  </div>

                  {memState === 'idle' ? (
                    <div className="py-10 text-center space-y-3">
                      <Layers className="w-10 h-10 text-emerald-600 mx-auto" />
                      <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                        Pair each Physics, Chemistry, or Calculus law with its exact equation in the fewest moves.
                      </p>
                      <button
                        type="button"
                        onClick={startMemoryMatch}
                        className="px-5 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700"
                      >
                        Deal 12 Study Cards
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                        {memCards.map((card, idx) => {
                          const revealed = card.matched || memFlipped.includes(idx);
                          return (
                            <button
                              key={card.uid}
                              type="button"
                              onClick={() => handleMemoryFlip(idx)}
                              className={`h-24 p-3 rounded-xl border text-center flex items-center justify-center text-xs sm:text-sm font-medium transition-colors ${
                                card.matched
                                  ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100'
                                  : revealed
                                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-slate-900 dark:text-slate-50'
                                    : 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 text-slate-500 hover:border-blue-500'
                              }`}
                            >
                              {revealed ? <MathContent text={card.label} inline /> : 'JEE Card'}
                            </button>
                          );
                        })}
                      </div>
                      {memState === 'finished' && (
                        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-center text-sm font-semibold text-emerald-800 dark:text-emerald-200 tabular-nums">
                          All 6 pairs linked in {memMoves} moves ({memSeconds}s) — Score saved: {memFinalScore} pts
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* GAME 3: VECTOR TRAJECTORY CANNON */}
              {selectedGame === 'projectile-lab' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
                        Vector Trajectory Cannon
                      </h2>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        Score: {projScore} · Hits: {projHits} · Shots Left: {projShotsLeft}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={startProjectileLab}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                    >
                      {projState === 'idle' ? <Play className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
                      <span>{projState === 'idle' ? 'Start Mission' : 'Reset Range'}</span>
                    </button>
                  </div>

                  <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
                    <canvas ref={canvasRef} width={720} height={320} className="w-full h-auto block" />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1 tabular-nums">
                        Launch Angle θ: {angleDeg}°
                      </label>
                      <input
                        type="range"
                        min={15}
                        max={80}
                        value={angleDeg}
                        onChange={(e) => setAngleDeg(Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1 tabular-nums">
                        Initial Speed v₀: {speedV0} m/s
                      </label>
                      <input
                        type="range"
                        min={18}
                        max={44}
                        value={speedV0}
                        onChange={(e) => setSpeedV0(Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                        Range R ≈ {theoreticalRange} m
                      </div>
                      <button
                        type="button"
                        onClick={projState === 'playing' ? fireProjectile : startProjectileLab}
                        className="px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 whitespace-nowrap"
                      >
                        {projState === 'playing' ? 'Fire Shell' : 'Start Playing'}
                      </button>
                    </div>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">{lastShotNote}</div>
                </div>
              )}

              {/* GAME 4: REACTION & MATH BLITZ */}
              {selectedGame === 'equation-blitz' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
                        Reaction & Math Blitz
                      </h2>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        Time: {blitzSeconds}s · Score: {blitzScore} · Streak: {blitzStreak}x
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={startBlitz}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                    >
                      {blitzState === 'idle' ? <Play className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
                      <span>{blitzState === 'idle' ? 'Start 45s Blitz' : 'Restart Blitz'}</span>
                    </button>
                  </div>

                  {blitzState === 'idle' && (
                    <div className="py-10 text-center space-y-3">
                      <Flame className="w-10 h-10 text-rose-600 mx-auto" />
                      <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                        Sharpen JEE mental calculation speed — solve products, squares, and mole masses in 45 seconds.
                      </p>
                      <button
                        type="button"
                        onClick={startBlitz}
                        className="px-5 py-2.5 rounded-lg bg-rose-600 text-white text-sm font-medium hover:bg-rose-700"
                      >
                        Launch 45s Blitz
                      </button>
                    </div>
                  )}

                  {blitzState === 'playing' && (
                    <div className="space-y-5 py-4 text-center">
                      <div className="font-display text-3xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">
                        {blitzPrompt.text}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-xl mx-auto">
                        {blitzPrompt.options.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleBlitzAnswer(opt)}
                            className="py-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:border-blue-600 text-lg font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums"
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {blitzState === 'finished' && (
                    <div className="p-6 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-center space-y-2">
                      <Award className="w-8 h-8 text-blue-600 mx-auto" />
                      <div className="font-display text-xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">
                        Final Blitz Score: {blitzScore} pts
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                        {blitzCorrect}/{blitzAnswered} solved · Best streak {blitzBestStreak}x · Saved to database
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Right Sidebar: Separate Solo Scores & Online Leaderboard */}
            <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
                  {scoreBoardTab === 'solo'
                    ? 'My Solo Game Scores'
                    : currentUser.role === 'student'
                      ? 'My Online Scores'
                      : 'Online Leaderboard'}
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {scoreBoardTab === 'solo' ? soloGameScores.length : gameScores.length} logs
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() => setScoreBoardTab('online')}
                  className={`py-1.5 rounded-md font-medium transition-colors ${
                    scoreBoardTab === 'online'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Online ({gameScores.length})
                </button>
                <button
                  type="button"
                  onClick={() => setScoreBoardTab('solo')}
                  className={`py-1.5 rounded-md font-medium transition-colors ${
                    scoreBoardTab === 'solo'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Solo ({soloGameScores.length})
                </button>
              </div>

              {(() => {
                const activeList = scoreBoardTab === 'solo' ? soloGameScores : gameScores;
                if (activeList.length === 0) {
                  return (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {scoreBoardTab === 'solo'
                        ? 'Switch to Solo Single-Player mode and finish a game to store your solo high scores separately.'
                        : currentUser.role === 'student'
                          ? 'Finish an online round to store your private online scores here.'
                          : 'Finish an online round to record scores for this class.'}
                    </p>
                  );
                }
                return (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[420px] overflow-y-auto">
                    {activeList
                      .slice()
                      .sort((a, b) => b.score - a.score)
                      .slice(0, 12)
                      .map((rec, idx) => (
                        <div
                          key={rec.id}
                          className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                              {idx + 1}.{' '}
                              {scoreBoardTab === 'solo'
                                ? rec.gameTitle
                                : `${rec.userName} · ${rec.gameTitle}`}
                            </div>
                            <div className="text-slate-500 dark:text-slate-400">
                              {rec.accuracy}% acc · {rec.streak}x streak
                              {scoreBoardTab === 'solo'
                                ? ' · Solo'
                                : rec.roomCode
                                  ? ` · Room ${rec.roomCode}`
                                  : ' · Online'}
                            </div>
                          </div>
                          <span className="font-mono font-bold text-blue-700 dark:text-blue-400 tabular-nums shrink-0">
                            {rec.score}
                          </span>
                        </div>
                      ))}
                  </div>
                );
              })()}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
