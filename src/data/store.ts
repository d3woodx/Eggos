import { useSyncExternalStore } from 'react';
import type { AuditEntry, Data, Settings, User } from '../domain/types';
import { emptyData } from './defaults';

/**
 * مخزن البيانات في المرحلة الحالية: محفوظ في متصفح الجهاز (localStorage).
 * الواجهة كلها تمر عبر هذا الملف، فاستبداله بقاعدة بيانات مركزية (Supabase) لاحقاً
 * لا يتطلب تغيير الشاشات. انظر supabase/schema.sql.
 */
const KEY = 'eggos:data:v1';
const SESSION = 'eggos:session';

type Collections = Exclude<keyof Data, 'version' | 'settings' | 'users' | 'audit'>;
type Item<K extends Collections> = Data[K][number];
type NewItem<K extends Collections> = Omit<Item<K>, 'id' | 'createdAt' | 'createdBy'>;

const LABELS: Record<Collections, string> = {
  flock: 'القطيع', production: 'الإنتاج', feedPurchases: 'شراء علف', feedUsage: 'استهلاك علف',
  sales: 'مبيعات', collections: 'تحصيل', expenses: 'مصروفات', assets: 'أصول وتجهيزات',
  income: 'إيرادات أخرى', adjustments: 'تسوية مخزون', reminders: 'تذكيرات',
};

const load = (): Data => {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw) as Data;
      const base = emptyData();
      return { ...base, ...d, settings: { ...base.settings, ...d.settings } };
    }
  } catch { /* بيانات تالفة: نبدأ من جديد مع الاحتفاظ بالنسخة القديمة */
    const raw = localStorage.getItem(KEY);
    if (raw) localStorage.setItem(KEY + ':corrupt:' + Date.now(), raw);
  }
  return emptyData();
};

let data: Data = load();
let session: string | null = sessionStorage.getItem(SESSION) ?? localStorage.getItem(SESSION);
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const save = (next: Data) => {
  data = next;
  localStorage.setItem(KEY, JSON.stringify(data));
  // نسخة احتياطية تلقائية يومية داخل الجهاز (آخر 7 أيام)
  const day = new Date().toISOString().slice(0, 10);
  const bk = `eggos:backup:${day}`;
  if (!localStorage.getItem(bk)) {
    localStorage.setItem(bk, JSON.stringify(data));
    Object.keys(localStorage).filter((k) => k.startsWith('eggos:backup:')).sort().slice(0, -7).forEach((k) => localStorage.removeItem(k));
  }
  emit();
};

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
const who = () => currentUser()?.displayName ?? 'غير معروف';
const audit = (e: Omit<AuditEntry, 'at' | 'user'>): AuditEntry => ({ at: new Date().toISOString(), user: who(), ...e });

export const currentUser = (): User | undefined => data.users.find((u) => u.username === session);

export const store = {
  get: () => data,
  subscribe: (l: () => void) => { listeners.add(l); return () => listeners.delete(l); },

  add<K extends Collections>(col: K, item: NewItem<K>, summary: string): Item<K> {
    const full = { ...item, id: uid(), createdAt: new Date().toISOString(), createdBy: who() } as Item<K>;
    save({ ...data, [col]: [...(data[col] as Item<K>[]), full], audit: [audit({ action: 'create', entity: LABELS[col], entityId: full.id, summary }), ...data.audit] });
    return full;
  },

  /** لا حذف نهائي: الإلغاء يحفظ الأثر */
  cancel<K extends Collections>(col: K, id: string, reason: string) {
    const list = (data[col] as Item<K>[]).map((x) => (x.id === id ? { ...x, cancelled: { at: new Date().toISOString(), by: who(), reason } } : x));
    save({ ...data, [col]: list, audit: [audit({ action: 'cancel', entity: LABELS[col], entityId: id, summary: `إلغاء: ${reason}` }), ...data.audit] });
  },

  update<K extends Collections>(col: K, id: string, patch: Partial<Item<K>>, summary: string) {
    const list = (data[col] as Item<K>[]).map((x) => (x.id === id ? { ...x, ...patch } : x));
    save({ ...data, [col]: list, audit: [audit({ action: 'update', entity: LABELS[col], entityId: id, summary }), ...data.audit] });
  },

  updateSettings(patch: Partial<Settings>) {
    const changes = Object.keys(patch).join('، ');
    save({ ...data, settings: { ...data.settings, ...patch }, audit: [audit({ action: 'settings', entity: 'الإعدادات', summary: `تعديل: ${changes}` }), ...data.audit] });
  },

  replaceAll(next: Data, summary: string) {
    const users = next.users?.length ? next.users : data.users;
    save({ ...emptyData(), ...next, users, audit: [audit({ action: 'restore', entity: 'البيانات', summary }), ...(next.audit ?? [])] });
  },

  backups: () => Object.keys(localStorage).filter((k) => k.startsWith('eggos:backup:')).sort().reverse().map((k) => k.replace('eggos:backup:', '')),
  restoreBackup(day: string) {
    const raw = localStorage.getItem(`eggos:backup:${day}`);
    if (raw) this.replaceAll(JSON.parse(raw), `استرجاع نسخة ${day}`);
  },

  // ---------- المستخدمون ----------
  async setUser(u: Omit<User, 'passwordHash'> & { password?: string }) {
    const existing = data.users.find((x) => x.username === u.username);
    const passwordHash = u.password ? await hash(u.username, u.password) : existing?.passwordHash ?? '';
    const user: User = { username: u.username, displayName: u.displayName, role: u.role, passwordHash };
    const users = existing ? data.users.map((x) => (x.username === u.username ? user : x)) : [...data.users, user];
    save({ ...data, users, audit: [audit({ action: 'settings', entity: 'المستخدمون', summary: `${existing ? 'تعديل' : 'إضافة'} ${u.displayName}` }), ...data.audit] });
  },
  async login(username: string, password: string, remember: boolean): Promise<boolean> {
    const u = data.users.find((x) => x.username === username.trim());
    if (!u || u.passwordHash !== (await hash(u.username, password))) return false;
    session = u.username;
    (remember ? localStorage : sessionStorage).setItem(SESSION, u.username);
    save({ ...data, audit: [audit({ action: 'login', entity: 'دخول', summary: 'تسجيل دخول' }), ...data.audit] });
    return true;
  },
  logout() {
    session = null;
    localStorage.removeItem(SESSION);
    sessionStorage.removeItem(SESSION);
    emit();
  },
};

async function hash(user: string, pw: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`eggos:${user}:${pw}`));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const useData = () => useSyncExternalStore(store.subscribe, store.get);
export const useUser = () => {
  useSyncExternalStore(store.subscribe, store.get);
  return currentUser();
};

export const can = (u: User | undefined, area: 'finance' | 'settings' | 'operations' | 'sales') => {
  if (!u) return false;
  if (u.role === 'owner') return true;
  if (u.role === 'operator') return area === 'operations';
  return area === 'sales';
};
