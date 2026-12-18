// كل المبالغ بالبيسة (1 ر.ع = 1000 بيسة) لتجنب أخطاء الكسور العشرية.
export type Baisa = number;
export type ISODate = string; // YYYY-MM-DD

export interface Cancellable {
  cancelled?: { at: string; by: string; reason: string };
}

export interface Meta extends Cancellable {
  id: string;
  createdAt: string;
  createdBy: string;
}

export interface Settings {
  farmName: string;
  packSize: number; // 15
  packPrice: Baisa; // 1000
  feedBagKg: number; // 50
  feedBagPrice: Baisa; // 11000
  feedGramsPerHen: number; // 110
  targetRate: number; // 80
  feedAlertKg: number; // 110
  eggAlertEggs: number; // 30
  lowRateDays: number; // 3
  annualRent: Baisa; // 200000
  rentMode: 'annual' | 'monthly';
  costBasis: 'produced' | 'sold';
  openingEggs: number;
  expenseCategories: string[];
}

export type FlockEventType = 'purchase' | 'death' | 'cull' | 'add';
export interface FlockEvent extends Meta {
  date: ISODate;
  type: FlockEventType;
  count: number; // دائماً موجب، والنوع يحدد الإشارة
  breed?: string;
  ageWeeks?: number;
  supplier?: string;
  unitPrice?: Baisa;
  reason?: string;
}

export interface ProductionRecord extends Meta {
  date: ISODate;
  total: number; // إجمالي البيض المنتج
  broken: number; // مكسور / تالف
  dirty: number; // متسخ / غير صالح للبيع
  internal: number; // استهلاك داخلي
  notes?: string;
}

export interface FeedPurchase extends Meta {
  date: ISODate;
  feedType: string;
  supplier?: string;
  bagKg: number;
  bags: number;
  bagPrice: Baisa;
}

export interface FeedUsage extends Meta {
  date: ISODate;
  kg: number; // استهلاك فعلي يلغي المعياري لذلك اليوم
}

export type PayMethod = 'cash' | 'transfer' | 'credit';
export interface Sale extends Meta {
  date: ISODate;
  customer?: string;
  phone?: string;
  unit: 'pack' | 'egg';
  qty: number;
  unitPrice: Baisa;
  discount: Baisa;
  method: PayMethod;
  paid: Baisa; // المحصّل عند البيع
}

export interface Collection extends Meta {
  saleId: string;
  date: ISODate;
  amount: Baisa;
}

export interface Expense extends Meta {
  date: ISODate;
  category: string;
  description: string;
  amount: Baisa;
  method: 'cash' | 'transfer';
  payee?: string;
  attachment?: { name: string; dataUrl: string };
}

export interface AssetPurchase extends Meta {
  date: ISODate;
  item: string;
  amount: Baisa;
  notes?: string;
}

export interface OtherIncome extends Meta {
  date: ISODate;
  description: string;
  amount: Baisa;
}

/** حركات التمويل: رأس مال، مسحوبات المالك، قروض وسدادها */
export type CapitalType = 'capital' | 'drawing' | 'loan' | 'repay';
export interface CapitalMove extends Meta {
  date: ISODate;
  type: CapitalType;
  amount: Baisa;
  method: 'cash' | 'transfer';
  notes?: string;
}

export interface StockAdjustment extends Meta {
  date: ISODate;
  eggs: number; // سالب = نقص (تالف في المخزن/فرق جرد)
  reason: string;
}

export interface Reminder extends Meta {
  date: ISODate;
  title: string;
  done?: boolean;
}

export interface AuditEntry {
  at: string;
  user: string;
  action: 'create' | 'update' | 'cancel' | 'settings' | 'restore' | 'login';
  entity: string;
  entityId?: string;
  summary: string;
}

export interface User {
  username: string;
  displayName: string;
  role: 'owner' | 'operator' | 'sales' | 'operator,sales';
  passwordHash: string;
}

export interface Data {
  version: 1;
  settings: Settings;
  users: User[];
  flock: FlockEvent[];
  production: ProductionRecord[];
  feedPurchases: FeedPurchase[];
  feedUsage: FeedUsage[];
  sales: Sale[];
  collections: Collection[];
  expenses: Expense[];
  assets: AssetPurchase[];
  income: OtherIncome[];
  capital: CapitalMove[];
  adjustments: StockAdjustment[];
  reminders: Reminder[];
  audit: AuditEntry[];
}
