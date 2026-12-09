import { useEffect, useState, type FormEvent } from 'react';
import { Banknote } from 'lucide-react';
import { confirmAction } from './ConfirmationDialogService';
import { supabase } from '../lib/supabase';

type BankDetails = {
  bank_name: string;
  account_name: string;
  account_number: string;
  is_active: boolean;
};

const emptyDetails: BankDetails = {
  bank_name: '', account_name: '', account_number: '', is_active: false,
};

export default function InstitutionalBankDetails() {
  const [saved, setSaved] = useState<BankDetails | null>(null);
  const [details, setDetails] = useState(emptyDetails);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [readFailed, setReadFailed] = useState(false);
  const [readAttempt, setReadAttempt] = useState(0);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string } | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setReadFailed(true);
      setLoading(false);
      return;
    }
    let current = true;
    void (async () => {
      const { data, error } = await client.from('private_bank_details')
        .select('bank_name,account_name,account_number,is_active').maybeSingle();
      if (!current) return;
      if (error) console.error('Unable to read institutional bank details', error);
      setReadFailed(Boolean(error));
      setSaved(data);
      setDetails(data ?? emptyDetails);
      setLoading(false);
    })();
    return () => { current = false; };
  }, [readAttempt]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || saving || loading || readFailed) return;
    const values = {
      bank_name: details.bank_name.trim(),
      account_name: details.account_name.trim(),
      account_number: details.account_number.trim(),
      is_active: details.is_active,
    };
    if (values.bank_name.length < 2 || values.account_name.length < 3 || !/^\d{10}$/.test(values.account_number)) {
      setFeedback({ error: true, text: 'Enter the bank name, account holder and 10-digit account number.' });
      return;
    }

    const accountChanged = values.bank_name !== saved?.bank_name ||
      values.account_name !== saved?.account_name || values.account_number !== saved?.account_number;
    setSaving(true);
    setFeedback(null);
    try {
      if (!values.is_active) {
        const { data, error } = await supabase.from('dli_operational_controls')
          .select('is_enabled').eq('setting_key', 'paid_enrolment_open').maybeSingle();
        if (error || !data || data.is_enabled) {
          if (error) console.error('Unable to verify admission settings', error);
          setFeedback({ error: true, text: data?.is_enabled
            ? 'Pause new student applications in Settings before hiding the transfer account.'
            : 'Unable to verify the application window. Please try again.' });
          return;
        }
      }
      if (values.is_active && (accountChanged || !saved?.is_active) && !await confirmAction(
        'Publish these bank details as DLI payment instructions? Confirm that the account belongs to DLI before publishing.',
      )) return;

      const result = saved ? await supabase.from('private_bank_details').update(values)
        .eq('id', true).select('id').maybeSingle()
        : await supabase.from('private_bank_details').insert(values).select('id').maybeSingle();
      if (result.error || !result.data) {
        console.error('Unable to save institutional bank details', result.error);
        setFeedback({ error: true, text: 'Unable to save bank details. Please try again.' });
        return;
      }
      setSaved(values);
      setDetails(values);
      setFeedback({ error: false, text: 'Institutional bank details saved.' });
    } catch (error) {
      console.error('Unable to save institutional bank details', error);
      setFeedback({ error: true, text: 'Unable to confirm the save. Reload bank details before trying again.' });
    } finally {
      setSaving(false);
    }
  }

  return <section className="panel" aria-labelledby="institutional-bank-details">
    <div className="panel-heading"><div><h2 id="institutional-bank-details">Institutional Bank Details</h2></div></div>
    {loading ? <p role="status">Loading bank details…</p> : readFailed ? <>
      <p role="alert" className="auth-feedback error">Unable to load bank details.</p>
      <button type="button" className="user-outline-button" onClick={() => {
        setLoading(true);
        setReadAttempt(attempt => attempt + 1);
      }}>Try again</button>
    </> : <form className="academic-form institutional-bank-form" onSubmit={event => void save(event)}>
      <label htmlFor="institution-bank-name">Bank name</label>
      <input id="institution-bank-name" required minLength={2} maxLength={120} value={details.bank_name}
        onChange={event => setDetails({ ...details, bank_name: event.target.value })} />
      <label htmlFor="institution-account-holder">Account holder</label>
      <input id="institution-account-holder" required minLength={3} maxLength={140} value={details.account_name}
        onChange={event => setDetails({ ...details, account_name: event.target.value })} />
      <label htmlFor="institution-account-number">Account number</label>
      <input id="institution-account-number" required inputMode="numeric" autoComplete="off"
        minLength={10} maxLength={10} pattern="[0-9]{10}" value={details.account_number}
        onChange={event => setDetails({ ...details, account_number: event.target.value })} />
      <label className="institutional-bank-publish">
        <input type="checkbox" checked={details.is_active}
          onChange={event => setDetails({ ...details, is_active: event.target.checked })} />
        Publish as DLI payment instructions
      </label>
      <button type="submit" disabled={saving} className="academic-submit">
        <Banknote size={16} /> {saving ? 'Saving…' : 'Save bank details'}
      </button>
      {feedback && <p role={feedback.error ? 'alert' : 'status'}
        className={`auth-feedback ${feedback.error ? 'error' : 'success'}`}>{feedback.text}</p>}
    </form>}
  </section>;
}
