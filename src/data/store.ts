import { useSyncExternalStore } from 'react';
import type { AuditEntry, Data, Settings, User } from '../domain/types';
import { emptyData, defaultSettings } from './defaults';
import { COLLECTIONS, isCloud, sb, type RecordRow } from './cloud';

/**
 * مخزن البيانات. كل الشاشات تمر عبر هذا الملف فقط.
 * - وضع السحابة (Supabase): عند ضبط VITE_SUPABASE_URL و VITE_SUPABASE_KEY. البيانات مركزية ومشتركة بين الأجهزة والمستخدمين.
 * - الوضع المحلي: بدونها، تُحفظ البيانات في متصفح الجهاز (للتجربة والتطوير).
 */
const KEY = 'eggos:data:v1';
const SESSION = 'eggos:session';

type Collections = (typeof COLLECTIONS)[number];
type Item<K extends Collections> = Data[K][number];
type NewItem<K extends Collections> = Omit<Item<K>, 'id' | 'createdAt' | 'createdBy'>;
export type Status = 'loading' | 'signedOut' | 'noFarm' | 'ready';

const LABELS: Record<Collections, string> = {
  flock: 'القطيع', production: 'الإنتاج', feedPurchases: 'شراء علف', feedUsage: 'استهلاك علف',
  sales: 'مبيعات', collections: 'تحصيل', expenses: 'مصروفات', assets: 'أصول وتجهيزات',
  income: 'إيرادات أخرى', capital: 'حركات التمويل', adjustments: 'تسوية مخزون', reminders: 'تذكيرات',
};

// ---------------- الحالة ----------------
let data: Data = emptyData();
let status: Status = 'loading';
let me: User | undefined;
let farmId: string | null = null;
let errorMsg = '';
const listeners = new Set<() => void>();
let snap: { data: Data; status: Status; me: User | undefined; errorMsg: string } = { data, status, me, errorMsg };
const emit = () => { snap = { data, status, me, errorMsg }; listeners.forEach((l) => l()); };
let onError: (msg: string) => void = () => {};
export const setErrorHandler = (fn: (msg: string) => void) => { onError = fn; };

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
const who = () => me?.displayName ?? 'غير معروف';
const auditEntry = (e: Omit<AuditEntry, 'at' | 'user'>): AuditEntry => ({ at: new Date().toISOString(), user: who(), ...e });

// ---------------- الوضع المحلي ----------------
const loadLocal = (): Data => {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw) as Data;
      const base = emptyData();
      return { ...base, ...d, settings: { ...base.settings, ...d.settings } };
    }
  } catch {
    const raw = localStorage.getItem(KEY);
    if (raw) localStorage.setItem(KEY + ':corrupt:' + Date.now(), raw);
  }
  return emptyData();
};

/** نسخة احتياطية تلقائية يومية داخل الجهاز (آخر 7 أيام) — في الوضعين */
const snapshot = () => {
  const day = new Date().toISOString().slice(0, 10);
  const bk = `eggos:backup:${day}`;
  try {
    localStorage.setItem(bk, JSON.stringify(data));
    Object.keys(localStorage).filter((k) => k.startsWith('eggos:backup:')).sort().slice(0, -7).forEach((k) => localStorage.removeItem(k));
  } catch { /* الذاكرة ممتلئة: نتجاهل النسخة المحلية */ }
};

const commitLocal = (next: Data) => {
  data = next;
  if (!isCloud) localStorage.setItem(KEY, JSON.stringify(data));
  snapshot();
  emit();
};

// ---------------- وضع السحابة ----------------
const rowToItem = (r: RecordRow) => ({
  ...(r.payload as object), id: r.id, createdAt: r.created_at, createdBy: r.created_by_name,
  ...(r.cancelled_at ? { cancelled: { at: r.cancelled_at, by: r.cancelled_by_name ?? '', reason: r.cancel_reason ?? '' } } : {}),
});
const stripMeta = (item: Record<string, unknown>) => {
  const { id: _i, createdAt: _c, createdBy: _b, cancelled: _x, ...payload } = item;
  void _i; void _c; void _b; void _x;
  return payload;
};

const fail = (e: unknown, what: string) => {
  const msg = e && typeof e === 'object' && 'message' in e ? String((e as { message: string }).message) : String(e);
  console.error(what, e);
  onError(`تعذّر ${what}: ${msg}. أعد المحاولة.`);
  void loadCloud();
};

