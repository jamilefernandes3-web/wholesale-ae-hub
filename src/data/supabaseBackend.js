import { createClient } from '@supabase/supabase-js';

const unwrap = ({ data, error }) => {
  if (error) {
    const e = new Error(friendly(error));
    e.code = error.code;
    throw e;
  }
  return data;
};
function friendly(err) {
  if (err.code === '23505') return 'That account number already exists. Account numbers must be unique.';
  return err.message || String(err);
}

export function createSupabaseBackend(url, key) {
  const sb = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } });
  const table = (t) => sb.from(t);
  return {
    kind: 'supabase',
    auth: {
      async getUser() { const { data } = await sb.auth.getSession(); return data.session?.user || null; },
      onChange(cb) { const { data } = sb.auth.onAuthStateChange((_e, s) => cb(s?.user || null)); return () => data.subscription.unsubscribe(); },
      async signIn(email, password) { unwrap(await sb.auth.signInWithPassword({ email, password })); },
      async signUp(email, password) {
        const res = unwrap(await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } }));
        // Supabase answers a sign-up for an existing email with a user that has no identities.
        if (res.user && Array.isArray(res.user.identities) && res.user.identities.length === 0) return { exists: true };
        return { needsConfirm: !res.session };
      },
      async resetPassword(email) { unwrap(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })); },
      async updatePassword(password) { unwrap(await sb.auth.updateUser({ password })); },
      async signOut() { await sb.auth.signOut(); },
    },
    accounts: {
      list: async () => unwrap(await table('accounts').select('*').order('studio_name')),
      get: async (id) => unwrap(await table('accounts').select('*').eq('id', id).single()),
      create: async (d) => unwrap(await table('accounts').insert(d).select().single()),
      update: async (id, p) => unwrap(await table('accounts').update(p).eq('id', id).select().single()),
    },
    prospects: {
      list: async () => unwrap(await table('prospects').select('*').order('studio_name')),
      get: async (id) => unwrap(await table('prospects').select('*').eq('id', id).single()),
      create: async (d) => unwrap(await table('prospects').insert(d).select().single()),
      update: async (id, p) => unwrap(await table('prospects').update(p).eq('id', id).select().single()),
      convert: async (id, accountNumber, status) =>
        unwrap(await sb.rpc('convert_prospect', { p_prospect_id: id, p_account_number: accountNumber, p_status: status })),
    },
    activities: {
      listFor: async ({ accountId, prospectId }) => {
        let q = table('activities').select('*');
        q = accountId ? q.eq('account_id', accountId) : q.eq('prospect_id', prospectId);
        return unwrap(await q.order('activity_date', { ascending: false }).order('created_at', { ascending: false }));
      },
      create: async (d) => unwrap(await table('activities').insert(d).select().single()),
      remove: async (id) => unwrap(await table('activities').delete().eq('id', id)),
    },
    contacts: {
      listFor: async ({ accountId, prospectId }) => {
        const q = table('contacts').select('*');
        return unwrap(await (accountId ? q.eq('account_id', accountId) : q.eq('prospect_id', prospectId)).order('created_at'));
      },
      create: async (d) => unwrap(await table('contacts').insert(d).select().single()),
      remove: async (id) => unwrap(await table('contacts').delete().eq('id', id)),
    },
    tasks: {
      list: async () => unwrap(await table('tasks').select('*').order('task_date', { nullsFirst: false }).order('created_at')),
      create: async (d) => unwrap(await table('tasks').insert(d).select().single()),
      update: async (id, p) => unwrap(await table('tasks').update(p).eq('id', id).select().single()),
      remove: async (id) => unwrap(await table('tasks').delete().eq('id', id)),
    },
    routine: {
      list: async () => unwrap(await table('routine_blocks').select('*').order('position').order('created_at')),
      create: async (d) => unwrap(await table('routine_blocks').insert(d).select().single()),
      update: async (id, p) => unwrap(await table('routine_blocks').update(p).eq('id', id).select().single()),
      remove: async (id) => unwrap(await table('routine_blocks').delete().eq('id', id)),
    },
    imports: {
      runAccounts: async ({ rows, fileName, mapping, totalRows, errors }) =>
        unwrap(await sb.rpc('import_accounts', { p_rows: rows, p_file_name: fileName, p_mapping: mapping, p_total_rows: totalRows, p_errors: errors })),
      history: async () => unwrap(await table('import_batches').select('*').order('created_at', { ascending: false }).limit(50)),
    },
    async geocode(addr) {
      const { data, error } = await sb.functions.invoke('geocode', { body: addr });
      if (error) return { ok: false, reason: 'Geocoding service unavailable', transient: true };
      return data;
    },
  };
}
