import { useEffect, useState, type FormEvent } from 'react';
import { UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import InviteUserPage from '../auth/InviteUserPage';
import { confirmAction } from '../components/ConfirmationDialogService';
import { supabase } from '../lib/supabase';

type Student = { id: string; full_name: string; email: string };
type Programme = { id: string; name: string; fee: number | string };
const tuition = new Intl.NumberFormat('en-NG', { style:'currency', currency:'NGN' });

export default function ManualStudentEnrolment({ students, onAssigned }: {
  students: Student[]; onAssigned: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [invited, setInvited] = useState<Student | null>(null);
  const [studentId, setStudentId] = useState('');
  const [programmeId, setProgrammeId] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!open || !supabase) return;
    const client = supabase;
    let active = true;
    setLoading(true);
    void (async () => {
      try {
        const [catalogue, terms] = await Promise.all([
          client.from('programmes').select('id,name').eq('is_active',true)
            .neq('code','dli-scholars-club').order('name'),
          client.from('dli_program_tutor_compensation').select('programme_id,student_monthly_ngn'),
        ]);
        if (!active) return;
        if (catalogue.error || terms.error) throw catalogue.error ?? terms.error;
        const fees = new Map((terms.data ?? []).map(row => [row.programme_id, row.student_monthly_ngn]));
        setProgrammes((catalogue.data ?? []).flatMap(programme => {
          const fee = fees.get(programme.id);
          return Number(fee) > 0 ? [{...programme, fee}] : [];
        }));
      } catch (cause) {
        console.error('Manual enrolment programme list failed', cause);
        if (active) setError('Programmes could not be loaded. Close this section and try again.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [open]);

  async function pickInvited(email: string) {
    if (!supabase) return;
    try {
      const result = await supabase.from('authorised_users').select('id,full_name,email')
        .eq('role','student').eq('email',email).maybeSingle();
      if (result.error || !result.data) throw result.error ?? new Error('Invited student is unavailable');
      setInvited(result.data);
      setStudentId(result.data.id);
      onAssigned();
    } catch (cause) {
      console.error('Invited student could not be selected', cause);
      setError('The invitation is ready. Refresh the student records before assigning a programme.');
    }
  }

  const choices = invited && !students.some(s => s.id === invited.id) ? [invited, ...students] : students;
  async function assign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || saving || loading) return;
    const student = choices.find(s => s.id === studentId);
    const programme = programmes.find(p => p.id === programmeId);
    if (!student || !programme) return;
    if (!await confirmAction(`Confirm the offline enrolment for ${student.full_name} in ${programme.name}?`)) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const result = await supabase.rpc('dli_admin_enrol_student', {
        p_registry: student.id, p_programme: programme.id,
      });
      if (result.error || result.data !== true) throw result.error ?? new Error('Enrolment was not confirmed');
      setNotice(`${student.full_name} is enrolled in ${programme.name}. The programme tuition is in Finance Overview.`);
      onAssigned();
    } catch (cause) {
      console.error('Manual programme enrolment failed', cause);
      setError('Could not enrol the student. Check the programme’s financial terms, the student account and any existing transfer application.');
    } finally {
      setSaving(false);
    }
  }

  return <section id="manual-student-onboarding" className="panel">
    <button type="button" className="user-outline-button" aria-expanded={open}
      aria-controls="manual-student-form" onClick={() => setOpen(current => !current)}>
      <UserPlus size={16}/> Add Student Manually
    </button>
    {open && <div id="manual-student-form">
      <h2>Manual student enrolment</h2>
      <p>Generate a secure invitation for a new student, or choose an existing student to record an offline enrolment.</p>
      {error && <p className="auth-feedback error" role="alert">{error}</p>}
      {notice && <p className="auth-feedback success" role="status">{notice}</p>}
      <details>
        <summary>Create a student invitation</summary>
        <InviteUserPage embedded allowedRoles={['student']} onCreated={result => { void pickInvited(result.email); }}/>
      </details>
      <form className="auth-form" onSubmit={event => void assign(event)}>
        <label htmlFor="manual-enrolment-student">Student</label>
        <select id="manual-enrolment-student" required value={studentId}
          onChange={event => setStudentId(event.target.value)}>
          <option value="">Select a student</option>
          {choices.map(s => <option key={s.id} value={s.id}>{s.full_name} ({s.email})</option>)}
        </select>
        <label htmlFor="manual-enrolment-programme">Programme</label>
        <select id="manual-enrolment-programme" required value={programmeId}
          onChange={event => setProgrammeId(event.target.value)}>
          <option value="">{loading ? 'Loading programmes…' : 'Select a programme'}</option>
          {programmes.map(p => <option key={p.id} value={p.id}>{p.name} · {tuition.format(Number(p.fee))} per month</option>)}
        </select>
        {!loading && programmes.length===0 && <p>Set the programme’s monthly tuition in <Link to="/finance?tab=overview#programme-tuition-title">Finance Overview</Link> before enrolling the student.</p>}
        <button type="submit" className="academic-submit" disabled={saving || loading || !studentId || !programmeId}>
          {saving ? 'Recording enrolment…' : 'Confirm offline enrolment'}
        </button>
      </form>
    </div>}
  </section>;
}