function loadCloud(): Promise<void> {
  return loadCloudInner().catch((e) => { errorMsg = e?.message ?? String(e); emit(); });
}

async function loadCloudInner() {
  if (!sb) return;
  const { data: sess } = await sb.auth.getSession();
  const user = sess.session?.user;
  if (!user) { status = 'signedOut'; me = undefined; farmId = null; data = emptyData(); return emit(); }
  const { data: mem, error: e1 } = await sb.from('farm_members').select('farm_id, role, display_name, email').eq('user_id', user.id).limit(1);
  if (e1) { errorMsg = e1.message; return emit(); }
  if (!mem?.length) { status = 'noFarm'; me = { username: user.email ?? '', displayName: '', role: 'owner', passwordHash: '' }; return emit(); }
  farmId = mem[0].farm_id;
  me = { username: mem[0].email ?? user.email ?? '', displayName: mem[0].display_name, role: mem[0].role, passwordHash: '' };
  const [farm, members, recs, audit] = await Promise.all([
    sb.from('farms').select('name, settings').eq('id', farmId).single(),
    sb.from('farm_members').select('role, display_name, email').eq('farm_id', farmId),
    fetchAllRecords(farmId!),
    me.role === 'owner' ? sb.from('audit_log').select('at, user_name, action, entity, entity_id, summary').eq('farm_id', farmId).order('at', { ascending: false }).limit(300) : Promise.resolve({ data: [], error: null }),
  ]);
  const err = farm.error || members.error || audit.error;
  if (err) { errorMsg = err.message; return emit(); }
  const next = emptyData();
  next.settings = { ...defaultSettings(), ...(farm.data.settings as Partial<Settings>), farmName: farm.data.name };
  next.users = (members.data ?? []).map((m) => ({ username: m.email ?? '', displayName: m.display_name, role: m.role, passwordHash: '' }));
  for (const r of recs) (next[r.collection] as unknown[]).push(rowToItem(r));
  next.audit = (audit.data ?? []).map((a) => ({ at: a.at, user: a.user_name, action: a.action, entity: a.entity, entityId: a.entity_id ?? undefined, summary: a.summary }));
  data = next;
  status = 'ready';
  errorMsg = '';
  snapshot();
  emit();
}

async function fetchAllRecords(fid: string): Promise<RecordRow[]> {
  const out: RecordRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data: rows, error } = await sb!.from('records').select('*').eq('farm_id', fid).order('created_at').range(from, from + 999);
    if (error) throw error;
    out.push(...(rows as RecordRow[]));
    if (!rows || rows.length < 1000) return out;
  }
}

const cloudAudit = (e: AuditEntry) =>
  sb!.from('audit_log').insert({ farm_id: farmId, user_name: e.user, action: e.action, entity: e.entity, entity_id: e.entityId, summary: e.summary }).then(({ error }) => { if (error) console.warn('audit', error); });

const toRow = (col: Collections, item: Record<string, unknown>) => ({
  id: item.id as string, farm_id: farmId, collection: col, date: (item.date as string) ?? null,
  payload: stripMeta(item), created_by_name: (item.createdBy as string) || who(),
  ...(item.cancelled ? { cancelled_at: (item.cancelled as { at: string }).at, cancelled_by_name: (item.cancelled as { by: string }).by, cancel_reason: (item.cancelled as { reason: string }).reason } : {}),
});

// ---------------- التهيئة ----------------
if (isCloud) {
  void loadCloud();
  sb!.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') setTimeout(() => void loadCloud(), 0); });
  // تحديث البيانات عند الرجوع للصفحة (مثلاً بعد التسجيل من الهاتف)
  if (typeof window !== 'undefined') window.addEventListener('focus', () => { if (status === 'ready') void loadCloud(); });
} else {
  data = loadLocal();
  const session = sessionStorage.getItem(SESSION) ?? localStorage.getItem(SESSION);
  me = data.users.find((u) => u.username === session);
  status = data.users.length && me ? 'ready' : 'signedOut';
  snap = { data, status, me, errorMsg };
}

export const currentUser = () => me;

