import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import PaidEnrollmentPage from '../pages/PaidEnrollmentPage';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthProvider';
import { AuthChecking, AuthLayout, AuthTemporarilyUnavailable, MissingConfiguration } from './AuthPages';
import { PasswordInput } from './PasswordInput';

type Programme = { programme_id: string; programme_name: string; student_monthly_ngn: number };
type BankDetails = { bank_name: string; account_name: string; account_number: string };
type SignupSettings = { disable_signup?: boolean; mailer_autoconfirm?: boolean; external?: { email?: boolean } };
const formatFee = (amount: number) => new Intl.NumberFormat('en-NG', {
  style: 'currency', currency: 'NGN', maximumFractionDigits: 2,
}).format(amount);

export default function StudentRegistrationPage() {
  const { state, account, registrationProgramme } = useAuth();
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [bank, setBank] = useState<BankDetails | null>(null);
  const [programmeId, setProgrammeId] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (state !== 'guest' || !supabase) return;
    const client = supabase;
    let live = true;
    const controller = new AbortController();
    void (async () => {
      try {
        const [choices, instructions] = await Promise.all([
          client.rpc('dli_registration_programmes'),
          client.rpc('dli_registration_bank_details').maybeSingle(),
        ]);
        if (!live) return;
        if (choices.error || instructions.error) {
          console.error('Registration information could not be loaded', choices.error ?? instructions.error);
          setError('Registration information is temporarily unavailable. Please try again later.');
          return;
        }
        const eligible = (choices.data ?? []) as Programme[];
        if (!instructions.data || !eligible.length) return;
        // Show bank instructions only after the hosted signup configuration is ready.
        const response = await fetch(import.meta.env.VITE_SUPABASE_URL.trim() + '/auth/v1/settings', {
          headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY.trim() },
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!response.ok) throw new Error('Signup settings request failed');
        const settings = await response.json() as SignupSettings;
        if (!live) return;
        if (settings.disable_signup !== false || settings.mailer_autoconfirm !== false || settings.external?.email !== true) {
          setError('Online registration is currently unavailable. Contact DLI for help applying.');
          return;
        }
        setProgrammes(eligible);
        setBank(instructions.data as BankDetails);
      } catch (cause) {
        if (live) {
          console.error('Registration information could not be loaded', cause);
          setError('Registration information is temporarily unavailable. Please try again later.');
        }
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => { live = false; controller.abort(); };
  }, [state]);

  if (state === 'config-error') return <MissingConfiguration/>;
  if (state === 'checking') return <AuthChecking/>;
  if (state === 'unavailable') return <AuthTemporarilyUnavailable/>;
  if (state === 'active') return <Navigate to={account?.role === 'student' ? '/finance?tab=plans' : '/'} replace/>;
  if (state === 'applicant') return <div className="registration-workspace">
    <AuthLayout title="Complete your enrolment" intro="Submit your programme selection and receipt for DLI review.">
      <PaidEnrollmentPage registration initialProgramme={registrationProgramme}/>
      <div className="auth-links">
        <button type="button" className="user-outline-button"
          onClick={() => { void supabase?.auth.signOut({ scope: 'local' }); }}>Sign out</button>
      </div>
    </AuthLayout>
  </div>;

  const chosen = programmes.find(p => p.programme_id === programmeId);
  const open = Boolean(bank && programmes.length);
  async function signUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !open || !chosen || busy) return;
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get('email') ?? '').trim().toLowerCase();
    const fullName = String(fields.get('fullName') ?? '').trim();
    const currentPassword = String(fields.get('password') ?? '');
    if (fullName.length < 2 || currentPassword.length < 8) {
      setError('Enter your full name and a password with at least eight characters.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await supabase.auth.signUp({
        email, password: currentPassword,
        options: {
          emailRedirectTo: window.location.origin,
          data: { dli_registration: 'student', full_name: fullName, dli_programme: programmeId },
        },
      });
      if (result.error) {
        console.error('Student signup failed', result.error);
        setError(result.error.code === 'signup_disabled'
          ? 'Online registration is currently unavailable. Contact DLI for help applying.'
          : 'We could not create your account. If you have registered before, sign in with the same email.');
        return;
      }
      setPassword('');
      setSubmitted(true);
    } catch (cause) {
      console.error('Student signup could not be confirmed', cause);
      setError('We could not confirm registration. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return <AuthLayout title="Create your student account" intro="Choose a programme and verify your email to submit payment evidence.">
    {error && <p className="auth-feedback error" role="alert">{error}</p>}
    {submitted ? <p className="auth-feedback success" role="status">
      Check your email for the confirmation link, then sign in to continue. If you already have a DLI account, use it to enrol in another programme.
    </p> : loading ? <p role="status">Checking available programmes…</p>
      : open ? <form className="auth-form" onSubmit={event => void signUp(event)}>
        <label htmlFor="register-programme">Programme</label>
        <select id="register-programme" value={programmeId} required onChange={event => setProgrammeId(event.target.value)}>
          <option value="">Select a programme</option>
          {programmes.map(p => <option key={p.programme_id} value={p.programme_id}>{p.programme_name}</option>)}
        </select>
        {chosen && bank && <section className="upgrade-bank">
          <h2>Institutional bank details</h2>
          <dl className="registration-bank-details">
            <dt>Monthly fee</dt><dd>{formatFee(chosen.student_monthly_ngn)}</dd>
            <dt>Bank</dt><dd>{bank.bank_name}</dd>
            <dt>Account holder</dt><dd>{bank.account_name}</dd>
            <dt>Account number</dt><dd>{bank.account_number}</dd>
          </dl>
          <p>Verify your email and start your enrolment before making the transfer. You can upload your receipt there.</p>
        </section>}
        <label htmlFor="register-name">Full name</label>
        <input id="register-name" name="fullName" autoComplete="name" required minLength={2} maxLength={160}/>
        <label htmlFor="register-email">Email address</label>
        <input id="register-email" name="email" type="email" autoComplete="username" required maxLength={254}/>
        <label htmlFor="register-password">Password</label>
        <PasswordInput id="register-password" name="password" label="password" autoComplete="new-password"
          minLength={8} value={password} onChange={setPassword}/>
        <button className="auth-submit" type="submit" disabled={busy || !chosen}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form> : !error && <p role="status">Online enrolment is currently closed. Contact DLI for help applying.</p>}
    <div className="auth-links"><Link to="/login">Sign in to an existing account</Link></div>
  </AuthLayout>;
}
