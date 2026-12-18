import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// القيم الافتراضية عامة بطبيعتها (مفتاح publishable)، والحماية الفعلية من صلاحيات RLS في قاعدة البيانات.
// متغيرات البيئة تتقدّم عليها إن وُجدت. ضع VITE_LOCAL_ONLY=1 لتشغيل الوضع المحلي فقط.
const local = import.meta.env.VITE_LOCAL_ONLY === '1';
const url = local ? undefined : import.meta.env.VITE_SUPABASE_URL || 'https://cfwwueoxkovtzbcjpabc.supabase.co';
const key = local ? undefined : import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_4CLcF7SL5Fjpt7AESoZ89Q_L3z7KnTJ';

/** موجود فقط إذا ضُبطت متغيرات Supabase؛ بدونها يعمل الموقع بالحفظ المحلي */
export const sb: SupabaseClient | null = url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } }) : null;
export const isCloud = !!sb;

export const COLLECTIONS = ['flock', 'production', 'feedPurchases', 'feedUsage', 'sales', 'collections', 'expenses', 'assets', 'income', 'capital', 'adjustments', 'reminders'] as const;

export interface RecordRow {
  id: string;
  farm_id: string;
  collection: (typeof COLLECTIONS)[number];
  date: string | null;
  payload: Record<string, unknown>;
  created_at: string;
  created_by_name: string;
  cancelled_at: string | null;
  cancelled_by_name: string | null;
  cancel_reason: string | null;
}
