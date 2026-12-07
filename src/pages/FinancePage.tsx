import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {  Clock3, Plus, RefreshCw, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { supabase } from '../lib/supabase';
import './AcademicSetupPage.css';
import TutorPayrollPage from './TutorPayrollPage';
import './FinancePage.css';

type ProposalType =
  | 'fee_structure'
  | 'manual_transfer_process'
  | 'receipt_design'
  | 'reconciliation_process'
  | 'compensation_rule'
  | 'currency_policy'
  | 'other';
type Currency = '' | 'NGN' | 'USD';

type Proposal = {
  id: string;
  proposal_type: ProposalType;
  title: string;
  rationale: string;
  proposed_amount: string | number | null;
  currency: 'NGN' | 'USD' | null;
  status: 'pending_approval';
  created_at: string;
};

const PROPOSAL_TYPES: {value: ProposalType; label: string}[] = [
  { value: 'fee_structure', label: 'Fee structure (proposal only)' },
  { value: 'manual_transfer_process', label: 'Manual bank-transfer process' },
  { value: 'reconciliation_process', label: 'Reconciliation procedure' },
  { value: 'receipt_design', label: 'Receipt design and requirements' },
  { value: 'compensation_rule', label: 'Tutor compensation concept' },
  { value: 'currency_policy', label: 'Currency-handling policy' },
  { value: 'other', label: 'Other finance governance item' },
];
const FINANCE_ROLES = new Set(['owner', 'admin']);
type FinanceRate={audience_role:'student'|'tutor';plan_label:string|null;student_monthly_ngn:number|string|null;tutor_per_class_ngn:number|string|null;tutor_data_allowance_monthly_ngn:number|string|null};
const WAT = new Intl.DateTimeFormat('en-NG', {
  timeZone: 'Africa/Lagos', month: 'short', day: 'numeric',
  year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true,
});
function timestamp(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : WAT.format(date) + ' WAT';
}
function proposalName(type: ProposalType): string {
  return PROPOSAL_TYPES.find(item => item.value === type)?.label ?? 'Finance proposal';
}

export default function FinancePage() {
  const { account } = useAuth();
  const canPropose = Boolean(account && FINANCE_ROLES.has(account.role));
  const isStudent=account?.role==='student';
  const isTutor=account?.role==='tutor';
  const isAssistant=account?.role==='assistant_admin';
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [rates,setRates]=useState<FinanceRate[]>([]);
  const [category, setCategory] = useState<ProposalType>('fee_structure');
  const [title, setTitle] = useState('');
  const [rationale, setRationale] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!supabase||!canPropose) {
      setProposals([]);setRates([]);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    const [proposalsResult,ratesResult] = await Promise.all([
      supabase.from('finance_policy_proposals')
        .select('id,proposal_type,title,rationale,proposed_amount,currency,status,created_at')
        .order('created_at', { ascending: false }),
      supabase.from('dli_current_finance_rates')
        .select('audience_role,plan_label,student_monthly_ngn,tutor_per_class_ngn,tutor_data_allowance_monthly_ngn')
        .order('audience_role'),
    ]);
    if (proposalsResult.error||ratesResult.error) {
      setError('Finance proposals could not be loaded. Check your current role and refresh.');
    } else {
      setProposals((proposalsResult.data ?? []) as Proposal[]);
      setRates((ratesResult.data??[]) as FinanceRate[]);
      setError(null);
    }
    setLoading(false);
  }, [canPropose]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function createProposal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || saving || !canPropose) return;
    const cleanTitle = title.trim();
    const cleanRationale = rationale.trim();
    const cleanAmount = amount.trim();
    if (cleanTitle.length < 3 || cleanTitle.length > 180 ||
        cleanRationale.length < 10 || cleanRationale.length > 5000) {
      setError('Enter a descriptive title and at least 10 characters of context.');
      return;
    }
    // Keep monetary input as decimal text. Never use JS floating-point sums
    // or a client-derived exchange rate for a finance record.
    if (cleanAmount && (!/^\d{1,16}(?:\.\d{1,2})?$/.test(cleanAmount) || !currency)) {
      setError('Enter a non-negative amount with at most two decimal places, and select NGN or USD.');
      return;
    }
    if (!cleanAmount && currency) {
      setError('Select a currency only when proposing an amount.');
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);
    const { error: writeError } = await supabase.from('finance_policy_proposals')
      .insert({
        proposal_type: category,
        title: cleanTitle,
        rationale: cleanRationale,
        proposed_amount: cleanAmount || null,
        currency: cleanAmount ? currency : null,
      });
    if (writeError) {
      setError('The proposal could not be saved. Check your active finance role and the entered values.');
    } else {
      setCategory('fee_structure');
      setTitle('');
      setRationale('');
      setAmount('');
      setCurrency('');
      setNotice('Proposal recorded as Pending Approval. No fee or payment function was activated.');
      await refresh();
    }
    setSaving(false);
  }

  if(isStudent)return <div className="module-page finance-page">
    <div className="module-page-hero"><span className="module-page-icon"><Wallet size={25}/></span><div className="module-page-copy"><h1>My plan and payments</h1></div></div>
    <section className="panel"><h2>Student finance</h2><p>Your plan fee, payment status and transfer instructions are shown with your own application.</p>
      <Link className="user-outline-button" to="/finance?tab=plans">Open my plan and payment status</Link></section>
  </div>;
  if(isTutor)return <TutorPayrollPage/>;
  if(isAssistant)return <div className="module-page finance-page">
    <div className="module-page-hero"><span className="module-page-icon"><Wallet size={25}/></span><div className="module-page-copy"><h1>Student payment review</h1></div></div>
    <section className="panel"><h2>Assigned payment reviews</h2><p>Review student applications and submitted receipts within your permission.</p>
      <Link className="user-outline-button" to="/finance?tab=plans">Open student payment review</Link></section>
  </div>;

  return <div className="module-page finance-page">
    <div data-dli-tour="finance" className="module-page-hero">
      <span className="module-page-icon"><Wallet size={25}/></span>
      <div className="module-page-copy">
        <h1>Finance management</h1>
        
      </div>

    </div>

    

    {error && <p role="alert" className="auth-feedback error">{error}</p>}
    {notice && <p role="status" className="auth-feedback success">{notice}</p>}

    <div className="finance-summary">
      <div className="finance-summary-card">
        <Clock3 size={20}/>
        <strong>{proposals.length}</strong>
        <span>Pending proposals</span>
      </div>
    </div>

    <div className="academic-top-actions">
      {loading&&<p role="status">Loading restricted finance proposals…</p>}
      <button type="button" className="user-outline-button" disabled={loading || saving}
        onClick={() => { void refresh(); }}><RefreshCw size={15}/> Refresh</button>
    </div>

    <section className="panel" aria-labelledby="dli-online-current-programme">
      <div className="panel-heading"><div>
        <h2 id="dli-online-current-programme">Approved current finance terms</h2>
        <p>Rates supplied by the role-scoped finance policy table</p>
      </div></div>
      {rates.map(rate=><p key={rate.audience_role}>{rate.audience_role==='student'
        ?<><strong>Student:</strong> {rate.plan_label} — ₦{Number(rate.student_monthly_ngn).toLocaleString('en-NG')} per month.</>
        :<><strong>Tutor:</strong> ₦{Number(rate.tutor_per_class_ngn).toLocaleString('en-NG')} per class taught plus ₦{Number(rate.tutor_data_allowance_monthly_ngn).toLocaleString('en-NG')} monthly data allowance.</>}</p>)}
      <p>The historical group and private plan records are retained as unverified reference data. They do not set current fees or tutor compensation. Class-count definitions and payout timing have not been set here; the platform does not calculate upcoming tutor payouts.</p>
      {!rates.length&&!loading&&<p role="status">Current finance terms could not be loaded.</p>}
    </section>

    {canPropose && <section className="panel finance-proposal-editor">
      <div className="panel-heading"><div>
        <h2>Submit a pending proposal</h2>
      </div></div>
      <form className="academic-form finance-proposal-form"
        onSubmit={event => { void createProposal(event); }}>
        <label htmlFor="g1-category">Policy area</label>
        <select id="g1-category" value={category}
          onChange={event => setCategory(event.target.value as ProposalType)}>
          {PROPOSAL_TYPES.map(type => <option key={type.value} value={type.value}>{type.label}</option>)}
        </select>
        <label htmlFor="g1-title">Working title</label>
        <input id="g1-title" required minLength={3} maxLength={180}
          value={title} onChange={event => setTitle(event.target.value)}
          placeholder="Name the proposed policy for review"/>
        <label htmlFor="g1-rationale">Reason and proposed approach</label>
        <textarea id="g1-rationale" rows={5} required minLength={10} maxLength={5000}
          value={rationale} onChange={event => setRationale(event.target.value)}
          placeholder="Describe what the Founder should review, without entering private bank/card information"/>
        <div className="finance-proposal-pair">
          <label htmlFor="g1-amount">Proposed amount (optional; not charged)
            <input id="g1-amount" inputMode="decimal" value={amount}
              onChange={event => setAmount(event.target.value)} placeholder="0.00"/>
          </label>
          <label htmlFor="g1-currency">Currency, if amount entered
            <select id="g1-currency" value={currency}
              onChange={event => setCurrency(event.target.value as Currency)}>
              <option value="">Not specified</option>
              <option value="NGN">NGN — Nigerian naira</option>
              <option value="USD">USD — US dollar</option>
            </select>
          </label>
        </div>
        <p className="academic-code-hint">Do not include payment credentials or private financial information. Proposals cannot collect funds. To make changes, create a new proposal.</p>
        <button type="submit" className="academic-submit"
          disabled={loading || saving}>
          <Plus size={16}/>{saving ? 'Saving pending proposal…' : 'Save pending proposal'}
        </button>
      </form>
    </section>}

    <section className="panel finance-review-list">
      <div className="panel-heading"><div>
        <h2>Pending finance policies</h2>
        <p className="user-caption">These proposals do not authorise a charge or bank transfer. Review notes are recorded separately in <Link to="/finance/reviews">Finance review</Link>.</p>
      </div></div>
      {!loading && proposals.length === 0 && <p className="academic-empty">
        No general finance-policy proposals have been submitted yet. Individual private-class fee assignments and manual transfer verification are managed separately.
      </p>}
      <div className="finance-proposals">
        {proposals.map(proposal => <article className="finance-proposal" key={proposal.id}>
          <div className="finance-proposal-head">
            <div><h3>{proposal.title}</h3>
              <p>{proposalName(proposal.proposal_type)} · {timestamp(proposal.created_at)}</p>
            </div>
            <span className="finance-pending-label"><Clock3 size={13}/> Pending Approval</span>
          </div>
          <p className="finance-proposal-rationale">{proposal.rationale}</p>
          {proposal.proposed_amount !== null && proposal.currency &&
            <p className="finance-proposed-value">
              Proposed only: {proposal.currency} {String(proposal.proposed_amount)}
              <small> Not payable or effective</small>
            </p>}
        </article>)}
      </div>
    </section>
    
  </div>;
}