// ---------------- الواجهة العامة ----------------
export const store = {
  get: () => data,
  isCloud,
  subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
  reload: () => (isCloud ? loadCloud() : Promise.resolve()),

  add<K extends Collections>(col: K, item: NewItem<K>, summary: string): Item<K> {
    const full = { ...item, id: uid(), createdAt: new Date().toISOString(), createdBy: who() } as Item<K>;
    const a = auditEntry({ action: 'create', entity: LABELS[col], entityId: full.id, summary });
    commitLocal({ ...data, [col]: [...(data[col] as Item<K>[]), full], audit: [a, ...data.audit] });
    if (isCloud) sb!.from('records').insert(toRow(col, full as unknown as Record<string, unknown>)).then(({ error }) => (error ? fail(error, 'الحفظ') : cloudAudit(a)));
    return full;
  },

  /** لا حذف نهائي: الإلغاء يحفظ الأثر */
  cancel<K extends Collections>(col: K, id: string, reason: string) {
    const c = { at: new Date().toISOString(), by: who(), reason };
    const a = auditEntry({ action: 'cancel', entity: LABELS[col], entityId: id, summary: `إلغاء: ${reason}` });
    commitLocal({ ...data, [col]: (data[col] as Item<K>[]).map((x) => (x.id === id ? { ...x, cancelled: c } : x)), audit: [a, ...data.audit] });
    if (isCloud) sb!.from('records').update({ cancelled_at: c.at, cancelled_by_name: c.by, cancel_reason: reason }).eq('id', id).then(({ error }) => (error ? fail(error, 'الإلغاء') : cloudAudit(a)));
  },

  update<K extends Collections>(col: K, id: string, patch: Partial<Item<K>>, summary: string) {
    const a = auditEntry({ action: 'update', entity: LABELS[col], entityId: id, summary });
    const list = (data[col] as Item<K>[]).map((x) => (x.id === id ? { ...x, ...patch } : x));
    commitLocal({ ...data, [col]: list, audit: [a, ...data.audit] });
    const item = list.find((x) => x.id === id);
    if (isCloud && item) sb!.from('records').update({ payload: stripMeta(item as unknown as Record<string, unknown>) }).eq('id', id).then(({ error }) => (error ? fail(error, 'التعديل') : cloudAudit(a)));
  },

  updateSettings(patch: Partial<Settings>) {
    const a = auditEntry({ action: 'settings', entity: 'الإعدادات', summary: `تعديل: ${Object.keys(patch).join('، ')}` });
    const settings = { ...data.settings, ...patch };
    commitLocal({ ...data, settings, audit: [a, ...data.audit] });
    if (isCloud) {
      const { farmName, ...rest } = settings;
      sb!.from('farms').update({ name: farmName, settings: rest }).eq('id', farmId).then(({ error }) => (error ? fail(error, 'حفظ الإعدادات') : cloudAudit(a)));
    }
  },

  /** محلياً: استبدال كامل. في السحابة: دمج (يضيف ما ليس موجوداً، ولا يحذف شيئاً) */
  async replaceAll(next: Data, summary: string) {
    if (!isCloud) {
      const users = next.users?.length ? next.users : data.users;
      return commitLocal({ ...emptyData(), ...next, users, audit: [auditEntry({ action: 'restore', entity: 'البيانات', summary }), ...(next.audit ?? [])] });
    }
    const rows = COLLECTIONS.flatMap((col) => ((next[col] ?? []) as unknown as Record<string, unknown>[]).map((it) => toRow(col, it)));
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await sb!.from('records').upsert(rows.slice(i, i + 500), { onConflict: 'id', ignoreDuplicates: true });
      if (error) return fail(error, 'الاستيراد');
    }
    const a = auditEntry({ action: 'restore', entity: 'البيانات', summary: `${summary} (${rows.length} قيد)` });
    await cloudAudit(a);
    await loadCloud();
  },

  backups: () => Object.keys(localStorage).filter((k) => k.startsWith('eggos:backup:')).sort().reverse().map((k) => k.replace('eggos:backup:', '')),
  async restoreBackup(day: string) {
    const raw = localStorage.getItem(`eggos:backup:${day}`);
    if (raw) await this.replaceAll(JSON.parse(raw), `استرجاع نسخة ${day}`);
  },

  // ---------- الحسابات ----------
  /** محلياً: يضيف/يعدّل مستخدماً بكلمة مرور. سحابياً: يضيف عضواً سجّل حسابه مسبقاً (بالبريد) */
  async setUser(u: Omit<User, 'passwordHash'> & { password?: string }): Promise<string | null> {
    if (isCloud) {
      const name = u.username.trim().toLowerCase();
      const { error } = name.includes('@')
        ? await sb!.rpc('add_member', { f: farmId, member_email: name, member_role: u.role, member_name: u.displayName })
        : await sb!.rpc('add_username_member', { f: farmId, uname: name, pw: u.password ?? '', member_role: u.role, member_name: u.displayName });
      if (error) {
        const m = error.message;
        if (m.includes('not found')) return 'لا يوجد حساب بهذا البريد.';
        if (m.includes('bad username')) return 'اسم المستخدم: أحرف إنجليزية أو أرقام فقط (3 إلى 30)، بدون مسافات';
        if (m.includes('short password')) return 'كلمة المرور 8 أحرف على الأقل';
        if (m.includes('username taken')) return 'اسم المستخدم مستخدم من قبل، اختر اسماً آخر';
        return m;
      }
      await loadCloud();
      return null;
    }
    const existing = data.users.find((x) => x.username === u.username);
    const passwordHash = u.password ? await hash(u.username, u.password) : existing?.passwordHash ?? '';
    const user: User = { username: u.username, displayName: u.displayName, role: u.role, passwordHash };
    const users = existing ? data.users.map((x) => (x.username === u.username ? user : x)) : [...data.users, user];
    commitLocal({ ...data, users, audit: [auditEntry({ action: 'settings', entity: 'المستخدمون', summary: `${existing ? 'تعديل' : 'إضافة'} ${u.displayName}` }), ...data.audit] });
    return null;
  },

  async changePassword(pw: string): Promise<string | null> {
    if (isCloud) { const { error } = await sb!.auth.updateUser({ password: pw }); return error?.message ?? null; }
    if (!me) return 'غير مسجّل';
    return this.setUser({ ...me, password: pw });
  },

  async signUp(email: string, password: string): Promise<string | null> {
    const { data: r, error } = await sb!.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin } });
    if (error) return error.message;
    if (!r.session) return 'CONFIRM';
    return null;
  },

  async createFarm(farmName: string, displayName: string): Promise<string | null> {
    const { error } = await sb!.rpc('create_farm', { farm_name: farmName, display_name: displayName });
    if (error) return error.message;
    await loadCloud();
    return null;
  },

  async login(username: string, password: string, remember: boolean): Promise<boolean> {
    if (isCloud) {
      const { error } = await sb!.auth.signInWithPassword({ email: toEmail(username), password });
      if (error) return false;
      await loadCloud();
      return true;
    }
    const u = data.users.find((x) => x.username === username.trim());
    if (!u || u.passwordHash !== (await hash(u.username, password))) return false;
    me = u;
    status = 'ready';
    (remember ? localStorage : sessionStorage).setItem(SESSION, u.username);
    commitLocal({ ...data, audit: [auditEntry({ action: 'login', entity: 'دخول', summary: 'تسجيل دخول' }), ...data.audit] });
    return true;
  },

  async resetPassword(email: string): Promise<string | null> {
    const { error } = await sb!.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
    return error?.message ?? null;
  },

  async logout() {
    if (isCloud) { await sb!.auth.signOut(); return; }
    me = undefined;
    status = 'signedOut';
    localStorage.removeItem(SESSION);
    sessionStorage.removeItem(SESSION);
    emit();
  },
};

/** اسم مستخدم بدون @ يتحول إلى بريد داخلي (لا يُرسل له شيء) */
export const USER_DOMAIN = '@eggos.local';
export const toEmail = (name: string) => { const n = name.trim().toLowerCase(); return n.includes('@') ? n : n + USER_DOMAIN; };
export const shownName = (email: string) => email.endsWith(USER_DOMAIN) ? email.slice(0, -USER_DOMAIN.length) : email;

async function hash(user: string, pw: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`eggos:${user}:${pw}`));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

const getSnap = () => snap;
export const useStore = () => useSyncExternalStore(store.subscribe, getSnap);
export const useData = () => useStore().data;
export const useUser = () => useStore().me;

export const can = (u: User | undefined, area: 'finance' | 'settings' | 'operations' | 'sales') => {
  if (!u) return false;
  if (u.role === 'owner') return true;
  const roles = u.role.split(',');
  if (area === 'operations') return roles.includes('operator');
  if (area === 'sales') return roles.includes('sales');
  return false;
};
