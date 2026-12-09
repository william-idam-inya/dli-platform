import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, Download, RefreshCw, Upload, Wallet } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { confirmAction } from '../components/ConfirmationDialogService';
import { supabase } from '../lib/supabase';
import './AcademicSetupPage.css';
import './TutorPayrollPage.css';
import '../components/TutorPayoutWorkflow.css';

type ProgrammeCompensation = {
  programme_id: string;
  programme_name: string;
  tutor_per_class_ngn: number | string | null;
  tutor_data_allowance_monthly_ngn: number | string | null;
  assignment_status: 'Terms configured' | 'Awaiting payout schedule' | 'Awaiting programme terms';
};

type Cycle = {
  id: string;
  tutor_id: string;
  tutor_name: string;
  programme_id: string;
  programme_name: string;
  scheduled_on: string;
  verified_classes: number | null;
  expected_amount_ngn: number | string | null;
};

type Payment = {
  id: string;
  tutor_id: string;
  amount_ngn: number | string;
  paid_on: string;
  transfer_reference: string;
  receipt_path: string;
  status: 'awaiting_tutor' | 'confirmed' | 'disputed';
  tutor_note: string;
  payout_cycle_id?: string | null;
};

type Tutor = { auth_user_id: string; full_name: string };
type Bank = { tutor_id: string; bank_name: string; account_name: string; account_number: string };
type Row =
  | { cycle: Cycle; payment: Payment | undefined; legacy: false; sortDate: string }
  | { cycle?: never; payment: Payment; legacy: boolean; sortDate: string };

const paymentColumns = 'id,tutor_id,amount_ngn,paid_on,transfer_reference,receipt_path,status,tutor_note';
const cycleColumns = 'id,tutor_id,tutor_name,programme_id,programme_name,scheduled_on,verified_classes,expected_amount_ngn';
const money = (value: number | string) => new Intl.NumberFormat('en-NG', {
  style: 'currency', currency: 'NGN', maximumFractionDigits: 2,
}).format(Number(value));
const dateLabel = (value: string) => new Intl.DateTimeFormat('en-NG', {
  timeZone: 'Africa/Lagos', dateStyle: 'medium',
}).format(new Date(value + 'T12:00:00+01:00'));

function todayInLagos() {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts();
  const part = (name: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === name)?.value;
  return [part('year'), part('month'), part('day')].join('-');
}

function monthAfter(value: string) {
  const [year, month] = value.split('-').map(Number);
  return new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
}

function payoutStatus(row: Row, today: string) {
  if (row.payment || !row.cycle) return { label: 'Approved · Paid', tone: 'paid' };
  if (Number(row.cycle.expected_amount_ngn) === 0 && row.cycle.verified_classes !== null) {
    return { label: 'No payment due', tone: 'scheduled' };
  }
  const date = row.cycle.scheduled_on;
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 86400000);
  if (date.slice(0, 7) < today.slice(0, 7)) return { label: 'Unpaid · Previous month', tone: 'overdue' };
  if (days >= 1 && days <= 3) return { label: 'Upcoming', tone: 'upcoming' };
  if (days === 0) return { label: 'Due today', tone: 'due' };
  if (days >= -3 && days < 0) return { label: 'Recently overdue', tone: 'due' };
  if (days < 0) return { label: 'Overdue', tone: 'overdue' };
  return { label: 'Scheduled', tone: 'scheduled' };
}

const acknowledgement: Record<Payment['status'], string> = {
  awaiting_tutor: 'Waiting for tutor confirmation',
  confirmed: 'Tutor confirmed receipt',
  disputed: 'Tutor disputed receipt',
};

function receiptExtension(file: File) {
  if (file.type === 'application/pdf') return 'pdf';
  if (file.type === 'image/png') return 'png';
  if (file.type === 'image/jpeg') return 'jpg';
  return null;
}

