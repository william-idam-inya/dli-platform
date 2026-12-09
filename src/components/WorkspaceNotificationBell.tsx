import {useEffect, useId, useRef, useState} from 'react';
import {Bell, BellRing, X} from 'lucide-react';
import {Link, useLocation} from 'react-router-dom';
import {useAuth} from '../auth/AuthProvider';
import {supabase} from '../lib/supabase';

type Update = {id: string; title: string; body: string; is_urgent: boolean; published_at: string | null};
const BROADCASTS = '/communications?tab=broadcasts';
const DISMISSED_KEY = 'dli-dismissed-urgent-announcements';
const PAGE_SIZE = 30;
const EMPTY_ALERT = {count:0, latest:0};

function getDismissed(accountId: string) {
  try {
    return new Set<string>(JSON.parse(localStorage.getItem(DISMISSED_KEY + ':' + accountId)
      ?? localStorage.getItem(DISMISSED_KEY) ?? '[]'));
  } catch {
    return new Set<string>();
  }
}

export default function WorkspaceNotificationBell() {
  const {account} = useAuth();
  const accountId = account?.id ?? '';
  const role = account?.role;
  const {pathname, search} = useLocation();
  const panelId = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [updates, setUpdates] = useState<Update[]>([]);
  const [dismissed, setDismissed] = useState(() => getDismissed(accountId));
  const [payments, setPayments] = useState(EMPTY_ALERT);
  const [payouts, setPayouts] = useState(EMPTY_ALERT);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const limit = useRef(PAGE_SIZE);
  const refreshNotifications = useRef<(() => void) | null>(null);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    if (!supabase || !accountId || !role) return;
    const client = supabase;
    const financeStaff = role === 'owner' || role === 'admin';
    const canReviewPayments = financeStaff;
    const canReviewPayouts = financeStaff || role === 'tutor';
    let active = true;
    let version = 0;

    function refresh() {
      const request = ++version;
      const pageLimit = limit.current;
      const isCurrent = () => active && request === version;
      let published = client.from('in_app_announcements')
        .select('id,title,body,is_urgent,published_at').eq('status', 'published');
      if (!financeStaff) published = published.eq('audience_role', role);
      void published.order('published_at', {ascending:false}).order('id')
        .limit(pageLimit + 1).then(result => {
          if (!isCurrent()) return;
          if (result.error) {
            console.error('Notifications could not load broadcasts', result.error);
            setLoadError(true);
          } else {
            setUpdates((result.data ?? []).slice(0, pageLimit));
            setHasMore((result.data?.length ?? 0) > pageLimit);
            setLoadError(false);
          }
          setLoading(false);
        });

      if (canReviewPayments) {
        void client.from('dli_enrollment_requests')
          .select('submitted_at', {count:'exact'}).eq('status', 'submitted')
          .order('submitted_at', {ascending:false}).limit(1).then(result => {
            if (!isCurrent()) return;
            if (result.error) console.error('Notifications could not load student payments', result.error);
            else setPayments({count:result.count ?? 0, latest:Date.parse(result.data?.[0]?.submitted_at ?? '') || 0});
          });
      }

      if (canReviewPayouts) {
        const status = role === 'tutor' ? 'awaiting_tutor' : 'disputed';
        const alertDate = role === 'tutor' ? 'submitted_at' : 'tutor_responded_at';
        void Promise.all([
          client.from('dli_tutor_payout_proofs').select(alertDate, {count:'exact'}).eq('status', status)
            .order(alertDate, {ascending:false, nullsFirst:false}).limit(1),
          client.from('dli_manual_tutor_payments').select(alertDate, {count:'exact'}).eq('status', status)
            .order(alertDate, {ascending:false, nullsFirst:false}).limit(1),
        ]).then(results => {
          if (!isCurrent()) return;
          const errors = results.flatMap(result => result.error ? [result.error] : []);
          if (errors.length) console.error('Notifications could not load all tutor payments', errors);
          if (errors.length < results.length) {
            setPayouts({
              count:results.reduce((sum, result) => sum + (result.count ?? 0), 0),
              latest:Math.max(...results.map(result => Date.parse((result.data?.[0] as Record<string,string> | undefined)?.[alertDate] ?? '') || 0)),
            });
          }
        });
      }
    }

    refreshNotifications.current = refresh;
    const channel = client.channel('workspace-notifications:' + crypto.randomUUID())
      .on('postgres_changes', {event:'*', schema:'public', table:'in_app_announcements'}, refresh);
    if (canReviewPayments) {
      channel.on('postgres_changes', {event:'*', schema:'public', table:'dli_enrollment_requests'}, refresh);
    }
    if (canReviewPayouts) {
      channel.on('postgres_changes', {event:'*', schema:'public', table:'dli_manual_tutor_payments'}, refresh);
    }
    channel.subscribe(status => { if (status === 'SUBSCRIBED') refresh(); });
    refresh();
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      refreshNotifications.current = null;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      void client.removeChannel(channel);
    };
  }, [accountId, role]);

  useEffect(() => { setOpen(false); }, [pathname, search]);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || !wrap.current?.contains(document.activeElement)) return;
      setOpen(false);
      trigger.current?.focus();
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  function dismiss(updateId: string) {
    const next = new Set(dismissed).add(updateId);
    setDismissed(next);
    try {
      localStorage.setItem(DISMISSED_KEY + ':' + accountId, JSON.stringify([...next]));
    } catch {
      // Dismissal still applies for the current session.
    }
  }

  const activeUpdates = updates.filter(update => !dismissed.has(update.id));
  const currentUpdate = activeUpdates[0];
  const studentAlert = payments.count
    ? payments.count + ' student payment' + (payments.count === 1 ? '' : 's') + ' awaiting review' : '';
  const tutorAlert = payouts.count
    ? payouts.count + ' tutor payment ' + (payouts.count === 1 ? 'item needs' : 'items need') + ' attention' : '';
  const newest = [
    {text:currentUpdate?.title, latest:Date.parse(currentUpdate?.published_at ?? '') || 0, urgent:currentUpdate?.is_urgent},
    {text:studentAlert, latest:payments.latest, urgent:false},
    {text:tutorAlert, latest:payouts.latest, urgent:false},
  ].filter(item => item.text).sort((a,b) => b.latest - a.latest)[0];
  const preview = newest?.text ?? '';
  const count = activeUpdates.length + payments.count + payouts.count;
  const Icon = newest?.urgent ? BellRing : Bell;

  return <div className="redesign-notification-wrap" ref={wrap}>
    <button ref={trigger} className={'redesign-notification-pill' + (preview ? ' is-expanded' : '')}
      type="button" aria-label={'Notifications' + (count ? ', ' + count + ' active' : '')}
      aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={() => setOpen(value => !value)}>
      <span className="redesign-notification-preview" aria-hidden="true">{preview}</span>
      <span className="redesign-notification-icon"><Icon size={18} aria-hidden="true"/>
        {count > 0 && <span className="redesign-notification-count" aria-hidden="true">{count > 99 ? '99+' : count}</span>}
      </span>
    </button>
    <span className="sr-only" role="status">{preview}</span>
    {open && <div className="redesign-notification-panel" id={panelId} role="region" aria-label="Notifications">
      <header><strong>Notifications</strong>
        <button type="button" aria-label="Close notifications" onClick={() => {
          setOpen(false);
          trigger.current?.focus();
        }}><X size={18} aria-hidden="true"/></button>
      </header>
      <div className="redesign-notification-list">
        {studentAlert && <Link to="/finance?tab=plans" onClick={() => setOpen(false)}>{studentAlert}</Link>}
        {tutorAlert && <Link to="/finance?tab=payroll" onClick={() => setOpen(false)}>{tutorAlert}</Link>}
        {activeUpdates.map(update => <article key={update.id}>
          <div className="redesign-notification-item-heading">
            <strong>{update.title}</strong>
            <button type="button" aria-label={'Dismiss ' + update.title} onClick={() => dismiss(update.id)}>
              <X size={16} aria-hidden="true"/>
            </button>
          </div>
          {update.is_urgent && <small>Urgent</small>}
          <p>{update.body}</p>
        </article>)}
        {loading && <p>Loading notifications…</p>}
        {loadError && <p>Updates could not load. Please try again shortly.</p>}
        {!count && !loading && !loadError && <p>No notifications right now.</p>}
        {hasMore && <button type="button" className="redesign-notification-older"
          onClick={() => {
            limit.current += PAGE_SIZE;
            refreshNotifications.current?.();
          }}>Show earlier updates</button>}
      </div>
      {updates.length > 0 && (role !== 'student' || account?.hasStudentAccess) && <Link className="redesign-notification-broadcasts"
        to={BROADCASTS} onClick={() => setOpen(false)}>Open broadcasts</Link>}
    </div>}
  </div>;
}
