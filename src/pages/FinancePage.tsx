import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import InstitutionalBankDetails from '../components/InstitutionalBankDetails';
import { supabase } from '../lib/supabase';
import PrivateClassesPage from './PrivateClassesPage';
import TutorPayrollPage from './TutorPayrollPage';
import './AcademicSetupPage.css';
import './FinancePage.css';

const financeSummaries = [
  { table: 'dli_enrollment_requests', field: 'status', status: 'submitted', label: 'Enrolments awaiting payment review', to: '/finance?tab=plans' },
  { table: 'private_student_fees', field: 'payment_status', status: 'submitted', label: 'Tuition receipts awaiting review' },
  { table: 'dli_manual_tutor_payments', label: 'Recorded tutor transfers', to: '/finance?tab=payroll' },
] as const;

function AdminFinanceSummary({ revision }: { revision: number }) {
  const [counts, setCounts] = useState<(number | null)[] | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setCounts(financeSummaries.map(() => null));
      return;
    }
    let active = true;
    void Promise.all(financeSummaries.map(async item => {
      let query = client.from(item.table).select('id', { count: 'exact', head: true });
      if ('field' in item) query = query.eq(item.field, item.status);
      const { count, error } = await query;
      if (error) console.error('Unable to load finance summary', error);
      return error ? null : count;
    })).then(result => { if (active) setCounts(result); });
    return () => { active = false; };
  }, [revision]);

  return <section className="panel" aria-labelledby="finance-summary-title">
    <h2 id="finance-summary-title">Payment activity</h2>
    <ul className="finance-summary">
      {financeSummaries.map((item, index) => {
        const content = <>
          <strong>{counts === null ? '…' : counts[index]?.toLocaleString('en-NG') ?? 'Unavailable'}</strong>
          <span>{item.label}</span>
        </>;
        return <li key={item.table}>{'to' in item
          ? <Link to={item.to}>{content}</Link>
          : <div>{content}</div>}</li>;
      })}
    </ul>
  </section>;
}

export default function FinancePage() {
  const { account } = useAuth();
  const [revision, setRevision] = useState(0);
  const isStudent = account?.role === 'student';
  const isTutor = account?.role === 'tutor';
  const isAssistant = account?.role === 'assistant_admin';

  if (isTutor) return <TutorPayrollPage />;
  if (isStudent) return <div className="module-page finance-page">
    <section className="panel">
      <h2>My plan and payments</h2>
      <div className="finance-links">
        <Link className="user-outline-button" to="/finance?tab=plans">My programmes and enrolments</Link>
      </div>
    </section>
    {account.hasStudentAccess && <div id="tuition"><PrivateClassesPage billingOnly embedded /></div>}
  </div>;
  if (isAssistant) return <div className="module-page finance-page">
    <section className="panel">
      <h2>Student enrolments</h2>
      <p>Finance Admins review programme payments and receipts.</p>
    </section>
  </div>;
  if (account?.role !== 'owner' && account?.role !== 'admin') return null;

  return <div className="module-page finance-page" data-dli-tour="finance">
    <InstitutionalBankDetails />
    <AdminFinanceSummary revision={revision} />
    <section className="panel" aria-labelledby="programme-finance-terms">
      <h2 id="programme-finance-terms">Programme financial terms</h2>
      <Link to="/academics?tab=setup" className="user-outline-button">Open Academic Setup</Link>
    </section>
    <section className="finance-tuition" aria-labelledby="assigned-tuition-title">
      <h2 id="assigned-tuition-title">Programme tuition</h2>
      <PrivateClassesPage billingOnly embedded onPaymentReviewed={() => setRevision(current => current + 1)} />
    </section>
  </div>;
}
