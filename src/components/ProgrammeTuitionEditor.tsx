import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';

type Programme = { id: string; name: string; tuition: number | null };

export default function ProgrammeTuitionEditor() {
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [programmeId, setProgrammeId] = useState('');
  const [amount, setAmount] = useState('');
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setLoadFailed(false);
      try {
        if (!supabase) throw new Error('Database connection unavailable');
        const [catalogue, terms] = await Promise.all([
          supabase.from('programmes').select('id,name').eq('is_active', true)
            .neq('code', 'dli-scholars-club').order('name'),
          supabase.from('dli_program_tutor_compensation').select('programme_id,student_monthly_ngn'),
        ]);
        if (catalogue.error || terms.error) throw catalogue.error ?? terms.error;
        const prices = new Map((terms.data ?? []).map(row => [row.programme_id, Number(row.student_monthly_ngn)]));
        if (active) setProgrammes((catalogue.data ?? []).map(row => ({
          id: row.id, name: row.name, tuition: prices.get(row.id) ?? null,
        })));
      } catch (cause) {
        console.error('Could not load programme tuition', cause);
        if (active) setLoadFailed(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [revision]);

  const selected = programmes.find(programme => programme.id === programmeId);

  function selectProgramme(id: string) {
    setProgrammeId(id);
    setAmount(programmes.find(programme => programme.id === id)?.tuition?.toString() ?? '');
    setNotice('');
    setError('');
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !selected || saving) return;
    const price = Number(amount);
    setNotice('');
    setError('');
    if (!/^\d+(?:\.\d{1,2})?$/.test(amount) || price <= 0 || price > 100000000) {
      setError('Enter a monthly tuition between ₦0.01 and ₦100,000,000, with up to two decimal places.');
      return;
    }
    setSaving(true);
    try {
      const { error: saveError } = await supabase.rpc('dli_admin_set_programme_tuition', {
        p_programme_id: selected.id,
        p_student_monthly_ngn: price,
      });
      if (saveError) throw saveError;
      setProgrammes(current => current.map(item => item.id === selected.id ? { ...item, tuition: price } : item));
      setNotice(`Tuition saved for ${selected.name}.`);
    } catch (cause) {
      console.error('Could not save programme tuition', cause);
      setError('Unable to save this programme’s tuition. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return <section className="panel" aria-labelledby="programme-tuition-title">
    <div className="panel-heading">
      <h2 id="programme-tuition-title">Programme tuition</h2>
      <Link to="/academics?tab=setup" className="user-outline-button">Edit tutor terms in Academic Setup</Link>
    </div>
    {loading ? <p role="status">Loading programmes…</p> : loadFailed ? <>
      <p role="alert" className="auth-feedback error">Unable to load programme tuition.</p>
      <button type="button" className="user-outline-button" onClick={() => setRevision(current => current + 1)}>Try again</button>
    </> : programmes.length === 0 ? <p className="academic-empty">Add an active programme in Academic Setup to set its tuition.</p> :
      <form className="academic-form programme-tuition-form" onSubmit={save}>
        <label htmlFor="finance-tuition-programme">Programme</label>
        <select id="finance-tuition-programme" required value={programmeId} disabled={saving}
          onChange={event => selectProgramme(event.target.value)}>
          <option value="">Select a programme</option>
          {programmes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        {selected && <>
          <label htmlFor="finance-tuition-amount">Monthly tuition (₦)</label>
          <input id="finance-tuition-amount" type="number" inputMode="decimal" min="0.01" max="100000000" step="0.01"
            required disabled={saving} value={amount} onChange={event => {
              setAmount(event.target.value);
              setNotice('');
              setError('');
            }} />
          <button type="submit" className="academic-submit" disabled={saving || !amount || Number(amount) === selected.tuition}>
            {saving ? 'Saving…' : 'Save programme tuition'}
          </button>
        </>}
        {error && <p role="alert" className="auth-feedback error">{error}</p>}
        {notice && <p role="status" className="auth-feedback success">{notice}</p>}
      </form>}
  </section>;
}
