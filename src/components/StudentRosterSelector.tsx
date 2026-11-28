import { useState } from 'react';
import { Award, Check, Coins, Palette, Plus, Sparkles, UserCheck } from 'lucide-react';
import { FRAME_STYLES, isDarkThemedFrame, resolveStudentAvatar3d } from '../data/shopCatalog';
import type { AddStudentResult, Avatar3DConfig, QuizResultRecord, StudentProfile } from '../types/quiz';
import { evaluateAchievements } from '../utils/achievements';
import { computeFairSubjectXpSummary, getLevelInfo } from '../utils/leveling';
import { sfx } from '../utils/sound';
import { RobloxAvatarSnapshot } from './RobloxAvatar3D';

interface StudentRosterSelectorProps {
  students: StudentProfile[];
  selectedStudent: StudentProfile | null;
  results: QuizResultRecord[];
  targetScore: number;
  onSelectStudent: (student: StudentProfile) => void;
  onAddStudent: (name: string, avatar3d?: Avatar3DConfig) => Promise<AddStudentResult>;
  onOpenShop: () => void;
}

export function StudentRosterSelector({
  students,
  selectedStudent,
  results,
  targetScore,
  onSelectStudent,
  onAddStudent,
  onOpenShop,
}: StudentRosterSelectorProps) {
  const [showAddForm, setShowAddForm] = useState(!selectedStudent || students.length === 0);
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newName.trim();
    if (cleaned.length < 2) {
      setErrorMsg('Ketik minimal 2 huruf nama panggilan anak.');
      return;
    }
    setAdding(true);
    setErrorMsg(null);
    const res = await onAddStudent(cleaned);
    setAdding(false);
    if (res.student) {
      sfx.playTap();
      setNewName('');
      setShowAddForm(false);
    } else {
      setErrorMsg(res.error || 'Gagal menyimpan nama anak. Coba lagi.');
    }
  };

  const activeFrame = selectedStudent
    ? FRAME_STYLES[selectedStudent.equippedFrame] || FRAME_STYLES.frame_default
    : FRAME_STYLES.frame_default;

  const studentResults = selectedStudent
    ? results.filter(
        (r) => r.studentName.trim().toLowerCase() === selectedStudent.name.trim().toLowerCase(),
      )
    : [];
  const fairTotalXp = selectedStudent
    ? studentResults.length > 0
      ? computeFairSubjectXpSummary(studentResults).totalFairXp
      : selectedStudent.totalXp
    : 0;
  const studentLevelInfo = getLevelInfo(fairTotalXp);
  const earnedBadgeCount = selectedStudent
    ? evaluateAchievements(studentResults, targetScore, selectedStudent).filter((b) => b.earned).length
    : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="block text-sm font-bold text-slate-900">
            Pilih Nama Kamu dari Daftar
          </span>
          <span className="text-xs text-slate-600">
            Supaya koin, level, dan lencana setiap anak tersimpan terpisah dan rapi.
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            sfx.playTap();
            setShowAddForm((v) => !v);
          }}
          className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{showAddForm ? 'Tutup Form' : 'Tambah Nama Anak'}</span>
        </button>
      </div>

      {/* Name Roster Buttons (No Avatar Picker Required) */}
      {students.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {students.map((stu) => {
            const isActive = selectedStudent?.id === stu.id;
            return (
              <button
                key={stu.id}
                type="button"
                onClick={() => {
                  sfx.playTap();
                  onSelectStudent(stu);
                }}
                className={`min-h-[46px] rounded-xl border-2 px-4 py-2 font-display text-sm font-bold inline-flex items-center gap-2 transition ${
                  isActive
                    ? 'border-sky-600 bg-sky-50 text-sky-950 ring-2 ring-sky-500/25'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                {isActive ? (
                  <Check className="h-4 w-4 text-sky-600 shrink-0" />
                ) : (
                  <UserCheck className="h-4 w-4 text-slate-400 shrink-0" />
                )}
                <span>{stu.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Inline Add Name Form */}
      {(showAddForm || students.length === 0) && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2.5"
        >
          <label htmlFor="add-student-roster" className="block text-xs font-bold text-slate-700">
            Daftarkan Nama Anak Baru (cukup sekali saja)
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="add-student-roster"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Contoh: Bima atau Sinta..."
              className="flex-1 min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={adding}
              className="min-h-[46px] rounded-xl bg-sky-600 px-4 py-2 font-display text-sm font-bold text-white hover:bg-sky-700 disabled:opacity-50 whitespace-nowrap"
            >
              {adding ? 'Menyimpan...' : 'Simpan Nama'}
            </button>
          </div>
          {errorMsg && <p className="text-xs font-semibold text-rose-600">{errorMsg}</p>}
        </form>
      )}

      {/* Selected Player Profile Card (with 3D Avatar, Coins, XP, Badges & Avatar Shop button) */}
      {selectedStudent && (() => {
        const isDarkFrame = isDarkThemedFrame(selectedStudent.equippedFrame);
        return (
          <div
            className={`rounded-2xl border-2 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${activeFrame.borderClass} ${activeFrame.bgClass}`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <RobloxAvatarSnapshot
                config={resolveStudentAvatar3d(selectedStudent)}
                frame={selectedStudent.equippedFrame}
                size="md"
                level={studentLevelInfo.level}
                alt={`Avatar 3D ${selectedStudent.name}`}
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`font-display text-lg font-bold truncate ${
                      isDarkFrame ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    {selectedStudent.name}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-md px-1.5 py-0.5 font-mono text-[11px] font-extrabold ${
                      isDarkFrame
                        ? 'bg-cyan-950/60 text-cyan-200 border border-cyan-300/40'
                        : 'bg-sky-50 text-sky-800 border border-sky-200'
                    }`}
                  >
                    Lv.{studentLevelInfo.level} · {studentLevelInfo.title}
                  </span>
                  {selectedStudent.equippedFrame !== 'frame_default' && (
                    <span className={`text-xs font-bold ${activeFrame.accentText}`}>
                      · {activeFrame.label}
                    </span>
                  )}
                </div>
                <div
                  className={`mt-1 flex flex-wrap items-center gap-3 text-xs font-semibold ${
                    isDarkFrame ? 'text-slate-200' : 'text-slate-700'
                  }`}
                >
                  <span
                    className={`inline-flex items-center gap-1 font-mono font-bold tabular-nums ${
                      isDarkFrame ? 'text-amber-300' : 'text-amber-800'
                    }`}
                  >
                    <Coins className="h-3.5 w-3.5 text-amber-500" />
                    {selectedStudent.coins} Koin
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`inline-flex items-center gap-1 font-mono tabular-nums ${
                      isDarkFrame ? 'text-cyan-200' : 'text-sky-800'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-sky-500" />
                    {fairTotalXp} XP
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`inline-flex items-center gap-1 font-mono tabular-nums ${
                      isDarkFrame ? 'text-emerald-300' : 'text-emerald-800'
                    }`}
                  >
                    <Award className="h-3.5 w-3.5 text-emerald-500" />
                    {earnedBadgeCount} Lencana
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                onOpenShop();
              }}
              className="min-h-[46px] rounded-xl bg-amber-500 border-b-4 border-amber-700 px-4 py-2 font-display text-sm font-bold text-white hover:bg-amber-400 active:translate-y-0.5 transition inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap"
            >
              <Palette className="h-4 w-4" />
              <span>Desain Avatar & Toko ({selectedStudent.coins})</span>
            </button>
          </div>
        );
      })()}
    </div>
  );
}
