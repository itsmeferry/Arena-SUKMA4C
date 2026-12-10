import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Check,
  Copy,
  Download,
  Eye,
  FileCheck2,
  FolderTree,
  HelpCircle,
  KeyRound,
  Layers,
  Link2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { getSubjectsForGrade } from '../../data/subjects';
import { ACADEMIC_GRADES } from '../../data/worldConfig';
import type {
  AcademicClassRecord,
  AiGeneratedQuestionDraft,
  CmsContentStatus,
  CmsCustomChapter,
  CmsCustomQuestion,
  CmsExamScheduleItem,
  CmsQuestionDifficulty,
  CmsQuestionType,
  CmsStore,
  ExamMode,
  PortalAccountPublic,
  PortalAuditLogEntry,
  PortalImportPreviewResponse,
  PortalRole,
  WorldZoneId,
} from '../../types/platform';
import type { StudentProfile } from '../../types/quiz';
import { portalApiFetch, triggerTextDownload } from '../../utils/portalAuth';

interface AdminContentStudioViewProps {
  portalToken: string;
  onCmsUpdated?: (publishedCms: CmsStore) => void;
}

type StudioSection =
  | 'structure'
  | 'materials'
  | 'questions'
  | 'packages'
  | 'import_export'
  | 'rbac';

const QUESTION_TYPE_LABELS: Record<CmsQuestionType, string> = {
  pilihan_ganda: 'Pilihan Ganda',
  pilihan_ganda_kompleks: 'PG Kompleks (Multi-Pilih)',
  benar_salah: 'Benar / Salah',
  menjodohkan: 'Menjodohkan Pasangan',
  isian: 'Isian Singkat',
  uraian_panduan: 'Uraian Panduan (Rubrik)',
};