export default function TutorPayrollPage() {
  const { account, authUserId } = useAuth();
  const isTutor = account?.role === 'tutor';
  const canManage = account?.role === 'owner' || account?.role === 'admin';
  const canView = Boolean(isTutor || canManage);
  const userId = authUserId;
  const today = todayInLagos();
  const [month, setMonth] = useState(() => todayInLagos().slice(0, 7));
  const [programmeCompensation, setProgrammeCompensation] = useState<ProgrammeCompensation[]>([]);
  const [nextDates, setNextDates] = useState<Record<string, string>>({});
  const [rows, setRows] = useState<Row[]>([]);
  const [tutors, setTutors] = useState<Tutor[]>([]);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [classDrafts, setClassDrafts] = useState<Record<string, string>>({});
  const [transferCycleId, setTransferCycleId] = useState('');
  const [paidOn, setPaidOn] = useState('');
  const [reference, setReference] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const latestRefresh = useRef(0);
  const transferHeading = useRef<HTMLHeadingElement>(null);

  const refresh = useCallback(async (showLoading = true) => {
    const request = ++latestRefresh.current;
    if (!supabase || !userId || !canView) {
      setProgrammeCompensation([]); setRows([]); setLoading(false);
      return;
    }
    if (showLoading) setLoading(true);
    const start = month + '-01';
    const end = monthAfter(month);
    const db = supabase;

    try {
      // PostgREST limits a single response. Walk the selected month in stable
      // pages so a large staff payroll never silently drops later rows.
      const readPages = async <T,>(getPage: (from: number, to: number) => PromiseLike<{
        data: T[] | null; error: unknown;
      }>) => {
        const items: T[] = [];
        for (let from = 0; ; from += 500) {
          const page = await getPage(from, from + 499);
          if (page.error) throw page.error;
          items.push(...(page.data ?? []));
          if ((page.data?.length ?? 0) < 500) return items;
        }
      };

      const [programmeResult, upcoming, cycles, earlier, legacy, tutorResult, bankResult] = await Promise.all([
        isTutor ? db.rpc('dli_my_program_tutor_compensation')
          : Promise.resolve({ data: [] as ProgrammeCompensation[], error: null }),
        isTutor ? db.from('dli_programme_payroll_cycles').select('programme_id,scheduled_on,dli_manual_tutor_payments(id)')
          .is('cancelled_at', null).gte('scheduled_on', today).order('scheduled_on')
          : Promise.resolve({ data: [], error: null }),
        readPages<Cycle>((from, to) => db.from('dli_programme_payroll_cycles').select(cycleColumns)
          .eq('payout_month', start).is('cancelled_at', null).order('scheduled_on', { ascending: false })
          .order('id').range(from, to)),
        readPages<Payment>((from, to) => db.from('dli_manual_tutor_payments').select(paymentColumns)
          .is('payout_cycle_id', null).gte('paid_on', start).lt('paid_on', end).order('paid_on', { ascending: false })
          .order('id').range(from, to)),
        readPages<Payment>((from, to) => db.from('dli_tutor_payout_proofs').select(paymentColumns)
          .gte('paid_on', start).lt('paid_on', end).order('paid_on', { ascending: false }).order('id').range(from, to)),
        canManage ? db.from('authorised_users').select('auth_user_id,full_name').eq('role', 'tutor')
          : Promise.resolve({ data: [] as Tutor[], error: null }),
        canManage ? db.from('dli_tutor_bank_accounts').select('tutor_id,bank_name,account_name,account_number')
          : Promise.resolve({ data: [] as Bank[], error: null }),
      ]);

      if (programmeResult.error || upcoming.error || tutorResult.error || bankResult.error) {
        throw programmeResult.error ?? upcoming.error ?? tutorResult.error ?? bankResult.error;
      }
      const linked: Payment[] = [];
      const cycleIds = cycles.map(cycle => cycle.id);
      for (let offset = 0; offset < cycleIds.length; offset += 75) {
        const result = await db.from('dli_manual_tutor_payments')
          .select(paymentColumns + ',payout_cycle_id').in('payout_cycle_id', cycleIds.slice(offset, offset + 75));
        if (result.error) throw result.error;
        linked.push(...(result.data as unknown as Payment[] ?? []));
      }
      if (request !== latestRefresh.current) return;
      const paymentsByCycle = new Map(linked.map(payment => [payment.payout_cycle_id, payment]));
      const dates: Record<string, string> = {};
      for (const record of upcoming.data ?? []) {
        const completed = record.dli_manual_tutor_payments;
        if (Array.isArray(completed) ? completed.length > 0 : completed != null) continue;
        dates[record.programme_id] ??= record.scheduled_on;
      }
      const displayRows: Row[] = [
        ...cycles.map(cycle => {
          const payment = paymentsByCycle.get(cycle.id);
          return { cycle, payment, legacy: false as const, sortDate: payment?.paid_on ?? cycle.scheduled_on };
        }),
        ...earlier.map(payment => ({ payment, legacy: false, sortDate: payment.paid_on })),
        ...legacy.map(payment => ({ payment, legacy: true, sortDate: payment.paid_on })),
      ];
      setRows(displayRows.sort((a, b) => b.sortDate.localeCompare(a.sortDate)));
      setProgrammeCompensation((programmeResult.data ?? []) as ProgrammeCompensation[]);
      setNextDates(dates);
      setTutors((tutorResult.data ?? []) as Tutor[]);
      setBanks((bankResult.data ?? []) as Bank[]);
      setError(null);
    } catch (failure) {
      console.error('Tutor payroll refresh failed', failure);
      if (request === latestRefresh.current) setError('Tutor payroll is temporarily unavailable. Try refreshing.');
    } finally {
      if (request === latestRefresh.current) setLoading(false);
    }
  }, [userId, canView, isTutor, canManage, month, today]);

  useEffect(() => {
    void refresh();
    return () => { latestRefresh.current += 1; };
  }, [refresh]);

  useEffect(() => {
    if (!supabase || !userId || !canView) return;
    const db = supabase;
    const filter = isTutor ? { filter: 'tutor_id=eq.' + userId } : {};
    const refreshQuietly = () => { void refresh(false); };
    const channel = db.channel('programme-payroll-' + userId + '-' + crypto.randomUUID())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dli_programme_payroll_cycles', ...filter }, refreshQuietly)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dli_manual_tutor_payments', ...filter }, refreshQuietly)
      .subscribe();
    window.addEventListener('focus', refreshQuietly);
    return () => {
      window.removeEventListener('focus', refreshQuietly);
      void db.removeChannel(channel);
    };
  }, [userId, canView, isTutor, refresh]);

  useEffect(() => {
    if (transferCycleId) transferHeading.current?.focus();
  }, [transferCycleId]);

  const transferCycle = rows.find(row => row.cycle?.id === transferCycleId && !row.payment)?.cycle;
  const selectedBank = banks.find(bank => bank.tutor_id === transferCycle?.tutor_id);
  const tutorName = (id: string) => tutors.find(tutor => tutor.auth_user_id === id)?.full_name ?? 'Tutor';

  async function verifyClasses(cycle: Cycle) {
    if (!supabase || !canManage || busy) return;
    const value = classDrafts[cycle.id] ?? '';
    const count = Number(value);
    if (!/^\d+$/.test(value) || count > 10000) {
      setError('Enter the verified number of classes taught in this payout period.');
      return;
    }
    setBusy(true); setError(null); setNotice(null);
    try {
      const result = await supabase.rpc('dli_set_verified_tutor_classes', { p_cycle: cycle.id, p_classes: count });
      if (result.error || result.data !== true) throw result.error ?? new Error('Verification not saved');
      setClassDrafts(current => Object.fromEntries(Object.entries(current).filter(([id]) => id !== cycle.id)));
      await refresh(false);
      setNotice('Classes verified. The payout amount has been calculated.');
    } catch (failure) {
      console.error('Tutor class verification failed', failure);
      setError('The class count could not be saved. Check the amount and refresh payroll before trying again.');
    } finally { setBusy(false); }
  }

  function closeTransfer() {
    setTransferCycleId(''); setPaidOn(''); setReference(''); setFile(null);
  }

  async function recordTransfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !canManage || !transferCycle || !selectedBank || !userId || busy) return;
    const amount = transferCycle.expected_amount_ngn;
    const cleanReference = reference.trim();
    const extension = file && receiptExtension(file);
    if (!amount || Number(amount) <= 0 || !paidOn || paidOn > today ||
        cleanReference.length < 6 || cleanReference.length > 120 ||
        !file || !extension || file.size <= 0 || file.size > 5 * 1024 * 1024) {
      setError('Enter the actual transfer date and reference, and attach a PDF, PNG or JPEG receipt up to 5 MB.');
      return;
    }
    if (!await confirmAction('Confirm that you have already completed this manual bank transfer. This records the receipt and does not send money.')) return;
    setBusy(true); setError(null); setNotice(null);
    const db = supabase;
    const id = crypto.randomUUID();
    const path = [id, transferCycle.tutor_id, crypto.randomUUID() + '.' + extension].join('/');
    let uploaded = false;

    try {
      const upload = await db.storage.from('dli-tutor-payout-proofs').upload(path, file, { contentType: file.type, upsert: false });
      if (upload.error) throw upload.error;
      uploaded = true;
      const saved = await db.from('dli_manual_tutor_payments').insert({
        id, tutor_id: transferCycle.tutor_id, payout_cycle_id: transferCycle.id, amount_ngn: amount,
        paid_on: paidOn, transfer_reference: cleanReference, receipt_path: path,
        bank_name: selectedBank.bank_name, account_name: selectedBank.account_name,
        account_number: selectedBank.account_number, submitted_by: userId, status: 'awaiting_tutor',
      }).select('id').maybeSingle();
      if (saved.error || !saved.data) throw saved.error ?? new Error('Payment not saved');
      closeTransfer();
      await refresh(false);
      setNotice('Transfer approved and marked paid. The tutor can now view the receipt.');
    } catch (failure) {
      console.error('Tutor transfer record failed', failure);
      if (uploaded) {
        // Storage RLS only permits deleting an unlinked receipt. An ambiguous
        // network response cannot remove proof from a committed transfer.
        const cleanup = await db.storage.from('dli-tutor-payout-proofs').remove([path]).catch(() => undefined);
        if (cleanup?.error) console.error('Unattached tutor receipt cleanup failed', cleanup.error);
      }
      setError('The transfer record could not be confirmed. Refresh payroll and check the transfer before trying again.');
    } finally { setBusy(false); }
  }

  async function respond(payment: Payment, confirm: boolean, legacy: boolean) {
    if (!supabase || !isTutor || busy) return;
    const note = (notes[payment.id] ?? '').trim();
    if (!confirm && note.length < 5) {
      setError('Enter a short reason for disputing this transfer.');
      return;
    }
    if (!await confirmAction(confirm ? 'Confirm that this transfer reached your bank account?' : 'Submit this transfer dispute for DLI review?')) return;
    setBusy(true); setError(null); setNotice(null);
    try {
      const result = legacy
        ? await supabase.rpc('dli_tutor_acknowledge_payout', { p_payout: payment.id, p_confirm: confirm, p_note: note })
        : await supabase.rpc('dli_tutor_acknowledge_manual_payment', { p_payment: payment.id, p_confirm: confirm, p_note: note });
      if (result.error || result.data !== true) throw result.error ?? new Error('Payment response not saved');
      await refresh(false);
      setNotice(confirm ? 'Transfer receipt confirmed.' : 'Transfer disputed and sent for review.');
    } catch (failure) {
      console.error('Tutor transfer response failed', failure);
      setError('Your response could not be confirmed. Refresh payroll before trying again.');
    } finally { setBusy(false); }
  }

  async function download(payment: Payment) {
    if (!supabase || busy) return;
    setBusy(true); setError(null);
    try {
      const result = await supabase.storage.from('dli-tutor-payout-proofs').download(payment.receipt_path);
      if (result.error || !result.data) throw result.error ?? new Error('Transfer receipt unavailable');
      const url = URL.createObjectURL(result.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'DLI-transfer-receipt-' + payment.paid_on + '.' + (payment.receipt_path.split('.').pop() ?? 'pdf');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (failure) {
      console.error('Tutor transfer receipt download failed', failure);
      setError('This transfer receipt could not be downloaded. Please try again.');
    } finally { setBusy(false); }
  }

  if (!canView) return <div className="module-page tutor-payroll">
    <p role="alert" className="auth-feedback error">Tutor finance access is restricted.</p>
  </div>;

  return <div className="module-page tutor-payroll">
    <div className="module-page-hero">
      <span className="module-page-icon"><Wallet size={25}/></span>
      <div className="module-page-copy"><h1>{isTutor ? 'My tutor compensation' : 'Tutor payroll'}</h1></div>
    </div>
    {error && <p role="alert" className="auth-feedback error">{error}</p>}
    {notice && <p role="status" className="auth-feedback success">{notice}</p>}

    {isTutor?<section className="panel">
      <div className="panel-heading"><h2>Compensation for my programme assignments</h2></div>
      {programmeCompensation.map(item => <article className="programme-compensation-card" key={item.programme_id}>
        <div className="payroll-cycle-head">
          <strong>{item.programme_name}</strong>
          {nextDates[item.programme_id]
            ? <span>Scheduled {dateLabel(nextDates[item.programme_id])}</span>
            : <span>{item.assignment_status}</span>}
        </div>
        {item.tutor_per_class_ngn !== null && item.tutor_data_allowance_monthly_ngn !== null &&
          <div className="programme-compensation-values">
            <p><strong>{money(item.tutor_per_class_ngn)}</strong> per class taught</p>
            <p><strong>{money(item.tutor_data_allowance_monthly_ngn)}</strong> monthly data allowance</p>
          </div>}
      </article>)}
      {!programmeCompensation.length && !loading && <p className="academic-empty">No programmes assigned yet.</p>}
    </section> : null}

    {transferCycle && <section className="panel" aria-labelledby="payroll-transfer-heading">
      <div className="panel-heading">
        <div>
          <h2 id="payroll-transfer-heading" ref={transferHeading} tabIndex={-1}>Record completed transfer</h2>
          <p>{transferCycle.tutor_name} · {transferCycle.programme_name}</p>
        </div>
        <button type="button" className="user-outline-button" onClick={closeTransfer} disabled={busy}>Cancel</button>
      </div>
      <form className="academic-form" onSubmit={event => void recordTransfer(event)}>
        <p><strong>Actual transfer amount:</strong> {money(transferCycle.expected_amount_ngn ?? 0)}</p>
        <p>Scheduled payout {dateLabel(transferCycle.scheduled_on)}</p>
        {selectedBank ? <p>{selectedBank.bank_name} · {selectedBank.account_name} · {selectedBank.account_number}</p>
          : <p className="auth-feedback error">This tutor has no registered bank details.</p>}
        <label htmlFor="manual-paid-on">Actual bank transfer date</label>
        <input id="manual-paid-on" type="date" required max={today} value={paidOn} onChange={event => setPaidOn(event.target.value)}/>
        <label htmlFor="manual-reference">Transfer reference</label>
        <input id="manual-reference" required minLength={6} maxLength={120} value={reference}
          onChange={event => setReference(event.target.value)}/>
        <label htmlFor="manual-proof">Transfer receipt (PDF, PNG or JPEG, up to 5 MB)</label>
        <input id="manual-proof" type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
          required onChange={event => setFile(event.target.files?.[0] ?? null)}/>
        <button className="academic-submit" type="submit" disabled={busy || !selectedBank}>
          <Upload size={15}/> Approve completed transfer
        </button>
      </form>
    </section>}

    <section className="panel" aria-labelledby="payroll-records-heading">
      <div className="panel-heading"><h2 id="payroll-records-heading">{isTutor ? 'My payouts and receipts' : 'Payroll records'}</h2></div>
      <div className="payroll-filters">
        <label>Payout month<input type="month" required value={month} onChange={event => {
          if (/^\d{4}-(0[1-9]|1[0-2])$/.test(event.target.value)) {
            closeTransfer(); setRows([]); setMonth(event.target.value);
          }
        }}/></label>
        <button type="button" className="user-outline-button" onClick={() => void refresh()} disabled={loading || busy}>
          <RefreshCw size={15}/> Refresh
        </button>
      </div>
      {canManage && <p className="user-caption">Verify classes taught to calculate the payout using the programme rate and allowance.</p>}
      {loading && <p role="status" className="academic-empty">Loading payroll…</p>}
      {!loading && !rows.length && !error && <p className="academic-empty">No payroll records for this month.</p>}
      {rows.length > 0 && <div className="payroll-table-scroll" role="region" aria-label="Monthly payroll" tabIndex={0}>
        <table className="payroll-table">
          <thead><tr>
            {canManage && <th scope="col">Tutor</th>}
            <th scope="col">Programme</th>
            <th scope="col">Scheduled payout</th>
            <th scope="col">Verified classes</th>
            <th scope="col">Scheduled amount</th>
            <th scope="col">Actual transfer amount</th>
            <th scope="col">Bank transfer date</th>
            <th scope="col">Status</th>
            <th scope="col">Receipt and actions</th>
          </tr></thead>
          <tbody>{rows.map(row => {
            const { cycle, payment } = row;
            const status = payoutStatus(row, today);
            return <Fragment key={cycle?.id ?? payment?.id}>
              <tr>
                {canManage && <td>{cycle?.tutor_name ?? tutorName(payment?.tutor_id ?? '')}</td>}
                <th scope="row">{cycle?.programme_name ?? 'Earlier transfer'}</th>
                <td>{cycle ? dateLabel(cycle.scheduled_on) : '—'}</td>
                <td>{cycle && canManage && !payment ? <form className="payroll-class-count" onSubmit={event => {
                  event.preventDefault();
                  void verifyClasses(cycle);
                }}>
                  <input type="number" min="0" max="10000" step="1" required aria-label={'Verified classes for ' + cycle.tutor_name + ', ' + cycle.programme_name}
                    value={classDrafts[cycle.id] ?? cycle.verified_classes ?? ''}
                    onChange={event => setClassDrafts(current => ({ ...current, [cycle.id]: event.target.value }))}/>
                  <button className="user-outline-button" type="submit" disabled={busy || classDrafts[cycle.id] === undefined}>Verify</button>
                </form> : cycle?.verified_classes ?? '—'}</td>
                <td>{cycle?.expected_amount_ngn != null ? money(cycle.expected_amount_ngn) : '—'}</td>
                <td>{payment ? money(payment.amount_ngn) : '—'}</td>
                <td>{payment ? dateLabel(payment.paid_on) : '—'}</td>
                <td><span className={'payroll-status payroll-' + status.tone}>{status.label}</span>
                  {payment && <small className="payroll-response-label">{acknowledgement[payment.status]}</small>}
                </td>
                <td>{payment ? <button className="user-outline-button" aria-label="Download transfer receipt"
                  disabled={busy} onClick={() => void download(payment)} type="button">
                  <Download size={15}/> Receipt
                </button> : canManage && cycle && Number(cycle.expected_amount_ngn) > 0
                  ? <button className="user-outline-button" type="button" disabled={busy} onClick={() => {
                    closeTransfer();
                    setTransferCycleId(cycle.id);
                  }}>Record completed transfer</button>
                  : '—'}</td>
              </tr>
              {payment && (payment.tutor_note || (isTutor && payment.status === 'awaiting_tutor')) &&
                <tr className="payroll-response-row"><td colSpan={canManage ? 9 : 8}>
                  {payment.tutor_note && <p>Response note: {payment.tutor_note}</p>}
                  {isTutor && payment.status === 'awaiting_tutor' && <details>
                    <summary>Respond to transfer</summary>
                    <div className="dli-payout-ack">
                      <label>Optional response or dispute reason<input maxLength={500} value={notes[payment.id] ?? ''}
                        onChange={event => setNotes(current => ({ ...current, [payment.id]: event.target.value }))}/></label>
                      <button type="button" disabled={busy} onClick={() => void respond(payment, true, row.legacy)}>
                        <CheckCircle2 size={15}/> Confirm received
                      </button>
                      <button type="button" disabled={busy} onClick={() => void respond(payment, false, row.legacy)}>Dispute transfer</button>
                    </div>
                  </details>}
                </td></tr>}
            </Fragment>;
          })}</tbody>
        </table>
      </div>}
    </section>
  </div>;
}
