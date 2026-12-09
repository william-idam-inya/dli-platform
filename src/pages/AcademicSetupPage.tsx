import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {confirmAction} from '../components/ConfirmationDialogService';
import {
  BookOpen, CheckCircle2, CircleOff,
  Plus, RefreshCw, School, Settings2, ArrowRight, Pencil, Save, Trash2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../auth/AuthProvider';
import './AcademicSetupPage.css';
import { Link } from 'react-router-dom';
import { permanentlyDeleteAdminRecord, type AdminDeletableRecord } from '../lib/adminRecordDeletion';

type CatalogueTable = 'programmes' | 'academic_levels' | 'subjects' | 'courses';
type EditableCatalogueTable = 'programmes' | 'academic_levels' | 'subjects';
type CatalogueEdit = {table:EditableCatalogueTable;id:string;name:string;description:string;sortOrder:string};

type BaseRecord = { id: string; is_active: boolean };
type Programme = BaseRecord & {
  code: string; name: string; description: string; created_at: string;
};
type AcademicLevel = BaseRecord & {
  code: string; name: string; sort_order: number; created_at: string;
};
type Subject = BaseRecord & {
  academic_level_id: string; code: string; name: string;
};
type Course = BaseRecord & {
  programme_id: string; academic_level_id: string; subject_id: string;
  title: string; description: string; created_at: string;
};
type ProgrammeFinancialTerms = {
  programme_id: string;
  student_monthly_ngn: number | string;
  tutor_per_class_ngn: number | string | null;
  tutor_data_allowance_monthly_ngn: number | string | null;
  tutor_payout_day: number | null;
  updated_at: string;
};
type ProgrammeFinanceDraft = { studentMonthly: string; perClass: string; allowance: string; payoutDay: string; updatedAt: string | null };
const blankProgrammeFinance: ProgrammeFinanceDraft = {
  studentMonthly: '', perClass: '', allowance: '', payoutDay: '', updatedAt: null,
};
const programmeFinanceColumns = 'programme_id,student_monthly_ngn,tutor_per_class_ngn,tutor_data_allowance_monthly_ngn,tutor_payout_day,updated_at';

function draftFromTerms(terms: ProgrammeFinancialTerms): ProgrammeFinanceDraft {
  return {
    studentMonthly: String(terms.student_monthly_ngn),
    perClass: String(terms.tutor_per_class_ngn ?? ''),
    allowance: String(terms.tutor_data_allowance_monthly_ngn ?? ''),
    payoutDay: String(terms.tutor_payout_day ?? ''),
    updatedAt: terms.updated_at,
  };
}

function codeFor(label: string): string {
  return label.toLowerCase().normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60).replace(/-+$/g, '');
}

function Badge({ active }: { active: boolean }) {
  return <span className={active ? 'academic-badge active' : 'academic-badge inactive'}>
    {active ? 'Active' : 'Inactive'}
  </span>;
}

function ActionButton({ active, disabled, onClick }: {
  active: boolean; disabled: boolean; onClick: () => void;
}) {
  return (
    <button type="button" className="academic-toggle" onClick={onClick} disabled={disabled}>
      {active ? <CircleOff size={15}/> : <CheckCircle2 size={15}/>}
      {active ? 'Deactivate' : 'Activate'}
    </button>
  );
}

function ErrorMessage({ message }: { message: string | null }) {
  return message ? <p role="alert" className="auth-feedback error">{message}</p> : null;
}