const STATUS_BADGE: Record<CmsContentStatus, { label: string; cls: string }> = {
  published: { label: 'Terbit', cls: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  draft: { label: 'Draft', cls: 'text-amber-700 bg-amber-50 border-amber-200' },
  archived: { label: 'Arsip', cls: 'text-slate-600 bg-slate-100 border-slate-200' },
};

export function AdminContentStudioView({
  portalToken,
  onCmsUpdated,
}: AdminContentStudioViewProps) {
  const [section, setSection] = useState<StudioSection>('materials');
  const [cms, setCms] = useState<CmsStore | null>(null);
  const [classes, setClasses] = useState<AcademicClassRecord[]>([]);
  const [accounts, setAccounts] = useState<PortalAccountPublic[]>([]);
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<PortalAuditLogEntry[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Studio Materi form state
  const [statusFilter, setStatusFilter] = useState<'all' | CmsContentStatus>('all');
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [chapGradeId, setChapGradeId] = useState('sd-4');
  const [chapSubjectId, setChapSubjectId] = useState('matematika');
  const [chapSemester, setChapSemester] = useState<1 | 2>(1);
  const [chapOrder, setChapOrder] = useState(1);
  const [chapTitle, setChapTitle] = useState('');
  const [chapSubTitle, setChapSubTitle] = useState('');
  const [chapTopicTitle, setChapTopicTitle] = useState('');
  const [chapSummary, setChapSummary] = useState('');
  const [chapPoints, setChapPoints] = useState('');
  const [chapMediaUrl, setChapMediaUrl] = useState('');
  const [chapMediaCaption, setChapMediaCaption] = useState('');
  const [chapExQuestion, setChapExQuestion] = useState('');
  const [chapExSteps, setChapExSteps] = useState('');
  const [chapExAnswer, setChapExAnswer] = useState('');
  const [chapStatus, setChapStatus] = useState<CmsContentStatus>('draft');
  const [previewChapter, setPreviewChapter] = useState<CmsCustomChapter | null>(null);

  // Question Bank form state (6 types)
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [qGradeId, setQGradeId] = useState('sd-4');
  const [qSubjectId, setQSubjectId] = useState('matematika');
  const [qTopic, setQTopic] = useState('');
  const [qDifficulty, setQDifficulty] = useState<CmsQuestionDifficulty>('sedang');
  const [qType, setQType] = useState<CmsQuestionType>('pilihan_ganda');
  const [qPrompt, setQPrompt] = useState('');
  const [qImageUrl, setQImageUrl] = useState('');
  const [qOptA, setQOptA] = useState('');
  const [qOptB, setQOptB] = useState('');
  const [qOptC, setQOptC] = useState('');
  const [qOptD, setQOptD] = useState('');
  const [qCorrectOpt, setQCorrectOpt] = useState('A');
  const [qCorrectOptsMulti, setQCorrectOptsMulti] = useState<string[]>(['A', 'B']);
  const [qCorrectBool, setQCorrectBool] = useState(true);
  const [qPairsText, setQPairsText] = useState('1/2 = 0,5\n1/4 = 0,25');
  const [qAcceptedText, setQAcceptedText] = useState('');
  const [qRubricText, setQRubricText] = useState('');
  const [qModelAnswer, setQModelAnswer] = useState('');
  const [qHint, setQHint] = useState('');
  const [qExplanation, setQExplanation] = useState('');
  const [qStatus, setQStatus] = useState<CmsContentStatus>('draft');
  const [qFilterType, setQFilterType] = useState<'all' | CmsQuestionType>('all');
  const [previewQuestion, setPreviewQuestion] = useState<CmsCustomQuestion | null>(null);

  // Gemini AI Question Generator state
  const [aiQTopic, setAiQTopic] = useState('');
  const [aiQCount, setAiQCount] = useState(3);
  const [aiQLoading, setAiQLoading] = useState(false);
  const [aiQError, setAiQError] = useState<string | null>(null);
  const [aiQDrafts, setAiQDrafts] = useState<AiGeneratedQuestionDraft[]>([]);

  // Packages & Schedules state
  const [pkgTitle, setPkgTitle] = useState('');
  const [pkgGradeId, setPkgGradeId] = useState('sd-4');
  const [pkgSubjectId, setPkgSubjectId] = useState('matematika');
  const [pkgMode, setPkgMode] = useState<ExamMode>('exam');
  const [pkgDate, setPkgDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [pkgStartsAt, setPkgStartsAt] = useState('');
  const [pkgEndsAt, setPkgEndsAt] = useState('');
  const [pkgDuration, setPkgDuration] = useState(30);
  const [pkgQuestionCount, setPkgQuestionCount] = useState(20);
  const [pkgMaxAttempts, setPkgMaxAttempts] = useState(3);
  const [pkgShowExpl, setPkgShowExpl] = useState(true);
  const [pkgSelectedQIds, setPkgSelectedQIds] = useState<string[]>([]);
  const [pkgTargetClassIds, setPkgTargetClassIds] = useState<string[]>([]);
  const [pkgStatus, setPkgStatus] = useState<CmsContentStatus>('draft');

  // Academic structure local adds
  const [newLevelCode, setNewLevelCode] = useState('');
  const [newLevelName, setNewLevelName] = useState('');
  const [newYearLabel, setNewYearLabel] = useState('');
  const [newCurrCode, setNewCurrCode] = useState('');
  const [newCurrName, setNewCurrName] = useState('');
  const [newSubjTitle, setNewSubjTitle] = useState('');
  const [newSubjGrade, setNewSubjGrade] = useState('sd-4');
  const [newSubjZone, setNewSubjZone] = useState<WorldZoneId>('math-kingdom');
  const [newClassName, setNewClassName] = useState('');
  const [newClassGrade, setNewClassGrade] = useState('sd-4');

  // Import/Export state
  const [impFormat, setImpFormat] = useState<'csv' | 'json'>('csv');
  const [impText, setImpText] = useState('');
  const [impPreview, setImpPreview] = useState<PortalImportPreviewResponse | null>(null);
  const [impConfirmOverwrite, setImpConfirmOverwrite] = useState(false);
  const [impBusy, setImpBusy] = useState(false);

  // RBAC account creation/editing
  const [accRole, setAccRole] = useState<PortalRole>('parent');
  const [accUsername, setAccUsername] = useState('');
  const [accDisplayName, setAccDisplayName] = useState('');
  const [accEmail, setAccEmail] = useState('');
  const [accPasscode, setAccPasscode] = useState('');
  const [accLinkedStudents, setAccLinkedStudents] = useState<string[]>([]);
  const [accAssignedClasses, setAccAssignedClasses] = useState<string[]>([]);
  const [editingAccount, setEditingAccount] = useState<PortalAccountPublic | null>(null);
  const [studentPinSearch, setStudentPinSearch] = useState('');
  const [studentPinDrafts, setStudentPinDrafts] = useState<Record<string, string>>({});
  const [studentRecoveryLinks, setStudentRecoveryLinks] = useState<Record<string, string>>({});
  const [studentPinBusyId, setStudentPinBusyId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cmsRes, rbacRes] = await Promise.all([
        portalApiFetch('/api/portal/admin/cms', portalToken),
        portalApiFetch('/api/portal/admin/rbac', portalToken),
      ]);
      const cmsJson = await cmsRes.json().catch(() => ({}));
      const rbacJson = await rbacRes.json().catch(() => ({}));

      if (!cmsRes.ok || !cmsJson.cms) {
        setError(cmsJson.error || 'Gagal memuat Studio Konten Admin.');
        return;
      }
      setCms(cmsJson.cms as CmsStore);
      if (rbacRes.ok && rbacJson.ok) {
        setClasses(Array.isArray(rbacJson.classes) ? rbacJson.classes : []);
        setAccounts(Array.isArray(rbacJson.accounts) ? rbacJson.accounts : []);
        setStudents(Array.isArray(rbacJson.students) ? rbacJson.students : []);
        setAuditLogs(Array.isArray(rbacJson.auditLogs) ? rbacJson.auditLogs : []);
      }
    } catch {
      setError('Koneksi gagal saat memuat Studio Konten.');
    } finally {
      setLoading(false);
    }
  }, [portalToken]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const persistCms = async (nextCms: CmsStore, successMessage: string) => {
    setSaving(true);
    setToast(null);
    setError(null);
    try {
      const res = await portalApiFetch('/api/portal/admin/cms', portalToken, {
        method: 'PUT',
        body: JSON.stringify(nextCms),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.cms) {
        setError(json.error || 'Gagal menyimpan perubahan CMS.');
        return false;
      }
      const saved = json.cms as CmsStore;
      setCms(saved);
      setToast(successMessage);
      // Push public view immediately so student routes reflect only published items
      const pubRes = await fetch('/api/cms/public').catch(() => null);
      const pubJson = pubRes && pubRes.ok ? await pubRes.json().catch(() => null) : null;
      if (pubJson?.cms) {
        onCmsUpdated?.(pubJson.cms as CmsStore);
      }
      return true;
    } catch {
      setError('Koneksi gagal saat menyimpan CMS.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const chapterSubjects = useMemo(() => getSubjectsForGrade(chapGradeId), [chapGradeId]);
  const questionSubjects = useMemo(() => getSubjectsForGrade(qGradeId), [qGradeId]);
  const packageSubjects = useMemo(() => getSubjectsForGrade(pkgGradeId), [pkgGradeId]);

  useEffect(() => {
    if (chapterSubjects.length > 0 && !chapterSubjects.some((s) => s.id === chapSubjectId)) {
      setChapSubjectId(chapterSubjects[0].id);
    }
  }, [chapterSubjects, chapSubjectId]);

  useEffect(() => {
    if (questionSubjects.length > 0 && !questionSubjects.some((s) => s.id === qSubjectId)) {
      setQSubjectId(questionSubjects[0].id);
    }
  }, [questionSubjects, qSubjectId]);

  useEffect(() => {
    if (packageSubjects.length > 0 && !packageSubjects.some((s) => s.id === pkgSubjectId)) {
      setPkgSubjectId(packageSubjects[0].id);
    }
  }, [packageSubjects, pkgSubjectId]);

  const resetChapterForm = () => {
    setEditingChapterId(null);
    setChapTitle('');
    setChapSubTitle('');
    setChapTopicTitle('');
    setChapSummary('');
    setChapPoints('');
    setChapMediaUrl('');
    setChapMediaCaption('');
    setChapExQuestion('');
    setChapExSteps('');
    setChapExAnswer('');
    setChapStatus('draft');
  };

  const handleSaveChapter = async (e: FormEvent) => {
    e.preventDefault();
    if (!cms) return;
    const entry: CmsCustomChapter = {
      id: editingChapterId || `chap-${Date.now()}`,
      gradeId: chapGradeId,
      subjectId: chapSubjectId,
      semester: chapSemester,
      order: chapOrder,
      title: chapTitle.trim(),
      subChapterTitle: chapSubTitle.trim() || undefined,
      topicTitle: chapTopicTitle.trim() || undefined,
      summary: chapSummary.trim(),
      keyPoints: chapPoints.split('\n').map((s) => s.trim()).filter(Boolean),
      exampleQuestion: chapExQuestion.trim(),
      exampleSteps: chapExSteps.split('\n').map((s) => s.trim()).filter(Boolean),
      exampleAnswer: chapExAnswer.trim(),
      mediaUrl: chapMediaUrl.trim() || undefined,
      mediaCaption: chapMediaCaption.trim() || undefined,
      status: chapStatus,
    };

    const nextChapters = editingChapterId
      ? cms.chapters.map((c) => (c.id === editingChapterId ? entry : c))
      : [...cms.chapters, entry];

    const ok = await persistCms(
      { ...cms, chapters: nextChapters },
      editingChapterId ? 'Materi diperbarui.' : 'Materi baru disimpan ke Studio.',
    );
    if (ok) resetChapterForm();
  };

  const resetQuestionForm = () => {
    setEditingQuestionId(null);
    setQTopic('');
    setQPrompt('');
    setQImageUrl('');
    setQOptA('');
    setQOptB('');
    setQOptC('');
    setQOptD('');
    setQCorrectOpt('A');
    setQCorrectOptsMulti(['A', 'B']);
    setQAcceptedText('');
    setQRubricText('');
    setQModelAnswer('');
    setQHint('');
    setQExplanation('');
    setQStatus('draft');
  };

  const handleGenerateAdminAiQuestions = async () => {
    setAiQLoading(true);
    setAiQError(null);
    try {
      const res = await portalApiFetch('/api/portal/ai/generate-questions', portalToken, {
        method: 'POST',
        body: JSON.stringify({
          gradeId: qGradeId,
          subjectId: qSubjectId,
          topic: aiQTopic.trim() || qTopic.trim() || 'Konsep Inti',
          difficulty: qDifficulty,
          count: aiQCount,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok || !Array.isArray(json.drafts)) {
        setAiQError(json.error || 'Gagal menghasilkan draf soal AI.');
        return;
      }
      setAiQDrafts(json.drafts as AiGeneratedQuestionDraft[]);
    } catch {
      setAiQError('Koneksi gagal saat menghubungi Generator Soal AI.');
    } finally {
      setAiQLoading(false);
    }
  };

  const handleSaveAiDraftsToCms = async () => {
    if (!cms || aiQDrafts.length === 0) return;
    const baseTs = Date.now();
    const entries: CmsCustomQuestion[] = aiQDrafts.map((d, idx) => ({
      id: `cms-ai-${baseTs}-${idx}`,
      gradeId: qGradeId,
      subjectId: qSubjectId,
      topic: d.topic || aiQTopic.trim() || 'Materi Tambahan AI',
      difficulty: d.difficulty || qDifficulty,
      type: 'pilihan_ganda',
      prompt: d.prompt,
      options: d.options,
      correctOptionId: d.correctOptionId || 'A',
      hint: d.hint || 'Baca setiap informasi pada soal dengan saksama.',
      explanation: d.explanation || '',
      status: 'draft',
    }));
    const ok = await persistCms(
      { ...cms, questions: [...cms.questions, ...entries] },
      `${entries.length} draf soal AI ditambahkan ke Bank Soal (Draft).`,
    );
    if (ok) {
      setAiQDrafts([]);
    }
  };

  const handleSaveQuestion = async (e: FormEvent) => {
    e.preventDefault();
    if (!cms) return;

    const options =
      qType === 'pilihan_ganda' || qType === 'pilihan_ganda_kompleks'
        ? [
            { id: 'A', text: qOptA.trim() },
            { id: 'B', text: qOptB.trim() },
            { id: 'C', text: qOptC.trim() },
            { id: 'D', text: qOptD.trim() },
          ].filter((o) => o.text.length > 0)
        : undefined;

    const matchingPairs =
      qType === 'menjodohkan'
        ? qPairsText
            .split('\n')
            .map((line, idx) => {
              const parts = line.split('=');
              if (parts.length < 2) return null;
              return {
                id: `pair-${idx + 1}`,
                left: parts[0].trim(),
                right: parts.slice(1).join('=').trim(),
              };
            })
            .filter((p): p is { id: string; left: string; right: string } =>
              Boolean(p && p.left && p.right),
            )
        : undefined;

    const qEntry: CmsCustomQuestion = {
      id: editingQuestionId || `cms-q-${Date.now()}`,
      gradeId: qGradeId,
      subjectId: qSubjectId,
      topic: qTopic.trim() || 'Topik Umum',
      difficulty: qDifficulty,
      type: qType,
      prompt: qPrompt.trim(),
      imageUrl: qImageUrl.trim() || undefined,
      options,
      correctOptionId: qType === 'pilihan_ganda' ? qCorrectOpt : undefined,
      correctOptionIds: qType === 'pilihan_ganda_kompleks' ? qCorrectOptsMulti : undefined,
      correctBoolean: qType === 'benar_salah' ? qCorrectBool : undefined,
      matchingPairs,
      acceptedAnswers:
        qType === 'isian'
          ? qAcceptedText.split(',').map((s) => s.trim()).filter(Boolean)
          : undefined,
      rubricKeywords:
        qType === 'uraian_panduan'
          ? qRubricText.split(',').map((s) => s.trim()).filter(Boolean)
          : undefined,
      modelAnswer: qType === 'uraian_panduan' ? qModelAnswer.trim() || undefined : undefined,
      hint: qHint.trim() || 'Baca soal dengan cermat.',
      explanation: qExplanation.trim() || 'Sesuai konsep pada materi.',
      status: qStatus,
    };

    const nextQuestions = editingQuestionId
      ? cms.questions.map((q) => (q.id === editingQuestionId ? qEntry : q))
      : [...cms.questions, qEntry];

    const ok = await persistCms(
      { ...cms, questions: nextQuestions },
      editingQuestionId ? 'Soal diperbarui.' : 'Soal baru ditambahkan ke Bank Soal.',
    );
    if (ok) resetQuestionForm();
  };

  const handleCreatePackage = async (e: FormEvent) => {
    e.preventDefault();
    if (!cms || !pkgTitle.trim()) return;
    const item: CmsExamScheduleItem = {
      id: `pkg-${Date.now()}`,
      title: pkgTitle.trim(),
      gradeId: pkgGradeId,
      subjectId: pkgSubjectId,
      mode: pkgMode,
      examDate: pkgDate,
      startsAtWib: pkgStartsAt.trim() || undefined,
      endsAtWib: pkgEndsAt.trim() || undefined,
      durationMinutes: pkgDuration,
      questionCount: pkgQuestionCount,
      questionIds: pkgSelectedQIds.length > 0 ? pkgSelectedQIds : undefined,
      maxAttempts: pkgMaxAttempts,
      showExplanationAfter: pkgShowExpl,
      targetClassIds: pkgTargetClassIds.length > 0 ? pkgTargetClassIds : undefined,
      createdByRole: 'admin',
      status: pkgStatus,
    };
    const ok = await persistCms(
      { ...cms, examSchedules: [...cms.examSchedules, item] },
      'Paket latihan / jadwal ujian disimpan.',
    );
    if (ok) {
      setPkgTitle('');
      setPkgSelectedQIds([]);
    }
  };

  const handleSaveClasses = async (nextClasses: AcademicClassRecord[], msg: string) => {
    setSaving(true);
    setError(null);
    try {
      const res = await portalApiFetch('/api/portal/admin/classes', portalToken, {
        method: 'PUT',
        body: JSON.stringify({ classes: nextClasses }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.classes) {
        setError(json.error || 'Gagal menyimpan struktur kelas.');
        return;
      }
      setClasses(json.classes);
      setToast(msg);
    } catch {
      setError('Koneksi gagal saat menyimpan kelas.');
    } finally {
      setSaving(false);
    }
  };

  const handleImportFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.name.toLowerCase().endsWith('.csv')) setImpFormat('csv');
    else setImpFormat('json');
    const reader = new FileReader();
    reader.onload = () => {
      setImpText(String(reader.result || ''));
      setImpPreview(null);
      setImpConfirmOverwrite(false);
    };
    reader.readAsText(file);
  };

  const handleDryRunPreview = async () => {
    setImpBusy(true);
    setError(null);
    setImpPreview(null);
    try {
      const res = await portalApiFetch('/api/portal/admin/import/preview', portalToken, {
        method: 'POST',
        body: JSON.stringify({ format: impFormat, contentText: impText }),
      });
      const json = (await res.json().catch(() => null)) as PortalImportPreviewResponse | null;
      if (!json) {
        setError('Gagal menjalankan validasi dry-run.');
        return;
      }
      setImpPreview(json);
    } catch {
      setError('Koneksi gagal saat pratinjau impor.');
    } finally {
      setImpBusy(false);
    }
  };

  const handleApplyImport = async () => {
    setImpBusy(true);
    setError(null);
    try {
      const res = await portalApiFetch('/api/portal/admin/import/apply', portalToken, {
        method: 'POST',
        body: JSON.stringify({
          format: impFormat,
          contentText: impText,
          confirmOverwrite: impConfirmOverwrite,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || 'Gagal menerapkan impor data.');
        return;
      }
      setToast('Impor data berhasil diterapkan dan disinkronkan.');
      setImpPreview(null);
      setImpText('');
      setImpConfirmOverwrite(false);
      await loadAll();
    } catch {
      setError('Koneksi gagal saat menerapkan impor.');
    } finally {
      setImpBusy(false);
    }
  };

  const handleAdminExport = async (scope: 'all' | 'cms', format: 'json' | 'csv') => {
    setError(null);
    try {
      const res = await portalApiFetch(
        `/api/portal/admin/export?scope=${scope}&format=${format}`,
        portalToken,
      );
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setError(json.error || 'Gagal mengekspor data Admin.');
        return;
      }
      const text = await res.text();
      const dateStr = new Date().toISOString().slice(0, 10);
      triggerTextDownload(
        format === 'csv'
          ? `ekspor-admin-pintarverse-${dateStr}.csv`
          : `ekspor-${scope}-pintarverse-${dateStr}.json`,
        text,
        format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8',
      );
    } catch {
      setError('Koneksi gagal saat mengekspor data.');
    }
  };

  const handleSaveAccount = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editingAccount) {
        const res = await portalApiFetch(
          `/api/portal/admin/accounts/${encodeURIComponent(editingAccount.id)}`,
          portalToken,
          {
            method: 'PATCH',
            body: JSON.stringify({
              displayName: accDisplayName.trim(),
              email: accEmail.trim(),
              ...(accPasscode.length > 0 ? { passcode: accPasscode } : {}),
              linkedStudentIds: accRole === 'parent' ? accLinkedStudents : [],
              assignedClassIds: accRole === 'teacher' ? accAssignedClasses : [],
            }),
          },
        );
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(json.error || 'Gagal memperbarui akun.');
          return;
        }
        setAccounts(json.accounts || []);
        setToast(`Akun "${editingAccount.username}" diperbarui.`);
      } else {
        const res = await portalApiFetch('/api/portal/admin/accounts', portalToken, {
          method: 'POST',
          body: JSON.stringify({
            role: accRole,
            username: accUsername.trim(),
            displayName: accDisplayName.trim(),
            email: accEmail.trim() || undefined,
            passcode: accPasscode,
            linkedStudentIds: accRole === 'parent' ? accLinkedStudents : [],
            assignedClassIds: accRole === 'teacher' ? accAssignedClasses : [],
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(json.error || 'Gagal membuat akun baru.');
          return;
        }
        setAccounts(json.accounts || []);
        setToast(`Akun ${accRole} "${accUsername}" berhasil dibuat.`);
      }
      setEditingAccount(null);
      setAccUsername('');
      setAccDisplayName('');
      setAccEmail('');
      setAccPasscode('');
      setAccLinkedStudents([]);
      setAccAssignedClasses([]);
    } catch {
      setError('Koneksi gagal saat menyimpan akun.');
    } finally {
      setSaving(false);
    }
  };

  const handleAdminResetStudentPin = async (
    student: StudentProfile,
    mode: 'set' | 'clear',
  ) => {
    const rawPin = (studentPinDrafts[student.id] || '').trim();
    if (mode === 'set' && !/^\d{4,6}$/.test(rawPin)) {
      setError('PIN baru harus terdiri dari 4–6 digit angka.');
      return;
    }
    setStudentPinBusyId(student.id);
    setError(null);
    setToast(null);
    try {
      const res = await portalApiFetch(
        `/api/portal/students/${encodeURIComponent(student.id)}/reset-pin`,
        portalToken,
        {
          method: 'POST',
          body: JSON.stringify({
            mode,
            pin: mode === 'set' ? rawPin : '',
          }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.student) {
        setError(json.error || `Gagal mereset PIN untuk ${student.name}.`);
        return;
      }
      setStudents((prev) =>
        prev.map((s) => (s.id === student.id ? (json.student as StudentProfile) : s)),
      );
      setStudentPinDrafts((prev) => ({ ...prev, [student.id]: '' }));
      if (typeof json.recoveryPath === 'string' && typeof window !== 'undefined') {
        const fullUrl = `${window.location.origin}${json.recoveryPath}`;
        setStudentRecoveryLinks((prev) => ({ ...prev, [student.id]: fullUrl }));
      }
      setToast(
        mode === 'clear'
          ? `PIN ${student.name} direset. Tautan masuk juga dibuat agar siswa bisa masuk & buat PIN baru.`
          : `PIN baru untuk ${student.name} berhasil disimpan!`,
      );
    } catch {
      setError('Koneksi gagal saat mereset PIN siswa.');
    } finally {
      setStudentPinBusyId(null);
    }
  };

  const handleAdminCopyRecoveryLink = async (student: StudentProfile) => {
    setStudentPinBusyId(student.id);
    setError(null);
    setToast(null);
    try {
      const res = await portalApiFetch(
        `/api/portal/students/${encodeURIComponent(student.id)}/recovery-link`,
        portalToken,
        {
          method: 'POST',
          body: JSON.stringify({ rotateToken: false }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.recoveryPath) {
        setError(json.error || `Gagal membuat tautan masuk untuk ${student.name}.`);
        return;
      }
      const fullUrl =
        typeof window !== 'undefined'
          ? `${window.location.origin}${json.recoveryPath}`
          : String(json.recoveryPath);
      setStudentRecoveryLinks((prev) => ({ ...prev, [student.id]: fullUrl }));
      try {
        await navigator.clipboard?.writeText(fullUrl);
        setToast(`Tautan masuk untuk ${student.name} disalin ke clipboard!`);
      } catch {
        setToast(`Tautan masuk untuk ${student.name} siap disalin.`);
      }
    } catch {
      setError('Koneksi gagal saat membuat tautan pemulihan.');
    } finally {
      setStudentPinBusyId(null);
    }
  };

  if (loading || !cms) {
    return (
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">
        Memuat Admin Content Studio...
      </div>
    );
  }

  const visibleChapters = cms.chapters.filter(
    (c) => statusFilter === 'all' || c.status === statusFilter,
  );
  const visibleQuestions = cms.questions.filter(
    (q) =>
      (statusFilter === 'all' || q.status === statusFilter) &&
      (qFilterType === 'all' || q.type === qFilterType),
  );

  return (
    <div className="space-y-5">
      {/* Feedback Banners */}
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => setError(null)} className="text-rose-600">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {toast && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{toast}</span>
          </div>
          <button type="button" onClick={() => setToast(null)} className="text-emerald-700">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Section Navigation */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#E2E8F0] pb-2">
        {[
          { id: 'structure', label: 'Struktur Akademik & Kelas', icon: FolderTree },
          { id: 'materials', label: `Studio Materi (${cms.chapters.length})`, icon: BookOpen },
          { id: 'questions', label: `Bank Soal 6 Tipe (${cms.questions.length})`, icon: HelpCircle },
          { id: 'packages', label: `Paket & Jadwal (${cms.examSchedules.length})`, icon: Calendar },
          { id: 'import_export', label: 'Impor & Ekspor Data', icon: Layers },
          { id: 'rbac', label: `Akses Peran (${accounts.length})`, icon: Shield },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id as StudioSection)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'border-[#0F172A] bg-[#0F172A] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#334155] hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 1. STRUKTUR AKADEMIK */}
      {section === 'structure' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Education Levels */}
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
              <h3 className="text-sm font-bold text-[#0F172A]">Jenjang Pendidikan</h3>
              <ul className="divide-y divide-[#E2E8F0] text-xs">
                {(cms.educationLevels || []).map((lvl) => (
                  <li key={lvl.id} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-[#0F172A]">
                        {lvl.code} · {lvl.name}
                      </div>
                      <div className="text-[11px] text-[#64748B]">{lvl.description}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void persistCms(
                          {
                            ...cms,
                            educationLevels: (cms.educationLevels || []).map((x) =>
                              x.id === lvl.id
                                ? { ...x, status: x.status === 'published' ? 'draft' : 'published' }
                                : x,
                            ),
                          },
                          `Status jenjang ${lvl.code} diperbarui.`,
                        )
                      }
                      className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[lvl.status].cls}`}
                    >
                      {STATUS_BADGE[lvl.status].label}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="pt-2 border-t border-[#E2E8F0] flex gap-1.5">
                <input
                  type="text"
                  placeholder="Kode (MIS)"
                  value={newLevelCode}
                  onChange={(e) => setNewLevelCode(e.target.value)}
                  className="w-20 rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Nama jenjang"
                  value={newLevelName}
                  onChange={(e) => setNewLevelName(e.target.value)}
                  className="flex-1 rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newLevelCode.trim() || !newLevelName.trim()) return;
                    const next = [
                      ...(cms.educationLevels || []),
                      {
                        id: newLevelCode.trim().toLowerCase(),
                        code: newLevelCode.trim().toUpperCase(),
                        name: newLevelName.trim(),
                        description: 'Jenjang tambahan CMS',
                        order: (cms.educationLevels?.length || 0) + 1,
                        status: 'published' as CmsContentStatus,
                      },
                    ];
                    setNewLevelCode('');
                    setNewLevelName('');
                    void persistCms({ ...cms, educationLevels: next }, 'Jenjang baru ditambahkan.');
                  }}
                  className="rounded-lg bg-[#0F172A] px-2.5 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Academic Years & Curricula */}
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-4">
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-[#0F172A]">Tahun Ajaran</h3>
                <ul className="divide-y divide-[#E2E8F0] text-xs">
                  {(cms.academicYears || []).map((ay) => (
                    <li key={ay.id} className="py-1.5 flex items-center justify-between">
                      <span className="font-mono font-semibold">{ay.label}</span>
                      <span className="text-[11px] text-emerald-700 font-semibold">
                        {ay.isActive ? 'Aktif' : 'Arsip'}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="contoh: 2027/2028"
                    value={newYearLabel}
                    onChange={(e) => setNewYearLabel(e.target.value)}
                    className="flex-1 rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newYearLabel.trim()) return;
                      const next = [
                        ...(cms.academicYears || []),
                        { id: `ay-${Date.now()}`, label: newYearLabel.trim(), isActive: true },
                      ];
                      setNewYearLabel('');
                      void persistCms({ ...cms, academicYears: next }, 'Tahun ajaran ditambahkan.');
                    }}
                    className="rounded-lg bg-[#0F172A] px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    Tambah
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
                <h3 className="text-sm font-bold text-[#0F172A]">Kurikulum</h3>
                <ul className="divide-y divide-[#E2E8F0] text-xs">
                  {(cms.curricula || []).map((c) => (
                    <li key={c.id} className="py-1.5 flex items-center justify-between">
                      <span className="font-medium">{c.name}</span>
                      <span className="font-mono text-[11px] text-[#64748B]">{c.code}</span>
                    </li>
                  ))}
                </ul>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="Kode"
                    value={newCurrCode}
                    onChange={(e) => setNewCurrCode(e.target.value)}
                    className="w-20 rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Nama kurikulum"
                    value={newCurrName}
                    onChange={(e) => setNewCurrName(e.target.value)}
                    className="flex-1 rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newCurrCode.trim() || !newCurrName.trim()) return;
                      const next = [
                        ...(cms.curricula || []),
                        {
                          id: `cur-${Date.now()}`,
                          code: newCurrCode.trim().toUpperCase(),
                          name: newCurrName.trim(),
                          description: '',
                          status: 'published' as CmsContentStatus,
                        },
                      ];
                      setNewCurrCode('');
                      setNewCurrName('');
                      void persistCms({ ...cms, curricula: next }, 'Kurikulum ditambahkan.');
                    }}
                    className="rounded-lg bg-[#0F172A] px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Dynamic Subjects */}
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
              <h3 className="text-sm font-bold text-[#0F172A]">
                Mata Pelajaran Kustom CMS ({cms.subjects.length})
              </h3>
              <ul className="divide-y divide-[#E2E8F0] text-xs max-h-56 overflow-y-auto">
                {cms.subjects.length === 0 ? (
                  <li className="py-2 text-[#64748B]">
                    Memakai daftar mapel bawaan jenjang SD/SMP; tambahkan mapel kustom di bawah.
                  </li>
                ) : (
                  cms.subjects.map((s) => (
                    <li key={s.id} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[#0F172A]">{s.title}</div>
                        <div className="text-[11px] text-[#64748B]">
                          {s.gradeId} · Semester {s.semester}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void persistCms(
                            { ...cms, subjects: cms.subjects.filter((x) => x.id !== s.id) },
                            'Mapel kustom dihapus.',
                          )
                        }
                        className="text-rose-600 hover:text-rose-800"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))
                )}
              </ul>
              <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
                <input
                  type="text"
                  placeholder="Judul mapel baru (mis. Informatika)"
                  value={newSubjTitle}
                  onChange={(e) => setNewSubjTitle(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
                />
                <div className="flex gap-1.5">
                  <select
                    value={newSubjGrade}
                    onChange={(e) => setNewSubjGrade(e.target.value)}
                    className="flex-1 rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs bg-white"
                  >
                    {ACADEMIC_GRADES.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.shortLabel}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newSubjZone}
                    onChange={(e) => setNewSubjZone(e.target.value as WorldZoneId)}
                    className="flex-1 rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs bg-white"
                  >
                    <option value="math-kingdom">Zona Matematika</option>
                    <option value="literacy-forest">Zona Literasi</option>
                    <option value="science-galaxy">Zona Sains</option>
                    <option value="culture-kingdom">Zona Budaya</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (!newSubjTitle.trim()) return;
                      const slug = newSubjTitle
                        .trim()
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-');
                      const next = [
                        ...cms.subjects,
                        {
                          id: `cms-${slug}-${Date.now()}`,
                          gradeId: newSubjGrade,
                          title: newSubjTitle.trim(),
                          shortTitle: newSubjTitle.trim().slice(0, 18),
                          worldZoneId: newSubjZone,
                          semester: 1 as const,
                          description: 'Mata pelajaran kustom dari Studio Konten.',
                          accentHex: '#0284C7',
                          status: 'published' as CmsContentStatus,
                        },
                      ];
                      setNewSubjTitle('');
                      void persistCms({ ...cms, subjects: next }, 'Mata pelajaran ditambahkan.');
                    }}
                    className="rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Tambah
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Academic Classes & Student Membership */}
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F172A]">
                Daftar Kelas / Rombel ({classes.length})
              </h3>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Nama kelas baru"
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
                />
                <select
                  value={newClassGrade}
                  onChange={(e) => setNewClassGrade(e.target.value)}
                  className="rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs bg-white"
                >
                  {ACADEMIC_GRADES.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.shortLabel}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (!newClassName.trim()) return;
                    const nextClasses: AcademicClassRecord[] = [
                      ...classes,
                      {
                        id: `cls-${Date.now()}`,
                        name: newClassName.trim(),
                        gradeId: newClassGrade,
                        academicYear: cms.gameSettings.academicYear || '2026/2027',
                        curriculum: 'Kurikulum Merdeka',
                        studentIds: [],
                        teacherIds: [],
                        active: true,
                      },
                    ];
                    setNewClassName('');
                    void handleSaveClasses(nextClasses, 'Kelas baru ditambahkan.');
                  }}
                  className="rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Buat Kelas
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {classes.map((cls) => (
                <div key={cls.id} className="rounded-lg border border-[#E2E8F0] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-[#0F172A]">{cls.name}</div>
                      <div className="text-[11px] text-[#64748B]">
                        {cls.id} · {cls.gradeId.toUpperCase()} · {cls.studentIds.length} siswa
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto pt-1">
                    {students.map((stu) => {
                      const inClass = cls.studentIds.includes(stu.id);
                      return (
                        <button
                          key={stu.id}
                          type="button"
                          onClick={() => {
                            const nextStudents = inClass
                              ? cls.studentIds.filter((id) => id !== stu.id)
                              : [...cls.studentIds, stu.id];
                            const nextClasses = classes.map((c) =>
                              c.id === cls.id ? { ...c, studentIds: nextStudents } : c,
                            );
                            void handleSaveClasses(
                              nextClasses,
                              `Keanggotaan ${cls.name} diperbarui.`,
                            );
                          }}
                          className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                            inClass
                              ? 'border-[#0284C7] bg-sky-50 text-[#0284C7]'
                              : 'border-[#E2E8F0] bg-white text-[#64748B]'
                          }`}
                        >
                          {inClass ? '✓ ' : ''}
                          {stu.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. STUDIO MATERI */}
      {section === 'materials' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form
            onSubmit={handleSaveChapter}
            className="lg:col-span-5 rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F172A]">
                {editingChapterId ? 'Edit Materi Academy' : 'Tambah Materi Academy'}
              </h3>
              {editingChapterId && (
                <button
                  type="button"
                  onClick={resetChapterForm}
                  className="text-xs font-semibold text-[#0284C7]"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">Jenjang</label>
                <select
                  value={chapGradeId}
                  onChange={(e) => setChapGradeId(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white"
                >
                  {ACADEMIC_GRADES.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">Mapel</label>
                <select
                  value={chapSubjectId}
                  onChange={(e) => setChapSubjectId(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white"
                >
                  {chapterSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.shortTitle || s.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">Semester</label>
                <select
                  value={chapSemester}
                  onChange={(e) => setChapSemester(Number(e.target.value) === 2 ? 2 : 1)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs bg-white"
                >
                  <option value={1}>Semester 1</option>
                  <option value={2}>Semester 2</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">Urutan</label>
                <input
                  type="number"
                  min={1}
                  value={chapOrder}
                  onChange={(e) => setChapOrder(Number(e.target.value) || 1)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">Status</label>
                <select
                  value={chapStatus}
                  onChange={(e) => setChapStatus(e.target.value as CmsContentStatus)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs bg-white"
                >
                  <option value="draft">Draft (Tersembunyi)</option>
                  <option value="published">Terbit (Tampil)</option>
                  <option value="archived">Arsip</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                Judul Bab / Materi
              </label>
              <input
                type="text"
                required
                value={chapTitle}
                onChange={(e) => setChapTitle(e.target.value)}
                placeholder="contoh: Operasi Hitung Pecahan Campuran"
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={chapSubTitle}
                onChange={(e) => setChapSubTitle(e.target.value)}
                placeholder="Sub-bab (opsional)"
                className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={chapTopicTitle}
                onChange={(e) => setChapTopicTitle(e.target.value)}
                placeholder="Topik terkait (opsional)"
                className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                Ringkasan Materi
              </label>
              <textarea
                rows={2}
                required
                value={chapSummary}
                onChange={(e) => setChapSummary(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                Poin Inti (1 baris per poin)
              </label>
              <textarea
                rows={2}
                value={chapPoints}
                onChange={(e) => setChapPoints(e.target.value)}
                placeholder={'Samakan penyebut terlebih dahulu.\nSederhanakan hasil akhir.'}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={chapMediaUrl}
                onChange={(e) => setChapMediaUrl(e.target.value)}
                placeholder="URL Gambar Aman (https:// atau /assets/...)"
                className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={chapMediaCaption}
                onChange={(e) => setChapMediaCaption(e.target.value)}
                placeholder="Keterangan gambar"
                className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                Contoh Soal & Pembahasan
              </label>
              <input
                type="text"
                value={chapExQuestion}
                onChange={(e) => setChapExQuestion(e.target.value)}
                placeholder="Pertanyaan contoh"
                className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs mb-1.5"
              />
              <textarea
                rows={2}
                value={chapExSteps}
                onChange={(e) => setChapExSteps(e.target.value)}
                placeholder="Langkah penyelesaian (1 baris per langkah)"
                className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs mb-1.5"
              />
              <input
                type="text"
                value={chapExAnswer}
                onChange={(e) => setChapExAnswer(e.target.value)}
                placeholder="Jawaban akhir contoh"
                className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Menyimpan...' : editingChapterId ? 'Simpan Perubahan Materi' : 'Simpan Materi'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="border-b border-[#E2E8F0] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F172A]">Daftar Materi CMS</h3>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | CmsContentStatus)}
                className="rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-xs bg-white"
              >
                <option value="all">Semua Status</option>
                <option value="published">Terbit</option>
                <option value="draft">Draft</option>
                <option value="archived">Arsip</option>
              </select>
            </div>
            {visibleChapters.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B]">
                Belum ada materi kustom untuk filter ini.
              </div>
            ) : (
              <ul className="divide-y divide-[#E2E8F0] max-h-[600px] overflow-y-auto">
                {visibleChapters.map((chap) => (
                  <li key={chap.id} className="p-4 flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] text-[#64748B]">#{chap.order || 1}</span>
                        <span className="text-xs font-bold text-[#0F172A]">{chap.title}</span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[chap.status].cls}`}
                        >
                          {STATUS_BADGE[chap.status].label}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#64748B]">
                        {chap.gradeId.toUpperCase()} · {chap.subjectId} · Semester {chap.semester || 1}
                      </div>
                      <p className="text-xs text-[#334155] line-clamp-2">{chap.summary}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewChapter(chap)}
                        title="Pratinjau sebelum terbit"
                        className="rounded border border-[#CBD5E1] p-1.5 text-[#334155] hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingChapterId(chap.id);
                          setChapGradeId(chap.gradeId);
                          setChapSubjectId(chap.subjectId);
                          setChapSemester(chap.semester === 2 ? 2 : 1);
                          setChapOrder(chap.order || 1);
                          setChapTitle(chap.title);
                          setChapSubTitle(chap.subChapterTitle || '');
                          setChapTopicTitle(chap.topicTitle || '');
                          setChapSummary(chap.summary);
                          setChapPoints((chap.keyPoints || []).join('\n'));
                          setChapMediaUrl(chap.mediaUrl || '');
                          setChapMediaCaption(chap.mediaCaption || '');
                          setChapExQuestion(chap.exampleQuestion || '');
                          setChapExSteps((chap.exampleSteps || []).join('\n'));
                          setChapExAnswer(chap.exampleAnswer || '');
                          setChapStatus(chap.status);
                        }}
                        className="rounded border border-[#CBD5E1] px-2 py-1 text-[11px] font-semibold text-[#0F172A]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void persistCms(
                            { ...cms, chapters: cms.chapters.filter((x) => x.id !== chap.id) },
                            'Materi dihapus.',
                          )
                        }
                        className="rounded border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* 3. BANK SOAL (6 TIPE QUIZSESSION) */}
      {section === 'questions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form
            onSubmit={handleSaveQuestion}
            className="lg:col-span-5 rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3"
          >
            <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-950">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Generator Draft Soal AI (Gemini)</span>
                </div>
                <span className="text-[10px] font-semibold text-indigo-700">
                  Otomatis masuk status Draft
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                <input
                  type="text"
                  value={aiQTopic}
                  onChange={(e) => setAiQTopic(e.target.value)}
                  placeholder="Topik AI (mis. Gaya & Gerak)"
                  className="col-span-2 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={aiQCount}
                  onChange={(e) => setAiQCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))}
                  className="rounded-lg border border-indigo-200 bg-white px-2 py-1.5 text-xs font-mono"
                />
                <button
                  type="button"
                  disabled={aiQLoading}
                  onClick={() => void handleGenerateAdminAiQuestions()}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Sparkles className="h-3 w-3" />
                  {aiQLoading ? '...' : 'Buat'}
                </button>
              </div>
              {aiQError && (
                <p className="text-[11px] font-semibold text-rose-700">{aiQError}</p>
              )}
              {aiQDrafts.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="text-[11px] font-semibold text-indigo-900">
                    {aiQDrafts.length} Draf Siap Disimpan ({qGradeId.toUpperCase()} · {qSubjectId}):
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1.5">
                    {aiQDrafts.map((d, i) => (
                      <div key={i} className="rounded border border-indigo-200 bg-white p-2 text-[11px]">
                        <div className="font-semibold text-[#0F172A]">{i + 1}. {d.prompt}</div>
                        <div className="text-emerald-700 font-semibold mt-0.5">Kunci: {d.correctOptionId}</div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveAiDraftsToCms()}
                    className="w-full rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    Simpan Semua ke Bank Soal (Draft)
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3">
              <h3 className="text-sm font-bold text-[#0F172A]">
                {editingQuestionId ? 'Edit Soal Bank CMS' : 'Tambah Soal Baru (6 Tipe)'}
              </h3>
              {editingQuestionId && (
                <button
                  type="button"
                  onClick={resetQuestionForm}
                  className="text-xs font-semibold text-[#0284C7]"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">Jenjang</label>
                <select
                  value={qGradeId}
                  onChange={(e) => setQGradeId(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white"
                >
                  {ACADEMIC_GRADES.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">Mapel</label>
                <select
                  value={qSubjectId}
                  onChange={(e) => setQSubjectId(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white"
                >
                  {questionSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.shortTitle || s.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">Tipe Soal</label>
                <select
                  value={qType}
                  onChange={(e) => setQType(e.target.value as CmsQuestionType)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white"
                >
                  {Object.entries(QUESTION_TYPE_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">Kesulitan</label>
                <select
                  value={qDifficulty}
                  onChange={(e) => setQDifficulty(e.target.value as CmsQuestionDifficulty)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs bg-white"
                >
                  <option value="mudah">Mudah</option>
                  <option value="sedang">Sedang</option>
                  <option value="sulit">Sulit</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={qTopic}
                onChange={(e) => setQTopic(e.target.value)}
                placeholder="Topik soal"
                className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
              />
              <select
                value={qStatus}
                onChange={(e) => setQStatus(e.target.value as CmsContentStatus)}
                className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="draft">Draft</option>
                <option value="published">Terbit</option>
                <option value="archived">Arsip</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                Pertanyaan Soal
              </label>
              <textarea
                rows={3}
                required
                value={qPrompt}
                onChange={(e) => setQPrompt(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-xs"
              />
            </div>

            <input
              type="text"
              value={qImageUrl}
              onChange={(e) => setQImageUrl(e.target.value)}
              placeholder="URL gambar soal opsional (https:// atau /assets/...)"
              className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
            />

            {(qType === 'pilihan_ganda' || qType === 'pilihan_ganda_kompleks') && (
              <div className="space-y-1.5 rounded-lg border border-[#E2E8F0] p-2.5">
                <div className="text-[11px] font-semibold text-[#334155]">Opsi Jawaban (A–D)</div>
                {[
                  { id: 'A', val: qOptA, set: setQOptA },
                  { id: 'B', val: qOptB, set: setQOptB },
                  { id: 'C', val: qOptC, set: setQOptC },
                  { id: 'D', val: qOptD, set: setQOptD },
                ].map((opt) => (
                  <div key={opt.id} className="flex items-center gap-2">
                    {qType === 'pilihan_ganda' ? (
                      <input
                        type="radio"
                        name="correctOpt"
                        checked={qCorrectOpt === opt.id}
                        onChange={() => setQCorrectOpt(opt.id)}
                      />
                    ) : (
                      <input
                        type="checkbox"
                        checked={qCorrectOptsMulti.includes(opt.id)}
                        onChange={(e) =>
                          setQCorrectOptsMulti((prev) =>
                            e.target.checked
                              ? Array.from(new Set([...prev, opt.id]))
                              : prev.filter((x) => x !== opt.id),
                          )
                        }
                      />
                    )}
                    <span className="w-4 text-xs font-bold">{opt.id}.</span>
                    <input
                      type="text"
                      value={opt.val}
                      onChange={(e) => opt.set(e.target.value)}
                      placeholder={`Teks opsi ${opt.id}`}
                      className="flex-1 rounded border border-[#CBD5E1] px-2 py-1 text-xs"
                    />
                  </div>
                ))}
              </div>
            )}

            {qType === 'benar_salah' && (
              <div className="flex items-center gap-4 text-xs">
                <span className="font-semibold text-[#334155]">Jawaban Benar:</span>
                <label className="flex items-center gap-1">
                  <input
                    type="radio"
                    checked={qCorrectBool === true}
                    onChange={() => setQCorrectBool(true)}
                  />
                  Benar
                </label>
                <label className="flex items-center gap-1">
                  <input
                    type="radio"
                    checked={qCorrectBool === false}
                    onChange={() => setQCorrectBool(false)}
                  />
                  Salah
                </label>
              </div>
            )}

            {qType === 'menjodohkan' && (
              <div>
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                  Pasangan Kiri = Kanan (1 pasangan per baris)
                </label>
                <textarea
                  rows={3}
                  value={qPairsText}
                  onChange={(e) => setQPairsText(e.target.value)}
                  placeholder={'1/2 = 0,5\n3/4 = 0,75'}
                  className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
            )}

            {qType === 'isian' && (
              <div>
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                  Variasi Jawaban Diterima (pisah koma)
                </label>
                <input
                  type="text"
                  value={qAcceptedText}
                  onChange={(e) => setQAcceptedText(e.target.value)}
                  placeholder="24, dua puluh empat"
                  className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
                />
              </div>
            )}

            {qType === 'uraian_panduan' && (
              <div className="space-y-2">
                <input
                  type="text"
                  value={qRubricText}
                  onChange={(e) => setQRubricText(e.target.value)}
                  placeholder="Kata kunci rubrik (pisah koma): fotosintesis, klorofil, matahari"
                  className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
                />
                <textarea
                  rows={2}
                  value={qModelAnswer}
                  onChange={(e) => setQModelAnswer(e.target.value)}
                  placeholder="Panduan jawaban ideal"
                  className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
                />
              </div>
            )}

            <input
              type="text"
              value={qHint}
              onChange={(e) => setQHint(e.target.value)}
              placeholder="Petunjuk soal (hint)"
              className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
            />
            <textarea
              rows={2}
              value={qExplanation}
              onChange={(e) => setQExplanation(e.target.value)}
              placeholder="Pembahasan lengkap"
              className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
            />

            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Menyimpan...' : editingQuestionId ? 'Simpan Perubahan Soal' : 'Simpan ke Bank Soal'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="border-b border-[#E2E8F0] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F172A]">Daftar Bank Soal</h3>
              <div className="flex gap-2">
                <select
                  value={qFilterType}
                  onChange={(e) => setQFilterType(e.target.value as 'all' | CmsQuestionType)}
                  className="rounded-lg border border-[#CBD5E1] px-2 py-1 text-xs bg-white"
                >
                  <option value="all">Semua Tipe</option>
                  {Object.entries(QUESTION_TYPE_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | CmsContentStatus)}
                  className="rounded-lg border border-[#CBD5E1] px-2 py-1 text-xs bg-white"
                >
                  <option value="all">Semua Status</option>
                  <option value="published">Terbit</option>
                  <option value="draft">Draft</option>
                  <option value="archived">Arsip</option>
                </select>
              </div>
            </div>

            {visibleQuestions.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B]">
                Belum ada soal CMS untuk filter ini.
              </div>
            ) : (
              <ul className="divide-y divide-[#E2E8F0] max-h-[650px] overflow-y-auto">
                {visibleQuestions.map((q) => (
                  <li key={q.id} className="p-4 flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                          {QUESTION_TYPE_LABELS[q.type]}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[q.status].cls}`}
                        >
                          {STATUS_BADGE[q.status].label}
                        </span>
                        <span className="text-[11px] text-[#64748B]">
                          {q.gradeId.toUpperCase()} · {q.subjectId} · {q.difficulty || 'sedang'}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-[#0F172A] line-clamp-2">{q.prompt}</p>
                      <div className="text-[11px] text-[#64748B]">Topik: {q.topic}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewQuestion(q)}
                        className="rounded border border-[#CBD5E1] p-1.5 text-[#334155] hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingQuestionId(q.id);
                          setQGradeId(q.gradeId);
                          setQSubjectId(q.subjectId);
                          setQTopic(q.topic);
                          setQDifficulty(q.difficulty || 'sedang');
                          setQType(q.type);
                          setQPrompt(q.prompt);
                          setQImageUrl(q.imageUrl || '');
                          setQOptA(q.options?.[0]?.text || '');
                          setQOptB(q.options?.[1]?.text || '');
                          setQOptC(q.options?.[2]?.text || '');
                          setQOptD(q.options?.[3]?.text || '');
                          setQCorrectOpt(q.correctOptionId || 'A');
                          setQCorrectOptsMulti(q.correctOptionIds || ['A']);
                          setQCorrectBool(q.correctBoolean !== false);
                          setQPairsText(
                            (q.matchingPairs || []).map((p) => `${p.left} = ${p.right}`).join('\n'),
                          );
                          setQAcceptedText((q.acceptedAnswers || []).join(', '));
                          setQRubricText((q.rubricKeywords || []).join(', '));
                          setQModelAnswer(q.modelAnswer || '');
                          setQHint(q.hint || '');
                          setQExplanation(q.explanation || '');
                          setQStatus(q.status);
                        }}
                        className="rounded border border-[#CBD5E1] px-2 py-1 text-[11px] font-semibold text-[#0F172A]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void persistCms(
                            { ...cms, questions: cms.questions.filter((x) => x.id !== q.id) },
                            'Soal dihapus dari Bank Soal.',
                          )
                        }
                        className="rounded border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* 4. PAKET LATIHAN & JADWAL WIB */}
      {section === 'packages' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <form
              onSubmit={handleCreatePackage}
              className="lg:col-span-5 rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3"
            >
              <h3 className="text-sm font-bold text-[#0F172A]">Buat Paket Latihan / Ujian</h3>
              <input
                type="text"
                required
                value={pkgTitle}
                onChange={(e) => setPkgTitle(e.target.value)}
                placeholder="Nama paket ujian / latihan"
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={pkgGradeId}
                  onChange={(e) => setPkgGradeId(e.target.value)}
                  className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white"
                >
                  {ACADEMIC_GRADES.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                    </option>
                  ))}
                </select>
                <select
                  value={pkgSubjectId}
                  onChange={(e) => setPkgSubjectId(e.target.value)}
                  className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white"
                >
                  {packageSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.shortTitle || s.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={pkgMode}
                  onChange={(e) => setPkgMode(e.target.value as ExamMode)}
                  className="rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs bg-white"
                >
                  <option value="practice">Latihan</option>
                  <option value="challenge">Tantangan</option>
                  <option value="exam">Ujian Formal</option>
                  <option value="boss">Boss Arena</option>
                </select>
                <input
                  type="date"
                  value={pkgDate}
                  onChange={(e) => setPkgDate(e.target.value)}
                  className="rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs"
                />
                <select
                  value={pkgStatus}
                  onChange={(e) => setPkgStatus(e.target.value as CmsContentStatus)}
                  className="rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs bg-white"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Terbit</option>
                  <option value="archived">Arsip</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-[#64748B] mb-0.5">Mulai (WIB)</label>
                  <input
                    type="datetime-local"
                    value={pkgStartsAt}
                    onChange={(e) => setPkgStartsAt(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1] px-2 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#64748B] mb-0.5">Selesai (WIB)</label>
                  <input
                    type="datetime-local"
                    value={pkgEndsAt}
                    onChange={(e) => setPkgEndsAt(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1] px-2 py-1 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-[#64748B] mb-0.5">Menit</label>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    value={pkgDuration}
                    onChange={(e) => setPkgDuration(Number(e.target.value) || 20)}
                    className="w-full rounded-lg border border-[#CBD5E1] px-2 py-1 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#64748B] mb-0.5">Jml Soal</label>
                  <input
                    type="number"
                    min={3}
                    max={100}
                    value={pkgQuestionCount}
                    onChange={(e) => setPkgQuestionCount(Number(e.target.value) || 15)}
                    className="w-full rounded-lg border border-[#CBD5E1] px-2 py-1 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#64748B] mb-0.5">Maks Percobaan</label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={pkgMaxAttempts}
                    onChange={(e) => setPkgMaxAttempts(Number(e.target.value) || 3)}
                    className="w-full rounded-lg border border-[#CBD5E1] px-2 py-1 text-xs font-mono"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-[#334155]">
                <input
                  type="checkbox"
                  checked={pkgShowExpl}
                  onChange={(e) => setPkgShowExpl(e.target.checked)}
                />
                Tampilkan pembahasan lengkap setelah selesai
              </label>

              <div>
                <div className="text-[11px] font-semibold text-[#334155] mb-1">
                  Target Kelas Spesifik (opsional)
                </div>
                <div className="flex flex-wrap gap-1">
                  {classes.map((c) => {
                    const checked = pkgTargetClassIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() =>
                          setPkgTargetClassIds((prev) =>
                            checked ? prev.filter((x) => x !== c.id) : [...prev, c.id],
                          )
                        }
                        className={`rounded border px-2 py-0.5 text-[11px] ${
                          checked
                            ? 'border-[#0284C7] bg-sky-50 text-[#0284C7]'
                            : 'border-[#E2E8F0] text-[#64748B]'
                        }`}
                      >
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-lg bg-[#0F172A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1E293B]"
              >
                Simpan Paket & Jadwal
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
                <div className="border-b border-[#E2E8F0] px-4 py-3">
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    Jadwal & Paket Aktif ({cms.examSchedules.length})
                  </h3>
                </div>
                {cms.examSchedules.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#64748B]">
                    Belum ada paket ujian kustom.
                  </div>
                ) : (
                  <ul className="divide-y divide-[#E2E8F0] max-h-80 overflow-y-auto">
                    {cms.examSchedules.map((sch) => (
                      <li key={sch.id} className="p-3.5 flex items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-[#0F172A]">{sch.title}</span>
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[sch.status].cls}`}
                            >
                              {STATUS_BADGE[sch.status].label}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#64748B]">
                            {sch.gradeId.toUpperCase()} · {sch.subjectId} · {sch.examDate} ·{' '}
                            {sch.durationMinutes}m · {sch.questionCount || 15} soal
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void persistCms(
                                {
                                  ...cms,
                                  examSchedules: cms.examSchedules.map((x) =>
                                    x.id === sch.id
                                      ? {
                                          ...x,
                                          status: x.status === 'published' ? 'draft' : 'published',
                                        }
                                      : x,
                                  ),
                                },
                                'Status paket diperbarui.',
                              )
                            }
                            className="rounded border border-[#CBD5E1] px-2 py-1 text-[11px] font-semibold"
                          >
                            {sch.status === 'published' ? 'Jadikan Draft' : 'Terbitkan'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void persistCms(
                                {
                                  ...cms,
                                  examSchedules: cms.examSchedules.filter((x) => x.id !== sch.id),
                                },
                                'Paket dihapus.',
                              )
                            }
                            className="rounded border border-rose-200 p-1 text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Event Minggu & Misi Harian Settings */}
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Pengaturan Event Minggu & Bonus Misi Harian
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                      Batas Koin Event Minggu
                    </label>
                    <input
                      type="number"
                      min={500}
                      max={20000}
                      step={500}
                      value={cms.gameSettings.sundayMaxCoins}
                      onChange={(e) =>
                        setCms({
                          ...cms,
                          gameSettings: {
                            ...cms.gameSettings,
                            sundayMaxCoins: Number(e.target.value) || 5000,
                          },
                        })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                      Syarat Lencana Mapel
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={14}
                      value={cms.gameSettings.sundayMinBadges}
                      onChange={(e) =>
                        setCms({
                          ...cms,
                          gameSettings: {
                            ...cms.gameSettings,
                            sundayMinBadges: Number(e.target.value) || 6,
                          },
                        })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                      Pengali Misi Harian
                    </label>
                    <select
                      value={cms.gameSettings.dailyQuestBonusMultiplier}
                      onChange={(e) =>
                        setCms({
                          ...cms,
                          gameSettings: {
                            ...cms.gameSettings,
                            dailyQuestBonusMultiplier: Number(e.target.value) || 1,
                          },
                        })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white"
                    >
                      <option value={1}>1x (Normal)</option>
                      <option value={2}>2x (Bonus Ganda)</option>
                      <option value={3}>3x (Super Event)</option>
                    </select>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void persistCms(cms, 'Pengaturan Event & Misi Harian disimpan.')
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Save className="h-3.5 w-3.5" />
                  Simpan Pengaturan Event
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. IMPOR & EKSPOR DATA */}
      {section === 'import_export' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#0F172A]">
              Impor CSV / JSON dengan Validasi Dry-Run
            </h3>
            <p className="text-xs text-[#64748B]">
              Mendukung file <code>rapor-belajar-*.csv</code>, cadangan{' '}
              <code>backup-kisi4-*.json</code>, dan paket konten CMS JSON. Jalankan pratinjau validasi sebelum menerapkan.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={impFormat}
                onChange={(e) => setImpFormat(e.target.value as 'csv' | 'json')}
                className="rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-xs bg-white"
              >
                <option value="csv">Format CSV (Rapor Belajar)</option>
                <option value="json">Format JSON (Backup / CMS)</option>
              </select>

              <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] cursor-pointer hover:bg-slate-50">
                <Upload className="h-3.5 w-3.5 text-[#0284C7]" />
                Pilih File dari Perangkat
                <input
                  type="file"
                  accept=".csv,.json,text/csv,application/json"
                  onChange={handleImportFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <textarea
              rows={7}
              value={impText}
              onChange={(e) => {
                setImpText(e.target.value);
                setImpPreview(null);
                setImpConfirmOverwrite(false);
              }}
              placeholder="Tempel isi CSV/JSON di sini atau unggah file di atas..."
              className="w-full rounded-lg border border-[#CBD5E1] p-3 text-xs font-mono"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={impBusy || !impText.trim()}
                onClick={() => void handleDryRunPreview()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-50"
              >
                <FileCheck2 className="h-3.5 w-3.5" />
                {impBusy ? 'Memvalidasi...' : 'Pratinjau & Validasi (Dry-Run)'}
              </button>
            </div>

            {impPreview && (
              <div className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#0F172A]">
                  <span>Hasil Dry-Run ({impPreview.detectedKind})</span>
                  <span className="font-mono tabular-nums">
                    Valid: {impPreview.validCount} · Baru: {impPreview.newCount} · Duplikat:{' '}
                    {impPreview.duplicateCount} · Error: {impPreview.errorCount}
                  </span>
                </div>

                <ul className="text-xs text-[#334155] space-y-0.5">
                  {impPreview.summaryLines.map((line, i) => (
                    <li key={i}>• {line}</li>
                  ))}
                </ul>

                {impPreview.rowErrors.length > 0 && (
                  <div className="rounded border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-900 space-y-1 max-h-40 overflow-y-auto">
                    <div className="font-bold">Error Per Baris ({impPreview.errorCount}):</div>
                    {impPreview.rowErrors.map((err, idx) => (
                      <div key={idx}>
                        Baris {err.rowNumber} ({err.field}): {err.message}
                      </div>
                    ))}
                  </div>
                )}

                {impPreview.duplicates.length > 0 && (
                  <div className="rounded border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-950 space-y-1 max-h-36 overflow-y-auto">
                    <div className="font-bold">
                      Duplikat Terdeteksi ({impPreview.duplicateCount}):
                    </div>
                    {impPreview.duplicates.slice(0, 10).map((d, idx) => (
                      <div key={idx}>• {d.label}</div>
                    ))}
                  </div>
                )}

                {impPreview.errorCount === 0 && (
                  <div className="pt-2 border-t border-[#CBD5E1] space-y-2">
                    {impPreview.requiresOverwriteConfirmation && (
                      <label className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                        <input
                          type="checkbox"
                          checked={impConfirmOverwrite}
                          onChange={(e) => setImpConfirmOverwrite(e.target.checked)}
                        />
                        Saya mengonfirmasi timpa/gabung atas {impPreview.duplicateCount} duplikat atau profil yang ada.
                      </label>
                    )}
                    <button
                      type="button"
                      disabled={
                        impBusy ||
                        (impPreview.requiresOverwriteConfirmation && !impConfirmOverwrite)
                      }
                      onClick={() => void handleApplyImport()}
                      className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      Terapkan Impor Sekarang
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3 h-fit">
            <h3 className="text-sm font-bold text-[#0F172A]">Ekspor Data Sistem & Backup</h3>
            <p className="text-xs text-[#64748B]">
              Akun developer terisolasi tidak pernah disertakan pada ekspor operasional maupun laporan publik.
            </p>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => void handleAdminExport('all', 'csv')}
                className="w-full inline-flex items-center justify-between rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
              >
                <span>Ekspor Riwayat Nilai Semua Siswa (CSV)</span>
                <Download className="h-4 w-4 text-[#0284C7]" />
              </button>
              <button
                type="button"
                onClick={() => void handleAdminExport('all', 'json')}
                className="w-full inline-flex items-center justify-between rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
              >
                <span>Ekspor Cadangan Lengkap Siswa + Hasil (JSON)</span>
                <Download className="h-4 w-4 text-[#0284C7]" />
              </button>
              <button
                type="button"
                onClick={() => void handleAdminExport('cms', 'json')}
                className="w-full inline-flex items-center justify-between rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
              >
                <span>Ekspor Paket Konten CMS Studio (JSON)</span>
                <Download className="h-4 w-4 text-[#0284C7]" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. AKSES PERAN & RBAC */}
      {section === 'rbac' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form
            onSubmit={handleSaveAccount}
            className="lg:col-span-5 rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F172A]">
                {editingAccount ? `Edit Akun: ${editingAccount.username}` : 'Buat Akun Portal Baru'}
              </h3>
              {editingAccount && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingAccount(null);
                    setAccUsername('');
                    setAccDisplayName('');
                    setAccEmail('');
                    setAccPasscode('');
                  }}
                  className="text-xs font-semibold text-[#0284C7]"
                >
                  Batal
                </button>
              )}
            </div>

            {!editingAccount && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-[#334155] mb-1">Peran</label>
                  <select
                    value={accRole}
                    onChange={(e) => setAccRole(e.target.value as PortalRole)}
                    className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white"
                  >
                    <option value="parent">Orang Tua (Parent)</option>
                    <option value="teacher">Guru (Teacher)</option>
                    <option value="admin">Admin Studio</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={accUsername}
                    onChange={(e) => setAccUsername(e.target.value)}
                    placeholder="mis. bunda.hafizah"
                    className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
            )}

            <input
              type="text"
              required
              value={accDisplayName}
              onChange={(e) => setAccDisplayName(e.target.value)}
              placeholder="Nama Tampilan"
              className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
            />

            <input
              type="email"
              value={accEmail}
              onChange={(e) => setAccEmail(e.target.value)}
              placeholder="Email Google SSO (opsional)"
              className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
            />

            <input
              type="password"
              required={!editingAccount}
              minLength={editingAccount ? 0 : 6}
              value={accPasscode}
              onChange={(e) => setAccPasscode(e.target.value)}
              placeholder={
                editingAccount
                  ? 'Kata sandi baru (kosongkan jika tidak diubah)'
                  : 'Kata sandi awal (min. 6 karakter)'
              }
              className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
            />

            {accRole === 'parent' && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[#334155]">
                  Tautkan Anak (Orang Tua hanya melihat anak yang dipilih):
                </div>
                <div className="flex flex-wrap gap-1 max-h-36 overflow-y-auto">
                  {students.map((stu) => {
                    const selected = accLinkedStudents.includes(stu.id);
                    return (
                      <button
                        key={stu.id}
                        type="button"
                        onClick={() =>
                          setAccLinkedStudents((prev) =>
                            selected ? prev.filter((id) => id !== stu.id) : [...prev, stu.id],
                          )
                        }
                        className={`rounded border px-2 py-0.5 text-[11px] ${
                          selected
                            ? 'border-[#0284C7] bg-sky-50 text-[#0284C7] font-semibold'
                            : 'border-[#E2E8F0] text-[#64748B]'
                        }`}
                      >
                        {selected ? '✓ ' : ''}
                        {stu.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {accRole === 'teacher' && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[#334155]">
                  Tugaskan Kelas (Guru hanya melihat siswa di kelas ini):
                </div>
                <div className="flex flex-wrap gap-1">
                  {classes.map((cls) => {
                    const selected = accAssignedClasses.includes(cls.id);
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() =>
                          setAccAssignedClasses((prev) =>
                            selected ? prev.filter((id) => id !== cls.id) : [...prev, cls.id],
                          )
                        }
                        className={`rounded border px-2 py-0.5 text-[11px] ${
                          selected
                            ? 'border-[#0284C7] bg-sky-50 text-[#0284C7] font-semibold'
                            : 'border-[#E2E8F0] text-[#64748B]'
                        }`}
                      >
                        {selected ? '✓ ' : ''}
                        {cls.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-lg bg-[#0F172A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1E293B]"
            >
              {editingAccount ? 'Simpan Perubahan Akun' : 'Buat Akun Portal'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
              <div className="border-b border-[#E2E8F0] px-4 py-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#0F172A]">Daftar Akun Portal</h3>
                <button
                  type="button"
                  onClick={() => void loadAll()}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#64748B] hover:text-[#0F172A]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] text-[#475569] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Akun</th>
                      <th className="px-4 py-2.5 font-semibold">Peran</th>
                      <th className="px-4 py-2.5 font-semibold">Cakupan Tautan</th>
                      <th className="px-4 py-2.5 font-semibold text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {accounts.map((acc) => (
                      <tr key={acc.id}>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-[#0F172A]">{acc.displayName}</div>
                          <div className="text-[11px] font-mono text-[#64748B]">
                            @{acc.username}
                            {acc.email ? ` · ${acc.email}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 font-semibold uppercase text-[11px] text-[#0284C7]">
                          {acc.role}
                        </td>
                        <td className="px-4 py-2.5 text-[#334155]">
                          {acc.role === 'parent'
                            ? `${acc.linkedStudentIds.length} anak tertaut`
                            : acc.role === 'teacher'
                              ? `${acc.assignedClassIds.length} kelas diampu`
                              : 'Akses penuh sistem'}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAccount(acc);
                              setAccRole(acc.role);
                              setAccDisplayName(acc.displayName);
                              setAccEmail(acc.email || '');
                              setAccPasscode('');
                              setAccLinkedStudents(acc.linkedStudentIds || []);
                              setAccAssignedClasses(acc.assignedClassIds || []);
                            }}
                            className="rounded border border-[#CBD5E1] px-2 py-1 text-[11px] font-semibold"
                          >
                            Edit Tautan
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
              <div className="border-b border-[#E2E8F0] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                    <KeyRound className="h-4 w-4 text-[#0284C7]" />
                    <span>Pemulihan Akun &amp; Reset PIN Siswa ({students.length})</span>
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    Atur PIN sementara atau buat tautan masuk untuk siswa yang lupa PIN atau terlanjur logout sebelum membuat PIN.
                  </p>
                </div>
                <input
                  type="text"
                  value={studentPinSearch}
                  onChange={(e) => setStudentPinSearch(e.target.value)}
                  placeholder="Cari nama siswa..."
                  className="w-full sm:w-48 rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="divide-y divide-[#E2E8F0] max-h-80 overflow-y-auto">
                {students
                  .filter(
                    (stu) =>
                      !studentPinSearch.trim() ||
                      stu.name.toLowerCase().includes(studentPinSearch.trim().toLowerCase()),
                  )
                  .map((stu) => {
                    const draft = studentPinDrafts[stu.id] || '';
                    const link = studentRecoveryLinks[stu.id];
                    const busy = studentPinBusyId === stu.id;
                    return (
                      <div key={stu.id} className="px-4 py-3 space-y-2 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#0F172A]">{stu.name}</span>
                            <span className="font-mono text-[11px] text-[#64748B]">
                              {(stu.gradeId || 'sd-4').toUpperCase()}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                                stu.hasRecoveryPin
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'border-amber-200 bg-amber-50 text-amber-800'
                              }`}
                            >
                              {stu.hasRecoveryPin ? 'PIN Aktif' : 'Belum Ada PIN'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              type="password"
                              inputMode="numeric"
                              maxLength={6}
                              value={draft}
                              onChange={(e) =>
                                setStudentPinDrafts((prev) => ({
                                  ...prev,
                                  [stu.id]: e.target.value.replace(/\D/g, '').slice(0, 6),
                                }))
                              }
                              placeholder="PIN 4–6 digit"
                              className="w-28 rounded border border-[#CBD5E1] px-2 py-1 font-mono text-xs"
                            />
                            <button
                              type="button"
                              disabled={busy || draft.length < 4}
                              onClick={() => void handleAdminResetStudentPin(stu, 'set')}
                              className="rounded bg-[#0284C7] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0369A1] disabled:opacity-50"
                            >
                              Atur PIN
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleAdminResetStudentPin(stu, 'clear')}
                              className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Reset PIN
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleAdminCopyRecoveryLink(stu)}
                              className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] hover:bg-slate-50 disabled:opacity-50"
                            >
                              <Link2 className="h-3 w-3 text-[#0284C7]" />
                              Tautan Masuk
                            </button>
                          </div>
                        </div>
                        {link && (
                          <div className="flex items-center gap-2 rounded border border-sky-200 bg-sky-50 px-2.5 py-1.5">
                            <input
                              type="text"
                              readOnly
                              value={link}
                              className="flex-1 bg-transparent font-mono text-[10px] text-sky-950 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(link);
                                setToast(`Tautan masuk ${stu.name} disalin!`);
                              }}
                              className="inline-flex items-center gap-1 rounded border border-sky-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-sky-800"
                            >
                              <Copy className="h-3 w-3" />
                              Salin
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>

            {auditLogs.length > 0 && (
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Riwayat Perubahan Akses & Impor Terakhir
                </h3>
                <ul className="divide-y divide-[#E2E8F0] max-h-48 overflow-y-auto text-xs">
                  {auditLogs.slice(0, 15).map((log) => (
                    <li key={log.id} className="py-1.5 flex items-center justify-between gap-2">
                      <span className="text-[#334155]">{log.detail}</span>
                      <span className="font-mono text-[10px] text-[#64748B] shrink-0">
                        {log.actorName}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Preview Material Modal */}
      {previewChapter && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
              <div>
                <div className="text-[11px] font-semibold text-[#0284C7]">
                  Pratinjau Tampilan Siswa · {STATUS_BADGE[previewChapter.status].label}
                </div>
                <h4 className="text-base font-bold text-[#0F172A]">{previewChapter.title}</h4>
              </div>
              <button
                type="button"
                onClick={() => setPreviewChapter(null)}
                className="rounded border border-[#E2E8F0] p-1 text-[#64748B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {previewChapter.mediaUrl && (
              <img
                src={previewChapter.mediaUrl}
                alt={previewChapter.mediaCaption || previewChapter.title}
                className="w-full max-h-48 object-contain rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]"
              />
            )}
            <p className="text-xs text-[#334155] leading-relaxed">{previewChapter.summary}</p>
            {previewChapter.keyPoints.length > 0 && (
              <ul className="list-disc pl-5 text-xs text-[#0F172A] space-y-1">
                {previewChapter.keyPoints.map((kp, i) => (
                  <li key={i}>{kp}</li>
                ))}
              </ul>
            )}
            {previewChapter.exampleQuestion && (
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs space-y-1">
                <div className="font-bold text-[#0F172A]">Contoh: {previewChapter.exampleQuestion}</div>
                <div className="text-[#475569]">Jawaban: {previewChapter.exampleAnswer}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Preview Question Modal */}
      {previewQuestion && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
              <div>
                <div className="text-[11px] font-semibold text-[#0284C7]">
                  Pratinjau Soal · {QUESTION_TYPE_LABELS[previewQuestion.type]}
                </div>
                <h4 className="text-sm font-bold text-[#0F172A]">{previewQuestion.topic}</h4>
              </div>
              <button
                type="button"
                onClick={() => setPreviewQuestion(null)}
                className="rounded border border-[#E2E8F0] p-1 text-[#64748B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {previewQuestion.imageUrl && (
              <img
                src={previewQuestion.imageUrl}
                alt="Gambar soal"
                className="w-full max-h-44 object-contain rounded-lg border border-[#E2E8F0]"
              />
            )}
            <p className="text-sm font-medium text-[#0F172A]">{previewQuestion.prompt}</p>
            {previewQuestion.options && previewQuestion.options.length > 0 && (
              <ul className="space-y-1 text-xs">
                {previewQuestion.options.map((opt) => (
                  <li
                    key={opt.id}
                    className="rounded border border-[#E2E8F0] px-3 py-1.5 bg-[#F8FAFC]"
                  >
                    <strong>{opt.id}.</strong> {opt.text}
                  </li>
                ))}
              </ul>
            )}
            {previewQuestion.matchingPairs && previewQuestion.matchingPairs.length > 0 && (
              <ul className="space-y-1 text-xs">
                {previewQuestion.matchingPairs.map((p) => (
                  <li key={p.id} className="rounded border border-[#E2E8F0] px-3 py-1.5">
                    {p.left} ↔ {p.right}
                  </li>
                ))}
              </ul>
            )}
            <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-950">
              <strong>Pembahasan:</strong> {previewQuestion.explanation}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
