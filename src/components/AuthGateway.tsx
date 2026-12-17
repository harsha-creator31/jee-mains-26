import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  FileUp,
  GraduationCap,
  KeyRound,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { StudentProfile, Subject, TeacherProfile, UserAccount, UserRole } from '../types';

interface AuthGatewayProps {
  adminNeedsClaim: boolean;
  hasEnvAdminPasscode: boolean;
  pendingRoomCode?: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onClaimAdmin: (input: { password: string; name?: string; email?: string }) => Promise<UserAccount>;
  onLogin: (input: {
    email: string;
    password: string;
    teacherAccessPassword?: string;
    roleHint?: UserRole;
  }) => Promise<UserAccount>;
  onRegister: (input: {
    name: string;
    email: string;
    password: string;
    role: 'student' | 'teacher';
    targetExam?: string;
    targetScore?: number;
    dailyHours?: number;
    studentProfile?: StudentProfile;
    teacherProfile?: TeacherProfile;
  }) => Promise<{ pendingApproval: boolean; message?: string; user: UserAccount }>;
}

type AuthMode = 'signin' | 'student-register' | 'teacher-apply' | 'admin';

const BLOOD_GROUPS = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
const HOBBY_SUGGESTIONS = ['Chess', 'Coding', 'Robotics', 'Cricket', 'Badminton', 'Reading', 'Music', 'Astronomy'];
const SKILL_SUGGESTIONS = ['Mental Math', 'Problem Solving', 'Python', 'Physics Modeling', 'Data Analysis', 'Public Speaking'];