export default function AcademicSetupPage() {
  const { account } = useAuth();
  const canManageProgrammeFinance = account?.role === 'owner' || account?.role === 'admin';
  const canManageCatalogue = canManageProgrammeFinance;
  const canDeleteCatalogue = canManageProgrammeFinance;
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [programmeFinanceDrafts, setProgrammeFinanceDrafts] = useState<Record<string, ProgrammeFinanceDraft>>({});
  const [newProgrammeFinance, setNewProgrammeFinance] = useState(blankProgrammeFinance);
  const [levels, setLevels] = useState<AcademicLevel[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editingRecord,setEditingRecord]=useState<CatalogueEdit|null>(null);
  const [viewProgramme, setViewProgramme] = useState('');
  const [viewLevel, setViewLevel] = useState('');

  const [programmeName, setProgrammeName] = useState('');
  const [programmeDescription, setProgrammeDescription] = useState('');
  const [levelName, setLevelName] = useState('');
  const [levelOrder, setLevelOrder] = useState('100');
  const [chosenLevel, setChosenLevel] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [courseProgramme, setCourseProgramme] = useState('');
  const [courseLevel, setCourseLevel] = useState('');

  const refresh = useCallback(async () => {
    if (!supabase) {
      setError('DLI services are temporarily unavailable.');
      setLoading(false);
      return;
    }
    setLoading(true);
    const [programmesResult, levelsResult, subjectsResult, coursesResult, tutorTermsResult] = await Promise.all([
      supabase.from('programmes').select('id,code,name,description,is_active,created_at')
        .order('name'),
      supabase.from('academic_levels').select('id,code,name,sort_order,is_active,created_at')
        .order('sort_order').order('name'),
      supabase.from('subjects').select('id,academic_level_id,code,name,is_active')
        .order('name'),
      supabase.from('courses').select('id,programme_id,academic_level_id,subject_id,title,description,is_active,created_at')
        .order('created_at', { ascending: false }),
      canManageProgrammeFinance
        ? supabase.from('dli_program_tutor_compensation')
          .select(programmeFinanceColumns)
        : Promise.resolve({ data: [] as ProgrammeFinancialTerms[], error: null }),
    ]);
    if (programmesResult.error || levelsResult.error || subjectsResult.error || coursesResult.error || tutorTermsResult.error) {
      setError('Could not load the academic catalogue. Check your permissions or try Refresh.');
    } else {
      setProgrammes((programmesResult.data ?? []) as Programme[]);
      setLevels((levelsResult.data ?? []) as AcademicLevel[]);
      setSubjects((subjectsResult.data ?? []) as Subject[]);
      setCourses((coursesResult.data ?? []) as Course[]);
      const terms = (tutorTermsResult.data ?? []) as ProgrammeFinancialTerms[];
      setProgrammeFinanceDrafts(Object.fromEntries(terms.map(item => [item.programme_id, draftFromTerms(item)])));
      setError(null);
    }
    setLoading(false);
  }, [canManageProgrammeFinance]);

  useEffect(() => { void refresh(); }, [refresh]);

  const activeProgrammes = programmes.filter(item => item.is_active);
  const activeLevels = levels.filter(item => item.is_active);
  // This explorer shows approved active COURSE CATALOGUE records only.
  // A teaching class, scheduled offering, tutor or student access requires
  // separate approved course-offering and roster configuration.
  const availableCourses = useMemo(() => courses.filter(course =>
    course.is_active &&
    programmes.some(item => item.id === course.programme_id && item.is_active) &&
    levels.some(item => item.id === course.academic_level_id && item.is_active) &&
    subjects.some(item => item.id === course.subject_id &&
      item.academic_level_id === course.academic_level_id && item.is_active),
  ), [courses, programmes, levels, subjects]);
  const selectedProgramme = activeProgrammes.find(item => item.id === viewProgramme)
    ?? activeProgrammes[0] ?? null;
  const programmeCourses = availableCourses.filter(
    item => item.programme_id === selectedProgramme?.id,
  );
  const offeredLevels = activeLevels.filter(
    item => programmeCourses.some(course => course.academic_level_id === item.id),
  );
  const selectedLevel = offeredLevels.find(item => item.id === viewLevel)
    ?? offeredLevels[0] ?? null;
  const pathwayCourses = programmeCourses.filter(item =>
    item.academic_level_id === selectedLevel?.id &&
    programmeCourses.findIndex(other =>
      other.academic_level_id === item.academic_level_id &&
      other.subject_id === item.subject_id,
    ) === programmeCourses.indexOf(item),
  ).sort((a, b) => {
    const first = subjects.find(item => item.id === a.subject_id)?.name ?? a.title;
    const second = subjects.find(item => item.id === b.subject_id)?.name ?? b.title;
    return first.localeCompare(second);
  });

  const chosenLevelId = levels.some(item => item.id === chosenLevel)
    ? chosenLevel : levels[0]?.id ?? '';
  const courseProgrammeId = activeProgrammes.some(item => item.id === courseProgramme)
    ? courseProgramme : activeProgrammes[0]?.id ?? '';
  const courseLevelId = activeLevels.some(item => item.id === courseLevel)
    ? courseLevel : activeLevels[0]?.id ?? '';
  const levelSubjects = useMemo(() => subjects.filter(
    subject => subject.academic_level_id === chosenLevelId,
  ), [subjects, chosenLevelId]);

  async function create(table: CatalogueTable, values: Record<string, unknown>,
    successMessage: string, reset: () => void) {
    if (!supabase || saving || !canManageCatalogue) return;
    setSaving(table);
    setError(null);
    setNotice(null);
    const { error: writeError } = await supabase.from(table).insert(values);
    if (writeError) {
      setError(writeError.code === '23505'
        ? 'A record with this code or course title already exists in the selected catalogue.'
        : writeError.code === '23503'
          ? 'The selected academic relationship is no longer valid. Refresh and retry.'
          : 'The record was not saved. Check the entries and your permissions.');
    } else {
      reset();
      setNotice(successMessage);
      await refresh();
    }
    setSaving(null);
  }

  async function toggle(table: CatalogueTable, item: BaseRecord, name: string) {
    if (!supabase || saving || !canManageCatalogue) return;
    if (item.is_active && !await confirmAction(
      `Deactivate "${name}"? This hides it from new selections but preserves existing records.`,
    )) return;
    setSaving(item.id);
    setError(null);
    setNotice(null);
    const { data, error: writeError } = await supabase.from(table)
      .update({ is_active: !item.is_active })
      .eq('id', item.id).select('id').maybeSingle();
    if (writeError || !data) {
      setError('The status could not be updated. Your permissions or the record may have changed.');
    } else {
      setNotice(`"${name}" is now ${item.is_active ? 'inactive' : 'active'}.`);
      await refresh();
    }
    setSaving(null);
  }

  async function deleteCatalogueRecord(type: AdminDeletableRecord, id: string, name: string) {
    if (saving || !canDeleteCatalogue) return;
    setSaving(`delete-${id}`);
    setError(null);
    setNotice(null);
    const result = await permanentlyDeleteAdminRecord(type, id, name);
    if (result.state === 'deleted') {
      setNotice(`“${name}” was permanently deleted.`);
      await refresh();
    } else if (result.state === 'failed') {
      setError(result.message);
    }
    setSaving(null);
  }

  function beginCatalogueEdit(table:EditableCatalogueTable,item:Programme|AcademicLevel|Subject){
    if(!canManageCatalogue||saving)return;
    setEditingRecord({table,id:item.id,name:'name' in item?item.name:'',
      description:table==='programmes'&&'description' in item?item.description:'',
      sortOrder:table==='academic_levels'&&'sort_order' in item?String(item.sort_order):'100'});
    setError(null);setNotice(null);
  }

  async function saveCatalogueEdit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!supabase||!canManageCatalogue||!editingRecord||saving)return;
    const name=editingRecord.name.trim();
    const code=codeFor(name);
    if(name.length<2||name.length>160||code.length<2){setError('Enter a valid catalogue name.');return;}
    let values:Record<string,unknown>;
    if(editingRecord.table==='programmes'){
      if(editingRecord.description.length>1000){setError('Programme description must be 1000 characters or fewer.');return;}
      values={name,code,description:editingRecord.description.trim()};
    }else if(editingRecord.table==='academic_levels'){
      const sortOrder=Number(editingRecord.sortOrder);
      if(!Number.isInteger(sortOrder)||sortOrder<0||sortOrder>10000){setError('Enter a display order from 0 to 10000.');return;}
      values={name,code,sort_order:sortOrder};
    }else values={name,code};
    setSaving(`edit-${editingRecord.id}`);setError(null);setNotice(null);
    const table=editingRecord.table;
    const result=await supabase.from(table).update(values).eq('id',editingRecord.id).select('id').maybeSingle();
    if(result.error||!result.data){
      console.error('Academic catalogue update failed',result.error);
      setError('The catalogue item was not updated. Check its name and your permissions.');
    }else{
      setEditingRecord(null);setNotice('Catalogue item updated.');await refresh();
    }
    setSaving(null);
  }

  async function submitProgramme(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || saving || !canManageCatalogue) return;
    const name = programmeName.trim();
    const code = codeFor(name);
    if (name.length < 2 || code.length < 2) {
      setError('Enter a programme name that produces a valid code.');
      return;
    }
    const studentMonthly = Number(newProgrammeFinance.studentMonthly);
    const perClass = Number(newProgrammeFinance.perClass);
    const allowance = Number(newProgrammeFinance.allowance);
    const payoutDay = Number(newProgrammeFinance.payoutDay);
    if (!Number.isFinite(studentMonthly) || studentMonthly <= 0 || studentMonthly > 100000000 ||
        !Number.isFinite(perClass) || perClass <= 0 || perClass > 100000000 ||
        !Number.isFinite(allowance) || allowance < 0 || allowance > 100000000 ||
        !/^\d+(?:\.\d{1,2})?$/.test(newProgrammeFinance.studentMonthly.trim()) ||
        !/^\d+(?:\.\d{1,2})?$/.test(newProgrammeFinance.perClass.trim()) ||
        !/^\d+(?:\.\d{1,2})?$/.test(newProgrammeFinance.allowance.trim()) ||
        !Number.isInteger(payoutDay) || payoutDay < 1 || payoutDay > 31) {
      setError('Enter the student fee, tutor pay per class, data allowance and a monthly payout day from 1 to 31.');
      return;
    }
    setSaving('programmes');
    setError(null);
    setNotice(null);
    const { data, error: writeError } = await supabase.rpc('dli_admin_create_programme_with_terms', {
      p_name: name,
      p_code: code,
      p_description: programmeDescription.trim(),
      p_student_monthly_ngn: studentMonthly,
      p_tutor_per_class_ngn: perClass,
      p_tutor_data_allowance_monthly_ngn: allowance,
      p_tutor_payout_day: payoutDay,
    });
    if (writeError || !data) {
      console.error('Programme and financial terms could not be created', writeError);
      setError(writeError?.code === '23505'
        ? 'A programme with this name or code already exists.'
        : 'The programme and its financial terms were not saved. Check your access and try again.');
    } else {
      setProgrammeName('');
      setProgrammeDescription('');
      setNewProgrammeFinance(blankProgrammeFinance);
      setNotice('Programme and its financial terms were saved together.');
      await refresh();
    }
    setSaving(null);
  }

  async function saveProgrammeFinancialTerms(event: FormEvent<HTMLFormElement>, programme: Programme) {
    event.preventDefault();
    if (!supabase || !canManageProgrammeFinance || saving) return;
    const draft = programmeFinanceDrafts[programme.id] ?? blankProgrammeFinance;
    const studentMonthly = Number(draft.studentMonthly);
    const perClass = Number(draft.perClass);
    const allowance = Number(draft.allowance);
    const payoutDay = draft.payoutDay === '' ? null : Number(draft.payoutDay);
    if (!Number.isFinite(studentMonthly) || studentMonthly <= 0 || studentMonthly > 100000000 ||
        !Number.isFinite(perClass) || perClass <= 0 || perClass > 100000000 ||
        !Number.isFinite(allowance) || allowance < 0 || allowance > 100000000 ||
        !/^\d+(?:\.\d{1,2})?$/.test(draft.studentMonthly.trim()) ||
        !/^\d+(?:\.\d{1,2})?$/.test(draft.perClass.trim()) ||
        !/^\d+(?:\.\d{1,2})?$/.test(draft.allowance.trim()) ||
        (payoutDay !== null && (!Number.isInteger(payoutDay) || payoutDay < 1 || payoutDay > 31))) {
      setError('Check the programme amounts and enter a monthly payout day from 1 to 31 if one is agreed.');
      return;
    }
    setSaving(`terms-${programme.id}`);
    setError(null);
    setNotice(null);
    const terms = supabase.from('dli_program_tutor_compensation');
    const values = {
      student_monthly_ngn: studentMonthly,
      tutor_per_class_ngn: perClass,
      tutor_data_allowance_monthly_ngn: allowance,
      tutor_payout_day: payoutDay,
    };
    const change = draft.updatedAt === null
      ? terms.insert({ programme_id: programme.id, ...values })
      : terms.update(values).eq('programme_id', programme.id).eq('updated_at', draft.updatedAt);
    const { data, error: writeError } = await change.select(programmeFinanceColumns).maybeSingle();
    if (writeError?.code === '23505' || (!writeError && !data)) {
      setError('These programme terms have changed. Refresh to see the latest amounts before saving.');
    } else if (writeError) {
      console.error('Could not save programme financial terms', writeError);
      setError('Programme financial terms were not saved. Check your access and try again.');
    } else {
      setProgrammeFinanceDrafts(current => ({ ...current, [programme.id]: draftFromTerms(data as ProgrammeFinancialTerms) }));
      setNotice(`Financial terms for ${programme.name} were saved.`);
    }
    setSaving(null);
  }

  function updateProgrammeFinanceDraft(id: string, field: Exclude<keyof ProgrammeFinanceDraft, 'updatedAt'>, value: string) {
    setProgrammeFinanceDrafts(current => ({
      ...current,
      [id]: { ...(current[id] ?? blankProgrammeFinance), [field]: value },
    }));
  }

  function submitLevel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = levelName.trim();
    const code = codeFor(name);
    const sortOrder = Number(levelOrder);
    if (name.length < 2 || code.length < 2 || !Number.isInteger(sortOrder) ||
        sortOrder < 0 || sortOrder > 10000) {
      setError('Enter a valid academic level and order between 0 and 10000.');
      return;
    }
    void create('academic_levels', { name, code, sort_order: sortOrder },
      'Academic level saved.', () => {
        setLevelName(''); setLevelOrder('100');
      });
  }

  function submitSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = subjectName.trim();
    const code = codeFor(name);
    if (!chosenLevelId || name.length < 2 || code.length < 2) {
      setError('Choose an academic level and enter a valid subject name.');
      return;
    }
    void create('subjects', { academic_level_id: chosenLevelId, name, code },
      'Subject saved.', () => setSubjectName(''));
  }

  const subjectNameFor = (id: string) => subjects.find(item => item.id === id)?.name ?? 'Unknown subject';

  return (
    <div className="module-page academic-page">
      <div className="module-page-hero">
        <span className="module-page-icon"><School size={25}/></span>
        <div className="module-page-copy">
          <h1>Academic structure</h1>
          
        </div>
      </div>

      {notice && <p role="status" className="auth-feedback success">{notice}</p>}
      <ErrorMessage message={error}/>

      <div className="academic-top-actions">
        {loading&&<p role="status">Loading the course catalogue…</p>}
        <button type="button" className="user-outline-button" disabled={loading || Boolean(saving)}
          onClick={() => { void refresh(); }}><RefreshCw size={16}/> Refresh</button>
      </div>

       {loading ? (
        <section className="panel academic-pathway" role="status">Loading programmes, levels and subjects…</section>
      ) : activeProgrammes.length === 0 ? (
        <section className="panel academic-pathway">
          <h2>No active programmes yet</h2>
          <p>Open Catalogue management below to configure an approved DLI programme.</p>
        </section>
      ) : (
        <section className="panel academic-pathway" aria-label="Programme and subject explorer">
          <div className="academic-step">
            <div className="academic-step-title">
              <div><h2>Choose a programme</h2></div>
            </div>
            <div className="academic-choice-grid" role="group" aria-label="Select a DLI programme">
              {activeProgrammes.map(item => (
                <button key={item.id} type="button"
                  className={'academic-programme-choice' + (item.id === selectedProgramme?.id ? ' selected' : '')}
                  aria-pressed={item.id === selectedProgramme?.id}
                  onClick={() => { setViewProgramme(item.id); setViewLevel(''); }}>
                  <span className="academic-choice-icon"><School size={20}/></span>
                  <span className="academic-choice-copy"><strong>{item.name}</strong></span>
                  {item.id === selectedProgramme?.id && <CheckCircle2 size={19} className="academic-choice-check"/>}
                </button>
              ))}
            </div>
          </div>

          <div className="academic-step">
            <div className="academic-step-title">
              <div><h2>Choose an academic level</h2></div>
            </div>
            {offeredLevels.length === 0 ? (
              <p className="academic-empty">No academic levels are currently offered in this programme. Configure a course under Catalogue management.</p>
            ) : (
              <div className="academic-level-options" role="group" aria-label="Select an academic level">
                {offeredLevels.map(level => (
                  <button type="button" key={level.id}
                    className={'academic-level-choice' + (level.id === selectedLevel?.id ? ' selected' : '')}
                    aria-pressed={level.id === selectedLevel?.id}
                    onClick={() => setViewLevel(level.id)}>
                    {level.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="academic-step academic-step-last">
            <div className="academic-step-title">
              <div><h2>Catalogue subjects</h2></div>
            </div>
            {pathwayCourses.length > 0 ? (
              <div className="academic-subject-grid">
                {pathwayCourses.map(course => (
                  <div className="academic-subject-tile" key={course.id}>
                    <span className="academic-subject-icon"><BookOpen size={18}/></span>
                    <strong>{subjectNameFor(course.subject_id)}</strong>
                    <CheckCircle2 size={17} className="academic-subject-check" aria-label="Active in the catalogue"/>
                  </div>
                ))}
              </div>
            ) : (
              <p className="academic-empty">No active catalogue subjects for this selection. Check Catalogue management below.</p>
            )}
          </div>
        </section>
      )}

      <div className="academic-next-steps" aria-label="Where to go next">
        <Link to="/cohorts" className="academic-next-link">
          <span><strong>Create classes &amp; add subjects</strong></span>
          <ArrowRight size={18}/>
        </Link>
        <Link to="/classes" className="academic-next-link">
          <span><strong>Organise classes &amp; timetable</strong></span>
          <ArrowRight size={18}/>
        </Link>
        <Link to="/study" className="academic-next-link">
          <span><strong>Learning &amp; results</strong></span>
          <ArrowRight size={18}/>
        </Link>
      </div>

      <details className="academic-admin-drawer">
        <summary>
          <span className="academic-admin-summary-icon"><Settings2 size={20}/></span>
          <span><strong>Catalogue management</strong></span>
        </summary>
        <div className="academic-admin-content">
      <div className="academic-columns">
        <section className="panel academic-panel">
          <div className="panel-heading"><div>
            <h2>Programmes</h2>
          </div></div>
          {loading ? <p role="status" className="academic-empty">Loading programmes…</p> :
            <div className="academic-record-list">
              {programmes.map(item => <div className="academic-record" key={item.id}>
                <div className="academic-record-text">
                  <strong>{item.name}</strong>
                  {item.description&&<small>{item.description}</small>}
                </div>
                {canManageCatalogue&&<button type="button" className="user-outline-button" disabled={Boolean(saving)}
                  onClick={()=>editingRecord?.id===item.id?setEditingRecord(null):beginCatalogueEdit('programmes',item)}>
                  <Pencil size={14}/>{editingRecord?.id===item.id?'Close':'Edit'}
                </button>}
                <Badge active={item.is_active}/>
                {canManageCatalogue&&<ActionButton active={item.is_active} disabled={Boolean(saving)}
                  onClick={() => { void toggle('programmes', item, item.name); }}/>}
                {canDeleteCatalogue && <button type="button" className="user-outline-button user-danger"
                  disabled={Boolean(saving)} aria-label={`Permanently delete ${item.name}`}
                  onClick={() => { void deleteCatalogueRecord('programme', item.id, item.name); }}>
                  <Trash2 size={15}/> Delete permanently
                </button>}
                {canManageProgrammeFinance && <form className="academic-form academic-programme-finance" onSubmit={event => void saveProgrammeFinancialTerms(event, item)}>
                  <h3>Financial terms for {item.name}</h3>
                  <label htmlFor={`programme-student-monthly-${item.id}`}>Student monthly fee (₦)</label>
                  <input id={`programme-student-monthly-${item.id}`} type="number" min="0.01" max="100000000" step="0.01" required
                    value={programmeFinanceDrafts[item.id]?.studentMonthly ?? ''}
                    onChange={event => updateProgrammeFinanceDraft(item.id, 'studentMonthly', event.target.value)}/>
                  <label htmlFor={`programme-tutor-per-class-${item.id}`}>Compensation per class taught (₦)</label>
                  <input id={`programme-tutor-per-class-${item.id}`} type="number" min="0.01" max="100000000" step="0.01" required
                    value={programmeFinanceDrafts[item.id]?.perClass ?? ''}
                    onChange={event => updateProgrammeFinanceDraft(item.id, 'perClass', event.target.value)}/>
                  <label htmlFor={`programme-tutor-allowance-${item.id}`}>Monthly data allowance (₦)</label>
                  <input id={`programme-tutor-allowance-${item.id}`} type="number" min="0" max="100000000" step="0.01" required
                    value={programmeFinanceDrafts[item.id]?.allowance ?? ''}
                    onChange={event => updateProgrammeFinanceDraft(item.id, 'allowance', event.target.value)}/>
                  <label htmlFor={`programme-tutor-payout-day-${item.id}`}>Monthly tutor payout day</label>
                  <input id={`programme-tutor-payout-day-${item.id}`} type="number" min="1" max="31" step="1"
                    value={programmeFinanceDrafts[item.id]?.payoutDay ?? ''}
                    onChange={event => updateProgrammeFinanceDraft(item.id, 'payoutDay', event.target.value)}/>
                  <p className="academic-code-hint">Choose a day from 1 to 31. Short months use their last day. Changes apply to newly scheduled payouts.</p>
                  <button type="submit" className="academic-submit" disabled={Boolean(saving) || loading}>
                    <CheckCircle2 size={15}/>{saving === `terms-${item.id}` ? 'Saving financial terms…' : 'Save financial terms'}
                  </button>
                </form>}
                {editingRecord?.table==='programmes'&&editingRecord.id===item.id&&<form className="academic-form academic-inline-editor" onSubmit={saveCatalogueEdit}>
                  <label htmlFor={'programme-edit-name-'+item.id}>Programme name</label>
                  <input id={'programme-edit-name-'+item.id} required minLength={2} maxLength={160} value={editingRecord.name}
                    onChange={event=>setEditingRecord(current=>current?{...current,name:event.target.value}:current)}/>
                  <label htmlFor={'programme-edit-description-'+item.id}>Description</label>
                  <textarea id={'programme-edit-description-'+item.id} rows={2} maxLength={1000} value={editingRecord.description}
                    onChange={event=>setEditingRecord(current=>current?{...current,description:event.target.value}:current)}/>
                  <div className="user-modal-actions"><button type="button" className="user-outline-button" onClick={()=>setEditingRecord(null)}>Cancel</button>
                    <button type="submit" className="academic-submit" disabled={Boolean(saving)}><Save size={14}/> Save programme</button></div>
                </form>}
              </div>)}
              {programmes.length === 0 && <p className="academic-empty">No programmes recorded.</p>}
            </div>}
          {canManageCatalogue&&<form className="academic-form" onSubmit={submitProgramme}>
            <h3><Plus size={15}/> Add programme</h3>
            <label htmlFor="programme-name">Programme name</label>
            <input id="programme-name" required minLength={2} maxLength={160} value={programmeName}
              onChange={event=>setProgrammeName(event.target.value)} placeholder="Name approved by DLI"/>
            <label htmlFor="programme-description">Description (optional)</label>
            <textarea id="programme-description" maxLength={1000} rows={2}
              value={programmeDescription} onChange={event=>setProgrammeDescription(event.target.value)}/>
            <h4>Set this programme’s financial terms</h4>
            <label htmlFor="programme-student-monthly">Student monthly fee (₦)</label>
            <input id="programme-student-monthly" type="number" min="0.01" max="100000000" step="0.01" required
              value={newProgrammeFinance.studentMonthly}
              onChange={event=>setNewProgrammeFinance(current=>({...current,studentMonthly:event.target.value}))}/>
            <label htmlFor="programme-tutor-per-class">Tutor compensation per class taught (₦)</label>
            <input id="programme-tutor-per-class" type="number" min="0.01" max="100000000" step="0.01" required
              value={newProgrammeFinance.perClass}
              onChange={event=>setNewProgrammeFinance(current=>({...current,perClass:event.target.value}))}/>
            <label htmlFor="programme-tutor-allowance">Tutor monthly data allowance (₦)</label>
            <input id="programme-tutor-allowance" type="number" min="0" max="100000000" step="0.01" required
              value={newProgrammeFinance.allowance}
              onChange={event=>setNewProgrammeFinance(current=>({...current,allowance:event.target.value}))}/>
            <label htmlFor="programme-tutor-payout-day">Monthly tutor payout day</label>
            <input id="programme-tutor-payout-day" type="number" min="1" max="31" step="1" required
              value={newProgrammeFinance.payoutDay}
              onChange={event=>setNewProgrammeFinance(current=>({...current,payoutDay:event.target.value}))}/>
            <p className="academic-code-hint">Choose a day from 1 to 31. Short months use their last day.</p>
            <button type="submit" className="academic-submit" disabled={Boolean(saving) || loading}>
              <Plus size={15}/> {saving === 'programmes' ? 'Saving programme…' : 'Save programme'}
            </button>
          </form>}
        </section>

        <section className="panel academic-panel">
          <div className="panel-heading"><div>
            <h2>Academic levels</h2>
          </div></div>
          {loading ? <p role="status" className="academic-empty">Loading levels…</p> :
            <div className="academic-record-list">
              {levels.map(item => <div className="academic-record" key={item.id}>
                <div className="academic-record-text">
                  <strong>{item.name}</strong>
                </div>
                {canManageCatalogue&&<button type="button" className="user-outline-button" disabled={Boolean(saving)}
                  onClick={()=>editingRecord?.id===item.id?setEditingRecord(null):beginCatalogueEdit('academic_levels',item)}>
                  <Pencil size={14}/>{editingRecord?.id===item.id?'Close':'Edit'}
                </button>}
                <Badge active={item.is_active}/>
                {canManageCatalogue&&<ActionButton active={item.is_active} disabled={Boolean(saving)}
                  onClick={() => { void toggle('academic_levels', item, item.name); }}/>}
                {canDeleteCatalogue && <button type="button" className="user-outline-button user-danger"
                  disabled={Boolean(saving)} aria-label={`Permanently delete ${item.name}`}
                  onClick={() => { void deleteCatalogueRecord('academic_level', item.id, item.name); }}>
                  <Trash2 size={15}/> Delete permanently
                </button>}
                {editingRecord?.table==='academic_levels'&&editingRecord.id===item.id&&<form className="academic-form academic-inline-editor" onSubmit={saveCatalogueEdit}>
                  <label htmlFor={'level-edit-name-'+item.id}>Level name</label>
                  <input id={'level-edit-name-'+item.id} required minLength={2} maxLength={160} value={editingRecord.name}
                    onChange={event=>setEditingRecord(current=>current?{...current,name:event.target.value}:current)}/>
                  <label htmlFor={'level-edit-order-'+item.id}>Display order</label>
                  <input id={'level-edit-order-'+item.id} type="number" min={0} max={10000} required value={editingRecord.sortOrder}
                    onChange={event=>setEditingRecord(current=>current?{...current,sortOrder:event.target.value}:current)}/>
                  <div className="user-modal-actions"><button type="button" className="user-outline-button" onClick={()=>setEditingRecord(null)}>Cancel</button>
                    <button type="submit" className="academic-submit" disabled={Boolean(saving)}><Save size={14}/> Save level</button></div>
                </form>}
              </div>)}
              {levels.length === 0 && <p className="academic-empty">No levels recorded.</p>}
            </div>}
          {canManageCatalogue&&<form className="academic-form" onSubmit={submitLevel}>
            <h3><Plus size={15}/> Add academic level</h3>
            <label htmlFor="level-name">Level name</label>
            <input id="level-name" required minLength={2} maxLength={160} value={levelName}
              onChange={event=>setLevelName(event.target.value)} placeholder="New approved academic level"/>
            <label htmlFor="level-order">Display order</label>
            <input id="level-order" type="number" required min={0} max={10000}
              value={levelOrder} onChange={event=>setLevelOrder(event.target.value)}/>
            <button type="submit" className="academic-submit" disabled={Boolean(saving) || loading}>
              <Plus size={15}/> {saving === 'academic_levels' ? 'Saving level…' : 'Save academic level'}
            </button>
          </form>}
        </section>
      </div>

      <div className="academic-columns">
        <section className="panel academic-panel">
          <div className="panel-heading"><div>
            <h2>Subject catalogue</h2>
          </div></div>
          <label className="academic-filter" htmlFor="subjects-level">View subjects for</label>
          <select id="subjects-level" value={chosenLevelId} onChange={event => setChosenLevel(event.target.value)}>
            {levels.map(item => <option value={item.id} key={item.id}>{item.name}{item.is_active ? '' : ' (inactive)'}</option>)}
          </select>
          {loading ? <p role="status" className="academic-empty">Loading subjects…</p> :
            <div className="academic-record-list">
              {levelSubjects.map(item => <div className="academic-record" key={item.id}>
                <div className="academic-record-text">
                  <strong>{item.name}</strong>
                </div>
                <Badge active={item.is_active}/>
                {canManageCatalogue&&<button type="button" className="user-outline-button" disabled={Boolean(saving)}
                  onClick={()=>editingRecord?.id===item.id?setEditingRecord(null):beginCatalogueEdit('subjects',item)}>
                  <Pencil size={14}/>{editingRecord?.id===item.id?'Close':'Edit'}
                </button>}
                {canManageCatalogue&&<ActionButton active={item.is_active} disabled={Boolean(saving)}
                  onClick={() => { void toggle('subjects', item, item.name); }}/>
                }
                {canDeleteCatalogue && <button type="button" className="user-outline-button user-danger"
                  disabled={Boolean(saving)} aria-label={`Permanently delete ${item.name}`}
                  onClick={() => { void deleteCatalogueRecord('subject', item.id, item.name); }}>
                  <Trash2 size={15}/> Delete permanently
                </button>}
                {editingRecord?.table==='subjects'&&editingRecord.id===item.id&&<form className="academic-form academic-inline-editor" onSubmit={saveCatalogueEdit}>
                  <label htmlFor={'subject-edit-name-'+item.id}>Subject name</label>
                  <input id={'subject-edit-name-'+item.id} required minLength={2} maxLength={160} value={editingRecord.name}
                    onChange={event=>setEditingRecord(current=>current?{...current,name:event.target.value}:current)}/>
                  <div className="user-modal-actions"><button type="button" className="user-outline-button" onClick={()=>setEditingRecord(null)}>Cancel</button>
                    <button type="submit" className="academic-submit" disabled={Boolean(saving)}><Save size={14}/> Save subject</button></div>
                </form>}
              </div>)}
              {levelSubjects.length === 0 && <p className="academic-empty">No subjects for this level yet.</p>}
            </div>}
          {canManageCatalogue&&<form className="academic-form" onSubmit={submitSubject}>
            <h3><Plus size={15}/> Add subject to selected level</h3>
            <label htmlFor="subject-name">Subject name</label>
            <input id="subject-name" required minLength={2} maxLength={160}
              value={subjectName} onChange={event=>setSubjectName(event.target.value)}
              placeholder="Name approved by DLI"/>
            <button className="academic-submit" type="submit"
              disabled={Boolean(saving) || loading || !chosenLevelId}>
              <Plus size={15}/> {saving === 'subjects' ? 'Saving subject…' : 'Save subject'}
            </button>
          </form>}
        </section>

        <section className="panel academic-panel">
          <div className="panel-heading"><div>
            <h2>Programme subject links</h2>
          </div></div>
          <p className="academic-code-hint">These links are created automatically when you add a subject to a class. Use this view to review or deactivate an existing link.</p>
          <div className="academic-form academic-course-form">
            <label htmlFor="course-programme">Programme</label>
            <select id="course-programme" value={courseProgrammeId}
              onChange={event=>setCourseProgramme(event.target.value)}>
              {activeProgrammes.map(item=><option value={item.id} key={item.id}>{item.name}</option>)}
            </select>
            <label htmlFor="course-level">Academic level</label>
            <select id="course-level" value={courseLevelId}
              onChange={event=>setCourseLevel(event.target.value)}>
              {activeLevels.map(item=><option value={item.id} key={item.id}>{item.name}</option>)}
            </select>
          </div>
          <div className="academic-record-list academic-course-list">
            {courses.filter(item => item.programme_id === courseProgrammeId &&
              item.academic_level_id === courseLevelId).map(item => <div className="academic-record" key={item.id}>
              <div className="academic-record-text">
                <strong>{subjectNameFor(item.subject_id)}</strong>
              </div>
              <Badge active={item.is_active}/>
              {canManageCatalogue&&<ActionButton active={item.is_active} disabled={Boolean(saving)}
                onClick={() => { void toggle('courses', item, item.title); }}/>
              }
              {canDeleteCatalogue && <button type="button" className="user-outline-button user-danger"
                disabled={Boolean(saving)} aria-label={`Permanently delete ${item.title}`}
                onClick={() => { void deleteCatalogueRecord('course', item.id, item.title); }}>
                <Trash2 size={15}/> Delete permanently
              </button>}
            </div>)}
            {!loading && courses.length === 0 && (
              <p className="academic-empty">No programme subject links exist yet. Add a subject to a class to create the first link.</p>
            )}
          </div>
        </section>
      </div>
        </div>
      </details>
    </div>
  );
}
