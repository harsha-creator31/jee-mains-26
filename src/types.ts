export type Subject = 'Physics' | 'Chemistry' | 'Mathematics';
export type UserRole = 'student' | 'teacher' | 'admin';
export type TeacherStatus = 'approved' | 'pending' | 'rejected';
export type ResourceStatus = 'approved' | 'pending' | 'rejected';
export type ResourceKind = 'Video Lecture' | 'Concept Notes' | 'PYQ Archive' | 'Simulation';
export type TopicMastery = 'not_started' | 'in_progress' | 'completed' | 'mastered';

export interface SyllabusTopic {
  id: string;
  unitId: string;
  title: string;
  keyConcept: string;
  subConcepts?: string[];
  estimatedHours: number;
}

export interface SyllabusUnit {
  id: string;
  subject: Subject;
  classLevel: 'Class 11' | 'Class 12';
  unitNumber: number;
  title: string;
  weightage: 'High Yield' | 'Core' | 'Scoring';
  topics: SyllabusTopic[];
}

export interface LearningResource {
  id: string;
  unitId: string;
  subject: Subject;
  title: string;
  url: string;
  kind: ResourceKind;
  description: string;
  submittedBy: string;
  submittedById: string;
  status: ResourceStatus;
  createdAt: string;
}

export interface StudentProfile {
  classLevel: 'Class 11' | 'Class 12' | 'Dropper / Repeater';
  board?: string;
  schoolName?: string;
  phone?: string;
  city?: string;
  dateOfBirth?: string;
  bloodGroup?: string;
  fatherName?: string;
  fatherOccupation?: string;
  fatherPhone?: string;
  motherName?: string;
  motherOccupation?: string;
  motherPhone?: string;
  hobbies: string[];
  skills: string[];
  achievements?: string;
  bio?: string;
}

export interface TeacherProfile {
  phone?: string;
  primarySubject: Subject;
  additionalSubjects?: string;
  joiningYear: number;
  experienceYears: number;
  highestQualification: string;
  university?: string;
  currentInstitution?: string;
  designation?: string;
  specializations: string[];
  certifications?: string;
  resumeSummary: string;
  portfolioUrl?: string;
  resumeFileName?: string;
  resumeFileDataUrl?: string;
  credentialsVerified?: boolean;
  verifiedBy?: string;
  verifiedAt?: string;
}

export interface AdminStudentStats {
  masteredCount: number;
  completedCount: number;
  inProgressCount: number;
  quizCount: number;
  soloScoreCount: number;
  onlineScoreCount: number;
  recentQuizzes: QuizAttempt[];
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  teacherStatus?: TeacherStatus;
  targetExam?: string;
  targetScore?: number;
  dailyHours?: number;
  studentProfile?: StudentProfile;
  teacherProfile?: TeacherProfile;
  hasTeacherAccessPass?: boolean;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  targetRole: UserRole | 'all';
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
}

export interface AuditEntry {
  id: string;
  actor: string;
  role: UserRole;
  action: string;
  detail: string;
  timestamp: string;
}

export interface QuizQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  formulaHint: string;
  explanation: string;
  conceptTag: string;
}

export interface QuizAttempt {
  id: string;
  subject: Subject;
  unitTitle: string;
  score: number;
  total: number;
  accuracy: number;
  date: string;
}

export interface StudySprintPlan {
  strategySummary: string;
  generatedAt: string;
  days: Array<{
    dayLabel: string;
    theme: string;
    blocks: Array<{
      subject: string;
      durationHours: number;
      task: string;
    }>;
  }>;
}

export interface CalendarEvent {
  id: string;
  title: string;
  subject: Subject | 'Mock Test' | 'Revision';
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  durationMinutes: number;
  notes: string;
  completed: boolean;
}

export interface YouTubeVideoResult {
  videoId: string;
  title: string;
  channelTitle: string;
  url: string;
  thumbnailUrl: string;
  durationLabel?: string;
  viewCount?: number;
  viewsLabel?: string;
  isHighDemand?: boolean;
}

export interface LoginRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  role: UserRole;
  action: 'login' | 'register' | 'switch';
  device: string;
  timestamp: string;
}

export interface GroundedSource {
  title: string;
  url: string;
  domain?: string;
  trusted?: boolean;
}

export interface FlashcardItem {
  front: string;
  back: string;
  formula?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export type StudyGameId =
  | 'formula-sprint'
  | 'memory-match'
  | 'projectile-lab'
  | 'equation-blitz';

export interface GameScoreRecord {
  id: string;
  userId: string;
  userName: string;
  gameId: StudyGameId;
  gameTitle: string;
  subject: Subject | 'Mixed';
  playMode?: 'solo' | 'online';
  score: number;
  streak: number;
  accuracy: number;
  roomCode?: string;
  createdAt: string;
}

export interface LiveRoomParticipant {
  userId: string;
  userName: string;
  role: UserRole;
  quizScore: number;
  answeredCount: number;
  correctCount: number;
  gameScore: number;
  gameProgress: number;
  selectedGame?: StudyGameId;
  online: boolean;
  lastActive: string;
}

export interface LiveQuizRoom {
  code: string;
  title: string;
  subject: Subject;
  unitTitle: string;
  difficulty: 'Foundation' | 'JEE Main Standard' | 'JEE Advanced';
  questionCount: number;
  unlockThreshold: number;
  allowedGames: StudyGameId[];
  status: 'waiting' | 'active' | 'ended';
  createdById: string;
  createdByName: string;
  createdAt: string;
  questions: QuizQuestion[];
  participants: Record<string, LiveRoomParticipant>;
}

