import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  Mic,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { ChatMessage, Subject, SyllabusUnit } from '../types';
import { base64ToAudioUrl } from '../utils/audio';
import { MathContent } from './MathContent';

interface AiTutorPanelProps {
  userId: string;
  syllabus: SyllabusUnit[];
  messages: ChatMessage[];
  onUpdateMessages: (updater: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])) => void;
  onResetChat: () => Promise<void> | void;
  initialSubject?: Subject | '';
  initialUnitTitle?: string;
  initialPrompt?: string;
  onConsumeInitialPrompt?: () => void;
}

export function AiTutorPanel({
  userId,
  syllabus,
  messages,
  onUpdateMessages,
  onResetChat,
  initialSubject = '',
  initialUnitTitle = '',
  initialPrompt = '',
  onConsumeInitialPrompt,
}: AiTutorPanelProps) {
  const [subject, setSubject] = useState<Subject | ''>(initialSubject);
  const [unitTitle, setUnitTitle] = useState<string>(initialUnitTitle);
  const [mode, setMode] = useState<'step-by-step' | 'socratic' | 'exam-shortcut'>('step-by-step');
  const [input, setInput] = useState(initialPrompt);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>({});

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialSubject) setSubject(initialSubject);
    if (initialUnitTitle) setUnitTitle(initialUnitTitle);
    if (initialPrompt) {
      setInput(initialPrompt);
      onConsumeInitialPrompt?.();
    }
  }, [initialSubject, initialUnitTitle, initialPrompt, onConsumeInitialPrompt]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming]);

  const subjectUnits = subject ? syllabus.filter((u) => u.subject === subject) : [];

  const starterPrompts = [
    'Derive the acceleration and tension for a two-mass pulley system on an inclined plane with friction.',
    'Explain why SN1 reactions favor polar protic solvents and racemization over SN2.',
    'Show how King property simplifies definite integrals from 0 to pi/2 involving sin(x) and cos(x).',
  ];

  const sendMessage = async (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || streaming) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toTimeString().slice(0, 5),
    };
    const assistantId = `msg-a-${Date.now() + 1}`;
    const assistantPlaceholder: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      text: '',
      timestamp: new Date().toTimeString().slice(0, 5),
    };

    const nextHistory = [...messages, userMsg];
    onUpdateMessages([...nextHistory, assistantPlaceholder]);
    if (!textToSend) setInput('');
    setStreaming(true);

    try {
      const resp = await fetch('/api/ai/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          subject: subject || undefined,
          unitTitle: unitTitle || undefined,
          mode,
        }),
      });

      if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({ error: 'Failed to reach AI Tutor.' }));
        throw new Error(errBody.error || `Request failed (${resp.status})`);
      }

      const reader = resp.body?.getReader();
      if (!reader) throw new Error('Streaming response unavailable.');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const payloadStr = line.slice(6).trim();
          if (!payloadStr) continue;
          const payload = JSON.parse(payloadStr) as {
            delta?: string;
            done?: boolean;
            error?: string;
          };
          if (payload.error) throw new Error(payload.error);
          if (payload.delta) {
            onUpdateMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, text: m.text + payload.delta } : m))
            );
          }
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to complete response.';
      setError(message);
      onUpdateMessages((prev) => prev.filter((m) => !(m.id === assistantId && !m.text)));
    } finally {
      setStreaming(false);
    }
  };

  const toggleVoiceRecording = async () => {
    setError(null);
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }

    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        setError('Voice recording is not supported in this browser.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/aac'];
      const supportedMime = candidates.find(
        (m) => typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(m)
      );
      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);
      const activeMime = recorder.mimeType || supportedMime || 'audio/mp4';
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: activeMime });
        setTranscribing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const res = String(reader.result || '');
              resolve(res.split(',')[1] || '');
            };
            reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
            reader.readAsDataURL(blob);
          });

          const resp = await fetch('/api/ai/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64: base64, mimeType: activeMime }),
          });
          const data = await resp.json();
          if (!resp.ok) throw new Error(data.error || 'Voice transcription failed.');
          if (data.text) {
            setInput((prev) => (prev ? `${prev} ${data.text}` : data.text));
          }
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Unable to transcribe audio.');
        } finally {
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError('Microphone permission is needed to record voice doubts.');
    }
  };

  const handleSpeakMessage = async (msg: ChatMessage) => {
    if (audioUrls[msg.id] || speakingMsgId === msg.id || !msg.text.trim()) return;
    setSpeakingMsgId(msg.id);
    setError(null);
    try {
      const resp = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: msg.text }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Unable to generate audio.');
      const url = base64ToAudioUrl(data.audioBase64, data.mimeType || 'audio/wav');
      setAudioUrls((prev) => ({ ...prev, [msg.id]: url }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Speech synthesis failed.');
    } finally {
      setSpeakingMsgId(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="space-y-6">
      {/* Context & Mode Controls */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Tutor Subject"
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value as Subject | '');
              setUnitTitle('');
            }}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="">Select Subject</option>
            <option value="Physics">Physics</option>
            <option value="Chemistry">Chemistry</option>
            <option value="Mathematics">Mathematics</option>
          </select>

          <select
            aria-label="Select Chapter Name"
            disabled={!subject}
            value={unitTitle}
            onChange={(e) => setUnitTitle(e.target.value)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 max-w-xs disabled:opacity-60"
          >
            <option value="">Select Chapter Name</option>
            {subjectUnits.map((u) => (
              <option key={u.id} value={u.title}>
                Unit {u.unitNumber}: {u.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(
              [
                { id: 'step-by-step', label: 'Step-by-Step' },
                { id: 'socratic', label: 'Socratic Hints' },
                { id: 'exam-shortcut', label: 'Exam Shortcuts' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === m.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={streaming}
            onClick={() => onResetChat()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </section>

      {/* Chat Viewport */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col h-[600px]">
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div className="flex items-center gap-3 text-[11px] text-slate-400 mb-1">
                <span>
                  {m.role === 'user' ? 'You' : 'JEEVERSE AI Tutor'} · {m.timestamp}
                </span>
                {m.role === 'assistant' && m.text && !streaming && (
                  <button
                    type="button"
                    onClick={() => handleSpeakMessage(m)}
                    className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    {speakingMsgId === m.id ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Volume2 className="w-3 h-3" />
                    )}
                    <span>{speakingMsgId === m.id ? 'Loading Audio...' : 'Listen'}</span>
                  </button>
                )}
              </div>

              <div
                className={`max-w-3xl rounded-xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                }`}
              >
                {m.text ? (
                  <MathContent text={m.text} />
                ) : (
                  <span className="inline-flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Working through equations...</span>
                  </span>
                )}
              </div>

              {audioUrls[m.id] && (
                <audio controls autoPlay playsInline src={audioUrls[m.id]} className="mt-2 h-9 max-w-sm w-full" />
              )}
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        {/* Starter Prompts when fresh */}
        {messages.length <= 1 && (
          <div className="px-6 pb-3 flex flex-wrap gap-2">
            {starterPrompts.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => sendMessage(p)}
                className="text-left px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs text-slate-700 dark:text-slate-300 hover:border-blue-500 transition-colors"
              >
                {p}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="mx-6 mb-3 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-end gap-2.5"
        >
          <button
            type="button"
            onClick={toggleVoiceRecording}
            disabled={transcribing || streaming}
            title={recording ? 'Stop recording' : 'Record voice doubt'}
            className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              recording
                ? 'border-red-600 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {transcribing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : recording ? (
              <Square className="w-4 h-4 fill-current" />
            ) : (
              <Mic className="w-4 h-4" />
            )}
            <span className="hidden sm:inline">
              {transcribing ? 'Transcribing...' : recording ? 'Stop' : 'Voice'}
            </span>
          </button>

          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type or record a Physics derivation, Organic mechanism, or Calculus problem..."
            className="flex-1 resize-none px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />

          <button
            type="submit"
            disabled={streaming || !input.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            {streaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>{streaming ? 'Solving' : 'Send'}</span>
          </button>
        </form>
      </section>

      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Sparkles className="w-3.5 h-3.5 text-blue-600" />
        <span>
          Supports text questions, voice doubt transcription, and spoken audio explanations.
        </span>
      </div>
    </div>
  );
}