export function AuthGateway({
  adminNeedsClaim,
  hasEnvAdminPasscode,
  pendingRoomCode,
  theme,
  onToggleTheme,
  onClaimAdmin,
  onLogin,
  onRegister,
}: AuthGatewayProps) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [loginRole, setLoginRole] = useState<'student' | 'teacher'>('student');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [teacherAccessPassword, setTeacherAccessPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Admin state
  const [adminName, setAdminName] = useState('Harsha Damireddy');
  const [adminEmail, setAdminEmail] = useState('admin@jeeverse.edu');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');

  // Student Registration State
  const [stName, setStName] = useState('');
  const [stEmail, setStEmail] = useState('');
  const [stPassword, setStPassword] = useState('');
  const [stClass, setStClass] = useState<StudentProfile['classLevel']>('Class 11');
  const [stBoard, setStBoard] = useState('CBSE');
  const [stSchool, setStSchool] = useState('');
  const [stPhone, setStPhone] = useState('');
  const [stCity, setStCity] = useState('');
  const [stDob, setStDob] = useState('');
  const [stBlood, setStBlood] = useState('O+');
  const [stTargetExam, setStTargetExam] = useState('JEE Main 2027 Session 1');
  const [stTargetScore, setStTargetScore] = useState(240);
  const [stDailyHours, setStDailyHours] = useState(6);
  const [stFatherName, setStFatherName] = useState('');
  const [stFatherOcc, setStFatherOcc] = useState('');
  const [stFatherPhone, setStFatherPhone] = useState('');
  const [stMotherName, setStMotherName] = useState('');
  const [stMotherOcc, setStMotherOcc] = useState('');
  const [stMotherPhone, setStMotherPhone] = useState('');
  const [stHobbiesText, setStHobbiesText] = useState('');
  const [stSkillsText, setStSkillsText] = useState('');
  const [stAchievements, setStAchievements] = useState('');
  const [stBio, setStBio] = useState('');

  // Teacher Application State
  const [tcName, setTcName] = useState('');
  const [tcEmail, setTcEmail] = useState('');
  const [tcPassword, setTcPassword] = useState('');
  const [tcPhone, setTcPhone] = useState('');
  const [tcSubject, setTcSubject] = useState<Subject>('Physics');
  const [tcExtraSubjects, setTcExtraSubjects] = useState('');
  const [tcJoiningYear, setTcJoiningYear] = useState(new Date().getFullYear());
  const [tcExperience, setTcExperience] = useState(4);
  const [tcQualification, setTcQualification] = useState('');
  const [tcUniversity, setTcUniversity] = useState('');
  const [tcInstitution, setTcInstitution] = useState('');
  const [tcDesignation, setTcDesignation] = useState('');
  const [tcSpecializations, setTcSpecializations] = useState('');
  const [tcCertifications, setTcCertifications] = useState('');
  const [tcSummary, setTcSummary] = useState('');
  const [tcPortfolioUrl, setTcPortfolioUrl] = useState('');
  const [tcResumeFileName, setTcResumeFileName] = useState('');
  const [tcResumeDataUrl, setTcResumeDataUrl] = useState('');

  const splitTags = (raw: string) =>
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const toggleTag = (currentText: string, setter: (v: string) => void, tag: string) => {
    const list = splitTags(currentText);
    if (list.some((item) => item.toLowerCase() === tag.toLowerCase())) {
      setter(list.filter((item) => item.toLowerCase() !== tag.toLowerCase()).join(', '));
    } else {
      setter([...list, tag].join(', '));
    }
  };

  const handleResumeFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setAuthError('Please upload a resume file smaller than 2 MB (PDF, DOC, DOCX, or TXT).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      setTcResumeFileName(file.name);
      setTcResumeDataUrl(result);
      setAuthError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);
    setSubmitting(true);
    try {
      await onLogin({
        email: loginEmail.trim(),
        password: loginPassword,
        teacherAccessPassword: loginRole === 'teacher' ? teacherAccessPassword : undefined,
        roleHint: loginRole,
      });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStudentRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);
    if (stPassword.length < 6) {
      setAuthError('Please choose a password of at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await onRegister({
        name: stName.trim(),
        email: stEmail.trim(),
        password: stPassword,
        role: 'student',
        targetExam: stTargetExam,
        targetScore: stTargetScore,
        dailyHours: stDailyHours,
        studentProfile: {
          classLevel: stClass,
          board: stBoard,
          schoolName: stSchool,
          phone: stPhone,
          city: stCity,
          dateOfBirth: stDob,
          bloodGroup: stBlood,
          fatherName: stFatherName,
          fatherOccupation: stFatherOcc,
          fatherPhone: stFatherPhone,
          motherName: stMotherName,
          motherOccupation: stMotherOcc,
          motherPhone: stMotherPhone,
          hobbies: splitTags(stHobbiesText),
          skills: splitTags(stSkillsText),
          achievements: stAchievements,
          bio: stBio,
        },
      });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to register student account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTeacherApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);
    if (tcPassword.length < 6) {
      setAuthError('Please choose a password of at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await onRegister({
        name: tcName.trim(),
        email: tcEmail.trim(),
        password: tcPassword,
        role: 'teacher',
        teacherProfile: {
          phone: tcPhone,
          primarySubject: tcSubject,
          additionalSubjects: tcExtraSubjects,
          joiningYear: tcJoiningYear,
          experienceYears: tcExperience,
          highestQualification: tcQualification,
          university: tcUniversity,
          currentInstitution: tcInstitution,
          designation: tcDesignation,
          specializations: splitTags(tcSpecializations),
          certifications: tcCertifications,
          resumeSummary: tcSummary,
          portfolioUrl: tcPortfolioUrl,
          resumeFileName: tcResumeFileName || undefined,
          resumeFileDataUrl: tcResumeDataUrl || undefined,
        },
      });
      if (res.pendingApproval) {
        setAuthSuccess(
          res.message ||
            'Application submitted! Wait for the Administrator to inspect your resume and provide your Teacher Access Password.'
        );
        setMode('signin');
        setLoginRole('teacher');
        setLoginEmail(tcEmail.trim());
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to submit teacher application.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);
    if (adminNeedsClaim) {
      if (adminPassword.length < 6) {
        setAuthError('Admin password must be at least 6 characters.');
        return;
      }
      if (adminPassword !== adminConfirmPassword) {
        setAuthError('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      try {
        await onClaimAdmin({
          password: adminPassword,
          name: adminName.trim(),
          email: adminEmail.trim(),
        });
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to claim admin account.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      await onLogin({
        email: adminEmail.trim(),
        password: adminPassword,
        roleHint: 'admin',
      });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid Administrator credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50">
              JEEVERSE AI
            </span>
            <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 ml-3">
              JEE Main 2027 Paper 1 · Student, Faculty & Admin Portal
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-8 py-8 space-y-6">
        {pendingRoomCode && (
          <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 text-sm text-blue-900 dark:text-blue-200">
            Live Quiz Room <strong className="font-mono">{pendingRoomCode}</strong> detected from QR / link.
            Sign in or create your Student account below to enter the room immediately.
          </div>
        )}

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setAuthError(null);
            }}
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-left transition-colors ${
              mode === 'signin'
                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
            }`}
          >
            <KeyRound className="w-4 h-4 shrink-0" />
            <div>
              <div className="text-sm font-semibold">Sign In</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Existing student or teacher
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('student-register');
              setAuthError(null);
              setAuthSuccess(null);
            }}
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-left transition-colors ${
              mode === 'student-register'
                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
            }`}
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            <div>
              <div className="text-sm font-semibold">Student Account</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Profile, parents & hobbies
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('teacher-apply');
              setAuthError(null);
              setAuthSuccess(null);
            }}
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-left transition-colors ${
              mode === 'teacher-apply'
                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
            }`}
          >
            <GraduationCap className="w-4 h-4 shrink-0" />
            <div>
              <div className="text-sm font-semibold">Teacher Application</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Submit resume for approval
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('admin');
              setAuthError(null);
              setAuthSuccess(null);
            }}
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-left transition-colors ${
              mode === 'admin'
                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
            }`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <div>
              <div className="text-sm font-semibold">Admin Portal</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Verify teachers & manage
              </div>
            </div>
          </button>
        </div>

        {authError && (
          <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
            {authError}
          </div>
        )}
        {authSuccess && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-800 dark:text-emerald-300 flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{authSuccess}</span>
          </div>
        )}

        {/* TAB 1: SIGN IN */}
        {mode === 'signin' && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 max-w-xl mx-auto space-y-6">
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-50">
                Sign In to JEEVERSE AI
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                New students start with a fresh 0% syllabus progress slate. Teachers require Admin approval and their issued Teacher Access Password.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              {(['student', 'teacher'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setLoginRole(r);
                    setAuthError(null);
                  }}
                  className={`py-2 text-xs font-semibold rounded-md capitalize transition-colors ${
                    loginRole === r
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {r} Sign In
                </button>
              ))}
            </div>

            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Registered Email
                </label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder={loginRole === 'teacher' ? 'faculty@jeeverse.edu' : 'student@example.com'}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Account Password
                </label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              {loginRole === 'teacher' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Admin-Issued Teacher Access Password
                  </label>
                  <input
                    type="password"
                    required
                    value={teacherAccessPassword}
                    onChange={(e) => setTeacherAccessPassword(e.target.value)}
                    placeholder="Passcode provided by Admin after credential check"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20 text-slate-900 dark:text-slate-100"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Only teachers whose resume & credentials were verified by Admin receive this access password.
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {submitting ? 'Verifying...' : `Sign In as ${loginRole === 'teacher' ? 'Teacher' : 'Student'}`}
              </button>
            </form>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>First time here?</span>
              <button
                type="button"
                onClick={() => setMode(loginRole === 'teacher' ? 'teacher-apply' : 'student-register')}
                className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                {loginRole === 'teacher'
                  ? 'Submit Teacher Application & Resume'
                  : 'Create Student Account with Details'}
              </button>
            </div>
          </section>
        )}

        {/* TAB 2: STUDENT REGISTRATION */}
        {mode === 'student-register' && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-50">
                  Student Registration & Academic Resume
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Enter your class, family details, blood group, hobbies, and skills. Your classes start completely fresh so you track every topic yourself.
                </p>
              </div>
              <BookOpen className="w-6 h-6 text-blue-600 shrink-0 hidden sm:block" />
            </div>

            <form onSubmit={handleStudentRegister} className="space-y-6">
              {/* Section 1: Account & Academic */}
              <div className="space-y-4">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  1. Account & Class Details
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={stName}
                      onChange={(e) => setStName(e.target.value)}
                      placeholder="e.g. Riya Kulkarni"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Email Address *</label>
                    <input
                      type="email"
                      required
                      value={stEmail}
                      onChange={(e) => setStEmail(e.target.value)}
                      placeholder="riya@example.com"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Create Password (min 6 chars) *</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={stPassword}
                      onChange={(e) => setStPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">Class / Grade *</label>
                    <select
                      value={stClass}
                      onChange={(e) => setStClass(e.target.value as StudentProfile['classLevel'])}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    >
                      <option value="Class 11">Class 11</option>
                      <option value="Class 12">Class 12</option>
                      <option value="Dropper / Repeater">Dropper / Repeater</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Board</label>
                    <input
                      type="text"
                      value={stBoard}
                      onChange={(e) => setStBoard(e.target.value)}
                      placeholder="CBSE / ICSE / State"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">School / College Name</label>
                    <input
                      type="text"
                      value={stSchool}
                      onChange={(e) => setStSchool(e.target.value)}
                      placeholder="Delhi Public School"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">City / State</label>
                    <input
                      type="text"
                      value={stCity}
                      onChange={(e) => setStCity(e.target.value)}
                      placeholder="Hyderabad, Telangana"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">Target Exam</label>
                    <input
                      type="text"
                      value={stTargetExam}
                      onChange={(e) => setStTargetExam(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Target Score (/300)</label>
                    <input
                      type="number"
                      min={100}
                      max={300}
                      value={stTargetScore}
                      onChange={(e) => setStTargetScore(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Daily Study Hours ({stDailyHours}h)</label>
                    <input
                      type="range"
                      min={2}
                      max={14}
                      value={stDailyHours}
                      onChange={(e) => setStDailyHours(Number(e.target.value))}
                      className="w-full accent-blue-600 mt-2"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Personal & Parents */}
              <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  2. Parents & Personal Information
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">Student Phone</label>
                    <input
                      type="tel"
                      value={stPhone}
                      onChange={(e) => setStPhone(e.target.value)}
                      placeholder="+91 98..."
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Date of Birth</label>
                    <input
                      type="date"
                      value={stDob}
                      onChange={(e) => setStDob(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Blood Group</label>
                    <select
                      value={stBlood}
                      onChange={(e) => setStBlood(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    >
                      {BLOOD_GROUPS.map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">Father's Name</label>
                    <input
                      type="text"
                      value={stFatherName}
                      onChange={(e) => setStFatherName(e.target.value)}
                      placeholder="Father's full name"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Father's Occupation</label>
                    <input
                      type="text"
                      value={stFatherOcc}
                      onChange={(e) => setStFatherOcc(e.target.value)}
                      placeholder="e.g. Engineer / Business"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Father's Phone</label>
                    <input
                      type="tel"
                      value={stFatherPhone}
                      onChange={(e) => setStFatherPhone(e.target.value)}
                      placeholder="+91 ..."
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">Mother's Name</label>
                    <input
                      type="text"
                      value={stMotherName}
                      onChange={(e) => setStMotherName(e.target.value)}
                      placeholder="Mother's full name"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Mother's Occupation</label>
                    <input
                      type="text"
                      value={stMotherOcc}
                      onChange={(e) => setStMotherOcc(e.target.value)}
                      placeholder="e.g. Educator / Doctor"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Mother's Phone</label>
                    <input
                      type="tel"
                      value={stMotherPhone}
                      onChange={(e) => setStMotherPhone(e.target.value)}
                      placeholder="+91 ..."
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Hobbies, Skills & Resume */}
              <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  3. Hobbies, Skills & Student Bio
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">Hobbies & Interests (comma-separated)</label>
                    <input
                      type="text"
                      value={stHobbiesText}
                      onChange={(e) => setStHobbiesText(e.target.value)}
                      placeholder="Chess, Robotics, Reading"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {HOBBY_SUGGESTIONS.map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => toggleTag(stHobbiesText, setStHobbiesText, h)}
                          className="px-2 py-0.5 text-[11px] rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          + {h}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Skills & Strengths (comma-separated)</label>
                    <input
                      type="text"
                      value={stSkillsText}
                      onChange={(e) => setStSkillsText(e.target.value)}
                      placeholder="Mental Math, Python, Problem Solving"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {SKILL_SUGGESTIONS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => toggleTag(stSkillsText, setStSkillsText, s)}
                          className="px-2 py-0.5 text-[11px] rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          + {s}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">Academic Achievements / Olympiads</label>
                    <input
                      type="text"
                      value={stAchievements}
                      onChange={(e) => setStAchievements(e.target.value)}
                      placeholder="e.g. NTSE Scholar, IOQM Qualified"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">About Yourself / Career Goal</label>
                    <input
                      type="text"
                      value={stBio}
                      onChange={(e) => setStBio(e.target.value)}
                      placeholder="Aiming for Computer Science at NIT/IIT"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                  {submitting ? 'Creating Student Profile...' : 'Create Student Account & Enter Classes'}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* TAB 3: TEACHER PROFESSIONAL APPLICATION & RESUME */}
        {mode === 'teacher-apply' && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-50">
                Faculty Application & Professional Resume Submission
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Submit your academic credentials, joining year, teaching experience, and resume. The Administrator inspects every application and issues a Teacher Access Password before login is enabled.
              </p>
            </div>

            <form onSubmit={handleTeacherApply} className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={tcName}
                    onChange={(e) => setTcName(e.target.value)}
                    placeholder="Prof. Anirudh Rao"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Professional Email *</label>
                  <input
                    type="email"
                    required
                    value={tcEmail}
                    onChange={(e) => setTcEmail(e.target.value)}
                    placeholder="anirudh.phy@institute.edu"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Account Password (min 6 chars) *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={tcPassword}
                    onChange={(e) => setTcPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Contact Phone</label>
                  <input
                    type="tel"
                    value={tcPhone}
                    onChange={(e) => setTcPhone(e.target.value)}
                    placeholder="+91 98..."
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Primary Subject *</label>
                  <select
                    value={tcSubject}
                    onChange={(e) => setTcSubject(e.target.value as Subject)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="Physics">Physics</option>
                    <option value="Chemistry">Chemistry</option>
                    <option value="Mathematics">Mathematics</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Joining Year *</label>
                  <input
                    type="number"
                    required
                    min={1985}
                    max={2035}
                    value={tcJoiningYear}
                    onChange={(e) => setTcJoiningYear(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Experience (Years) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={50}
                    value={tcExperience}
                    onChange={(e) => setTcExperience(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Additional Subjects</label>
                  <input
                    type="text"
                    value={tcExtraSubjects}
                    onChange={(e) => setTcExtraSubjects(e.target.value)}
                    placeholder="e.g. Calculus, Mechanics"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Highest Qualification / Degree *</label>
                  <input
                    type="text"
                    required
                    value={tcQualification}
                    onChange={(e) => setTcQualification(e.target.value)}
                    placeholder="M.Sc. Physics / Ph.D. / B.Tech"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">University / Alma Mater</label>
                  <input
                    type="text"
                    value={tcUniversity}
                    onChange={(e) => setTcUniversity(e.target.value)}
                    placeholder="IIT Bombay"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Current / Previous Institution</label>
                  <input
                    type="text"
                    value={tcInstitution}
                    onChange={(e) => setTcInstitution(e.target.value)}
                    placeholder="FIITJEE / Allen / Junior College"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Designation</label>
                  <input
                    type="text"
                    value={tcDesignation}
                    onChange={(e) => setTcDesignation(e.target.value)}
                    placeholder="Senior Lecturer / HOD"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Topic Specializations (comma-separated)</label>
                  <input
                    type="text"
                    value={tcSpecializations}
                    onChange={(e) => setTcSpecializations(e.target.value)}
                    placeholder="Rotational Dynamics, Electrodynamics, Calculus"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Certifications, Awards & Publications</label>
                  <input
                    type="text"
                    value={tcCertifications}
                    onChange={(e) => setTcCertifications(e.target.value)}
                    placeholder="GATE AIR 42 · Authored JEE Problem Bank"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Professional Resume Summary & Experience *</label>
                <textarea
                  required
                  rows={3}
                  value={tcSummary}
                  onChange={(e) => setTcSummary(e.target.value)}
                  placeholder="Describe your teaching career, JEE batches mentored, curriculum design, and key academic results..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Portfolio / LinkedIn / Google Scholar URL</label>
                  <input
                    type="url"
                    value={tcPortfolioUrl}
                    onChange={(e) => setTcPortfolioUrl(e.target.value)}
                    placeholder="https://linkedin.com/in/..."
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Upload Resume Document (PDF / DOCX / TXT, max 2 MB)
                  </label>
                  <label className="flex items-center justify-between px-3 py-2 text-sm rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-900">
                    <span className="truncate text-xs text-slate-600 dark:text-slate-300">
                      {tcResumeFileName || 'Choose resume PDF or document...'}
                    </span>
                    <FileUp className="w-4 h-4 text-slate-500 shrink-0" />
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.txt,application/pdf,text/plain"
                      onChange={handleResumeFile}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Admin must inspect your resume and issue a Teacher Access Password before login.</span>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors shrink-0"
                >
                  {submitting ? 'Submitting Resume...' : 'Submit Teacher Application'}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* TAB 4: ADMIN CLAIM OR SIGN IN */}
        {mode === 'admin' && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 max-w-xl mx-auto space-y-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                <UserCheck className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-50">
                  {adminNeedsClaim ? 'First-Run Administrator Setup' : 'Administrator Sign In'}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {adminNeedsClaim
                    ? 'Claim the Administrator account by choosing your password to review teacher resumes and issue teacher access codes.'
                    : hasEnvAdminPasscode
                      ? 'Verify with the configured server ADMIN_PASSCODE.'
                      : 'Sign in with your claimed Administrator password to review pending teachers.'}
                </p>
              </div>
            </div>

            <form onSubmit={handleAdminSubmit} className="space-y-4">
              {adminNeedsClaim && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">Administrator Name</label>
                    <input
                      type="text"
                      required
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Admin Email</label>
                    <input
                      type="email"
                      required
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                </div>
              )}

              {!adminNeedsClaim && (
                <div>
                  <label className="block text-xs font-medium mb-1">Admin Email</label>
                  <input
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium mb-1">
                  {adminNeedsClaim ? 'Choose Admin Password (min 6 chars)' : 'Administrator Password'}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Enter administrator password"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              {adminNeedsClaim && (
                <div>
                  <label className="block text-xs font-medium mb-1">Confirm Admin Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={adminConfirmPassword}
                    onChange={(e) => setAdminConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {submitting
                  ? 'Verifying...'
                  : adminNeedsClaim
                    ? 'Claim Admin Account & Enter Portal'
                    : 'Sign In as Administrator'}
              </button>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
