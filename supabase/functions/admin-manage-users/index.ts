import { createClient } from 'npm:@supabase/supabase-js@2.118.0';

// Stage C account management. All mutations are performed by one audited
// database transaction; raw service keys never reach browser code.
// The canonical production domain is fixed in source: an unset/stale
// DLI_APP_ORIGINS secret must not block legitimate production preflights.
// Other origins still require an explicit server-side allowlist entry.
const origins = new Set([
  'https://dli-platform-prod.pages.dev',
  ...(Deno.env.get('DLI_APP_ORIGINS') || '').split(',')
    .map(value => value.trim()).filter(Boolean),
]);
// Reconciled Q15 lifecycle operations; production origin allowlist remains authoritative.
const roles = new Set([
  'owner', 'admin', 'assistant_admin', 'tutor', 'student',
]);
const actions = new Set([
  'list','audit','change_role','suspend','reactivate','revoke',
  'restore_revoked','archive','unarchive','delete_account',
]);
const lifecycleActions = new Set(['restore_revoked','archive','unarchive']);
const statuses = new Set(['pending','active','suspended','revoked']);

function reply(status: number, data: Record<string, unknown>, origin: string) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Vary': 'Origin',
      ...(origins.has(origin) ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
      } : {}),
    },
  });
}

function defaultKey(name: string) {
  try {
    const value = JSON.parse(Deno.env.get(name) ?? '{}') as Record<string, string>;
    return value.default;
  } catch { return undefined; }
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('Origin') ?? '';
  if (!origins.has(origin)) return reply(403, { error: 'Origin not authorised.' }, origin);
  if (req.method === 'OPTIONS') return reply(200, { ok: true }, origin);
  if (req.method !== 'POST') return reply(405, { error: 'POST required.' }, origin);

  const url = Deno.env.get('SUPABASE_URL');
  const publicKey = defaultKey('SUPABASE_PUBLISHABLE_KEYS') || Deno.env.get('SUPABASE_ANON_KEY');
  const secretKey = defaultKey('SUPABASE_SECRET_KEYS') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !publicKey || !secretKey) {
    return reply(503, { error: 'Server access is not configured.' }, origin);
  }

  const token = req.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return reply(401, { error: 'Sign-in required.' }, origin);

  const requestClient = createClient(url, publicKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const admin = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: auth, error: authError } = await requestClient.auth.getUser(token);
  if (authError || !auth.user?.id || !auth.user.email || !auth.user.email_confirmed_at) {
    return reply(401, { error: 'Verified user session required.' }, origin);
  }
  const actor = auth.user;
  const { data: caller, error: callerError } = await admin.from('authorised_users')
    .select('role,status,email').eq('auth_user_id', actor.id).maybeSingle();
  if (callerError || !caller || caller.status !== 'active' ||
    caller.email !== actor.email.toLowerCase() ||
    !['owner', 'admin', 'assistant_admin'].includes(caller.role)) {
    return reply(403, { error: 'User management is not permitted for this account.' }, origin);
  }

  const raw = await req.text();
  if (raw.length > 4096) return reply(413, { error: 'Request too large.' }, origin);
  let input: Record<string, unknown>;
  try { input = JSON.parse(raw); }
  catch { return reply(400, { error: 'Invalid JSON request.' }, origin); }
  const action = typeof input.action === 'string' ? input.action : '';
  if (!actions.has(action)) return reply(400, { error: 'Unsupported action.' }, origin);

  if (action === 'list') {
    const page = typeof input.page === 'number' && Number.isSafeInteger(input.page) &&
      input.page >= 0 && input.page <= 10000 ? input.page : 0;
    const size = 50;
    const view = input.view === 'archived' ? 'archived' : 'current';
    const status = typeof input.status === 'string' ? input.status : 'all';
    if (status !== 'all' && !statuses.has(status)) {
      return reply(400, { error: 'Unknown account status filter.' }, origin);
    }
    const roleFilter = typeof input.role_filter === 'string' ? input.role_filter : '';
    if (roleFilter && roleFilter !== 'student') {
      return reply(400, { error: 'Unknown account role filter.' }, origin);
    }
    if (roleFilter === 'student' && !['owner', 'admin'].includes(caller.role)) {
      return reply(403, { error: 'Student account management is not permitted for this role.' }, origin);
    }
    const { data: allowed, error: allowedError } = await admin.from('role_assignment_policies')
      .select('granted_role').eq('grantor_role', caller.role);
    if (allowedError) return reply(500, { error: 'Role permissions could not be loaded.' }, origin);

    // The real caller JWT + RLS still constrain visible rows. An archived
    // record never means the user was deleted or had access restored.
    let query = requestClient.from('authorised_users')
      .select('id,auth_user_id,email,full_name,role,status,created_at,updated_at,archived_at',
        { count: 'exact' })
      .order('created_at', { ascending: false });
    query = view === 'archived'
      ? query.not('archived_at','is',null)
      : query.is('archived_at',null);
    if (view === 'current' && status !== 'all') query = query.eq('status',status);
    if (roleFilter) query = query.eq('role',roleFilter);
    const { data: users, count, error: listError } = await query
      .range(page * size, page * size + size);
    if (listError) return reply(500, { error: 'Could not load authorised users.' }, origin);

    return reply(200, {
      users: (users ?? []).slice(0,size).map(({auth_user_id,...user})=>({
        ...user,
        ...(['owner','admin'].includes(caller.role)
          ?{has_auth_identity:Boolean(auth_user_id)}:{}),
      })),
      total: count ?? 0,
      has_more: (users ?? []).length > size,
      page, view,
      allowed_roles: (allowed ?? []).map(item => item.granted_role).filter(role=>roles.has(role)),
    }, origin);
  }

  if (action === 'audit') {
    // Audit RLS permits Owner/Admin and the Assistant Admin's own actions only.
    const { data, error } = await requestClient.from('audit_logs')
      .select('id,actor_id,subject_id,event_type,details,created_at')
      .order('created_at', { ascending: false }).limit(30);
    if (error) return reply(500, { error: 'Could not load the audit trail.' }, origin);
    return reply(200, { events: data ?? [] }, origin);
  }

  const userId = typeof input.user_id === 'string' ? input.user_id : '';
  const newRole = typeof input.role === 'string' ? input.role : '';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId) ||
      (action === 'change_role' && !roles.has(newRole))) {
    return reply(400, { error: 'Choose a valid user and role.' }, origin);
  }
  const isLifecycle = lifecycleActions.has(action);
  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  if (isLifecycle && (reason.length < 12 || reason.length > 500)) {
    return reply(400, { error: 'An administrative reason of 12–500 characters is required.' }, origin);
  }
  if (action === 'delete_account') {
    if (!['owner', 'admin'].includes(caller.role)) {
      return reply(403, { error: 'Only the Founder or Admin can permanently delete accounts.' }, origin);
    }
    if (reason.length < 12 || reason.length > 500) {
      return reply(400, { error: 'A reason of 12–500 characters is required.' }, origin);
    }
    const confirmEmail = typeof input.confirm_email === 'string' ? input.confirm_email.trim() : '';
    const { data: prepared, error: prepareError } = await admin.rpc(
      'admin_prepare_dli_user_deletion', {
        p_actor_uid: actor.id,
        p_registry_id: userId,
        p_confirm_email: confirmEmail,
        p_reason: reason,
      },
    );
    if (prepareError || !prepared || typeof prepared !== 'object') {
      if (prepareError?.code === '42501') {
        return reply(403, { error: 'You cannot permanently delete this account.' }, origin);
      }
      if (prepareError?.code === '23503') {
        return reply(409, { error: 'This account has linked DLI history that must be retained. The account was not deleted.' }, origin);
      }
      if (prepareError?.code === '23514') {
        return reply(409, { error: 'Revoke and archive access before permanently deleting this account.' }, origin);
      }
      if (prepareError?.code === '55000') {
        return reply(409, { error: 'This account is already being processed. Refresh the registry before retrying.' }, origin);
      }
      return reply(500, { error: 'The account could not be prepared for permanent deletion. No deletion was confirmed.' }, origin);
    }

    const result = prepared as Record<string, unknown>;
    if (result.deleted === true) {
      return reply(200, { deleted: true, permanent: true }, origin);
    }
    const authUserId = typeof result.auth_user_id === 'string' ? result.auth_user_id : '';
    const registryId = typeof result.registry_id === 'string' ? result.registry_id : '';
    const targetEmail = typeof result.email === 'string' ? result.email : '';
    const targetRole = typeof result.role === 'string' ? result.role : '';
    if (!authUserId || !registryId || !targetEmail) {
      return reply(500, { error: 'The account deletion details could not be verified.' }, origin);
    }

    const { error: authDeleteError } = await admin.auth.admin.deleteUser(authUserId, false);
    if (authDeleteError) {
      await admin.rpc('admin_abort_dli_user_deletion', {
        p_actor_uid: actor.id,
        p_registry_id: registryId,
        p_reason: 'The sign-in identity could not be removed; the request was rolled back.',
      });
      return reply(409, { error: 'The sign-in identity could not be removed. The account remains revoked and archived; retry later.' }, origin);
    }

    const { error: auditError } = await admin.rpc('admin_finish_dli_user_deletion', {
      p_actor_uid: actor.id,
      p_registry_id: registryId,
      p_email: targetEmail,
      p_role: targetRole,
      p_reason: reason,
    });
    if (auditError) console.error('Account was removed; completion audit needs follow-up.');
    return reply(200, { deleted: true, permanent: true }, origin);
  }
  if (isLifecycle && !['owner','admin'].includes(caller.role)) {
    return reply(403, { error: 'Only the Founder or Admin can manage revoked account records.' }, origin);
  }

  const { data: updated, error: updateError } = isLifecycle
    ? await admin.rpc('admin_manage_dli_user_lifecycle',{
        p_actor_uid: actor.id,p_registry_id:userId,p_action:action,p_reason:reason,
      })
    : await admin.rpc('admin_manage_dli_user', {
        p_actor_uid: actor.id,p_registry_id:userId,p_action:action,
        p_new_role: action === 'change_role' ? newRole : null,
      });
  if (updateError) {
    if (updateError.code === '42501') {
      return reply(403, { error: 'You cannot manage that account or assign the selected role.' }, origin);
    }
    if (updateError.code === '22023' || updateError.message?.includes('last active DLI Owner')) {
      return reply(409, { error: 'This account cannot be changed in its current state. Check the status, verified identity, role and archive requirements.' }, origin);
    }
    return reply(500, { error: 'The account was not updated. Please retry or contact the Founder.' }, origin);
  }
  return reply(200, { user: updated, action }, origin);
});
