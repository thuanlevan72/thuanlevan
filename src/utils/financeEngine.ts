import type {
  BudgetProgressItem,
  CategoryBreakdownItem,
  CompoundInterestResult,
  FinanceCategory,
  FinanceDatabase,
  FinanceTransaction,
  FinanceWallet,
  MonthlySummary,
  ParsedQuickTransaction,
  Rule503020Summary,
  SixMonthCashflowPoint,
} from './financeTypes.ts';

export const FINANCE_STORAGE_KEY = 'thuan_finance_os_v1';

export const WALLET_KIND_LABELS: Record<FinanceWallet['kind'], string> = {
  cash: 'Tiền mặt',
  bank: 'Ngân hàng',
  ewallet: 'Ví điện tử',
  credit: 'Thẻ tín dụng',
  savings: 'Tiết kiệm / Đầu tư',
};

export const DEFAULT_FINANCE_CATEGORIES: FinanceCategory[] = [
  // Expense - Needs (50%)
  {
    id: 'cat-food',
    name: 'Ăn uống',
    type: 'expense',
    bucket: 'needs',
    color: '#F59E0B',
    keywords: ['an', 'com', 'pho', 'bun', 'banh', 'trua', 'toi', 'sang', 'do an', 'rau', 'thit', 'sieu thi', 'chợ', 'cho'],
  },
  {
    id: 'cat-housing',
    name: 'Nhà ở & Điện nước',
    type: 'expense',
    bucket: 'needs',
    color: '#3B82F6',
    keywords: ['thue nha', 'nha', 'tien phong', 'dien', 'nuoc', 'internet', 'wifi', 'rac', 'chung cu', 'gas'],
  },
  {
    id: 'cat-transport',
    name: 'Đi lại & Xăng xe',
    type: 'expense',
    bucket: 'needs',
    color: '#06B6D4',
    keywords: ['xang', 'do xang', 'grab', 'taxi', 'xe', 'gui xe', 've xe', 'bao duong', 'rua xe', 'bus'],
  },
  {
    id: 'cat-health',
    name: 'Sức khỏe',
    type: 'expense',
    bucket: 'needs',
    color: '#EF4444',
    keywords: ['thuoc', 'kham', 'benh vien', 'bac si', 'nha khoa', 'bao hiem', 'gym', 'the thao'],
  },
  {
    id: 'cat-bills',
    name: 'Hóa đơn & Viễn thông',
    type: 'expense',
    bucket: 'needs',
    color: '#64748B',
    keywords: ['dien thoai', '4g', 'nap the', 'hoa don', 'phi'],
  },
  // Expense - Wants (30%)
  {
    id: 'cat-coffee',
    name: 'Cà phê & Trà sữa',
    type: 'expense',
    bucket: 'wants',
    color: '#D97706',
    keywords: ['cafe', 'ca phe', 'coffee', 'tra sua', 'tra chanh', 'nuoc', 'sinh to', 'matcha'],
  },
  {
    id: 'cat-shopping',
    name: 'Mua sắm',
    type: 'expense',
    bucket: 'wants',
    color: '#EC4899',
    keywords: ['mua', 'shopee', 'lazada', 'tiki', 'ao', 'quan', 'giay', 'my pham', 'phu kien', 'tech', 'dien tu'],
  },
  {
    id: 'cat-entertain',
    name: 'Giải trí & Hẹn hò',
    type: 'expense',
    bucket: 'wants',
    color: '#8B5CF6',
    keywords: ['phim', 'rap', 'netflix', 'spotify', 'game', 'du lich', 'di choi', 'hen ho', 'qua', 'sinh nhat', 'nhau', 'lau', 'bia'],
  },
  {
    id: 'cat-edu',
    name: 'Học tập & Phát triển',
    type: 'expense',
    bucket: 'savings',
    color: '#10B981',
    keywords: ['sach', 'khoa hoc', 'udemy', 'hoc phi', 'tieng anh', 'chatgpt', 'claude', 'cursor', 'copilot', 'domain', 'server'],
  },
  {
    id: 'cat-invest',
    name: 'Tiết kiệm & Đầu tư',
    type: 'expense',
    bucket: 'savings',
    color: '#059669',
    keywords: ['tiet kiem', 'dau tu', 'co phieu', 'chung chi quy', 'vang', 'etf', 'crypto', 'gui tiet kiem'],
  },
  {
    id: 'cat-other-exp',
    name: 'Chi khác',
    type: 'expense',
    bucket: 'wants',
    color: '#94A3B8',
    keywords: [],
  },
  // Income
  {
    id: 'cat-salary',
    name: 'Lương',
    type: 'income',
    color: '#16A34A',
    keywords: ['luong', 'salary', 'nhan luong', 'tam ung'],
  },
  {
    id: 'cat-freelance',
    name: 'Freelance / Dự án',
    type: 'income',
    color: '#0EA5E9',
    keywords: ['freelance', 'du an', 'outsource', 'hoa hong', 'commission', 'khach tra'],
  },
  {
    id: 'cat-bonus',
    name: 'Thưởng & Lãi',
    type: 'income',
    color: '#14B8A6',
    keywords: ['thuong', 'bonus', 'lai', 'co tuc', 'hoan tien', 'cashback', 'li xi', 'duoc tang'],
  },
  {
    id: 'cat-other-inc',
    name: 'Thu khác',
    type: 'income',
    color: '#22C55E',
    keywords: ['thu', 'ban do', 'nhan tien'],
  },
];

function normalizeText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim();
}

export function getTodayIsoLocal(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMonthKey(dateIso: string): string {
  return dateIso.slice(0, 7);
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [yRaw, mRaw] = monthKey.split('-').map(Number);
  const d = new Date(yRaw || 2026, (mRaw || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabelVi(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return `Tháng ${String(m).padStart(2, '0')}/${y}`;
}

export function formatVnd(amount: number, hidden = false): string {
  if (hidden) return '•••••• ₫';
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '-' : '';
  const absFormatted = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${absFormatted} ₫`;
}

export function formatCompactVnd(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}tỷ`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')}tr`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}k`;
  return `${sign}${Math.round(abs)}`;
}

function parseVietnameseAmountToken(rawToken: string): number | null {
  const clean = rawToken.trim().toLowerCase().replace(/\s+/g, '');
  if (!clean) return null;

  // Pattern like "1tr5" or "2tr25" -> 1_500_000, 2_250_000
  const trSplit = clean.match(/^(\d+)(?:tr|trieu|m)(\d{1,3})$/);
  if (trSplit) {
    const whole = Number(trSplit[1]);
    const fracStr = trSplit[2];
    const fracScale = fracStr.length === 1 ? 100_000 : fracStr.length === 2 ? 10_000 : 1_000;
    return whole * 1_000_000 + Number(fracStr) * fracScale;
  }

  // Suffix multiplier
  const multMatch = clean.match(/^(\d+(?:[.,]\d+)?)(ty|b|trieu|tr|m|nghin|ngan|ng|k)$/);
  if (multMatch) {
    const num = Number(multMatch[1].replace(',', '.'));
    if (!Number.isFinite(num) || num <= 0) return null;
    const unit = multMatch[2];
    if (unit === 'ty' || unit === 'b') return Math.round(num * 1_000_000_000);
    if (unit === 'trieu' || unit === 'tr' || unit === 'm') return Math.round(num * 1_000_000);
    return Math.round(num * 1_000);
  }

  // Plain digits with optional thousand separators: 80.000 / 1,250,000 / 45000
  if (/^\d{1,3}(?:[.,]\d{3})+$/.test(clean)) {
    const val = Number(clean.replace(/[.,]/g, ''));
    return val > 0 ? val : null;
  }
  if (/^\d+$/.test(clean)) {
    const val = Number(clean);
    return val >= 100 ? val : val > 0 ? val * 1_000 : null;
  }

  return null;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesKeyword(normalizedText: string, rawKeyword: string): boolean {
  const kw = normalizeText(rawKeyword);
  if (!kw) return false;
  const re = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(kw)}(?:$|[^a-z0-9])`);
  return re.test(normalizedText);
}

const INCOME_HINT_KEYWORDS = [
  'luong',
  'thuong',
  'bonus',
  'freelance',
  'nhan tien',
  'hoan tien',
  'cashback',
  'co tuc',
  'li xi',
  'duoc tang',
  'ban do',
  'khach tra',
  'hoa hong',
  'thu nhap',
  'lai tiet kiem',
];

export function parseVietnameseQuickTransaction(
  rawInput: string,
  wallets: FinanceWallet[],
  categories: FinanceCategory[],
  todayIso = getTodayIsoLocal()
): ParsedQuickTransaction | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // Match amount tokens (prioritize split "1tr5" before plain "1tr", then units/thousand separators)
  const unitRegex = /(\d+(?:tr|trieu|m)\d{1,3}|\d+(?:[.,]\d+)?(?:ty|b|trieu|tr|m|nghin|ngan|ng|k)|\d{1,3}(?:[.,]\d{3})+|\b\d{2,10}\b)/gi;
  const matches = Array.from(trimmed.matchAll(unitRegex));
  if (matches.length === 0) return null;

  // Prefer match with explicit unit or thousand separator; otherwise last number
  const prioritized =
    [...matches].reverse().find((m) => /[a-z.,]/i.test(m[0])) ?? matches[matches.length - 1];
  const rawToken = prioritized[0];
  const amount = parseVietnameseAmountToken(rawToken);
  if (!amount || amount <= 0) return null;

  // Extract clean note by removing amount token and collapsing spaces
  const idx = prioritized.index ?? 0;
  const noteRaw = `${trimmed.slice(0, idx)} ${trimmed.slice(idx + rawToken.length)}`
    .replace(/\b(?:đ|d|vnd|vnđ)\b/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-:,]+|[\s\-:,]+$/g, '')
    .trim();

  const normalized = normalizeText(noteRaw || trimmed);
  const explicitPlus = trimmed.startsWith('+');
  const isIncome =
    explicitPlus || INCOME_HINT_KEYWORDS.some((kw) => matchesKeyword(normalized, kw));
  const txType: 'expense' | 'income' = isIncome ? 'income' : 'expense';

  const typeCats = categories.filter((c) => c.type === txType);
  let matchedCat: FinanceCategory | undefined;
  let bestScore = 0;
  for (const cat of typeCats) {
    for (const kw of cat.keywords) {
      if (matchesKeyword(normalized, kw)) {
        const score = normalizeText(kw).length;
        if (score > bestScore) {
          bestScore = score;
          matchedCat = cat;
        }
      }
    }
  }
  if (!matchedCat) {
    matchedCat =
      typeCats.find((c) => c.id === (txType === 'income' ? 'cat-other-inc' : 'cat-other-exp')) ??
      typeCats[0];
  }

  const defaultWallet = wallets[0]?.id ?? 'w-cash';
  const note =
    noteRaw.length > 0
      ? noteRaw.charAt(0).toUpperCase() + noteRaw.slice(1)
      : matchedCat?.name ?? (txType === 'income' ? 'Thu nhập' : 'Chi tiêu');

  return {
    type: txType,
    amount,
    note,
    categoryId: matchedCat?.id ?? (txType === 'income' ? 'cat-other-inc' : 'cat-other-exp'),
    walletId: defaultWallet,
    date: todayIso,
    rawAmountToken: rawToken,
  };
}

function buildDateInMonth(monthKey: string, day: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const maxDay = new Date(y, m, 0).getDate();
  const clamped = Math.max(1, Math.min(maxDay, day));
  return `${monthKey}-${String(clamped).padStart(2, '0')}`;
}

export function createEmptyFinanceDb(todayIso = getTodayIsoLocal()): FinanceDatabase {
  return {
    version: 1,
    isSampleData: false,
    hideBalances: false,
    wallets: [
      { id: 'w-cash', name: 'Tiền mặt', kind: 'cash', initialBalance: 0, color: '#F59E0B' },
      { id: 'w-bank', name: 'Ngân hàng chính', kind: 'bank', initialBalance: 0, color: '#10B981' },
      { id: 'w-ewallet', name: 'Ví điện tử (MoMo)', kind: 'ewallet', initialBalance: 0, color: '#EC4899' },
    ],
    categories: DEFAULT_FINANCE_CATEGORIES.map((c) => ({ ...c, keywords: [...c.keywords] })),
    transactions: [],
    budgets: [],
    recurring: [],
    debts: [],
    goals: [],
    updatedAt: new Date(`${todayIso}T09:00:00`).toISOString(),
  };
}

export function createSeedFinanceDb(todayIso = getTodayIsoLocal()): FinanceDatabase {
  const curMonth = getMonthKey(todayIso);
  const prev1 = shiftMonthKey(curMonth, -1);
  const prev2 = shiftMonthKey(curMonth, -2);
  const prev3 = shiftMonthKey(curMonth, -3);
  const prev4 = shiftMonthKey(curMonth, -4);
  const prev5 = shiftMonthKey(curMonth, -5);
  const curDay = Number(todayIso.slice(8, 10)) || 15;

  const wallets: FinanceWallet[] = [
    { id: 'w-cash', name: 'Tiền mặt', kind: 'cash', initialBalance: 2_500_000, color: '#F59E0B' },
    { id: 'w-bank', name: 'VCB / Techcombank', kind: 'bank', initialBalance: 48_000_000, color: '#10B981' },
    { id: 'w-ewallet', name: 'MoMo / ZaloPay', kind: 'ewallet', initialBalance: 3_200_000, color: '#EC4899' },
    { id: 'w-savings', name: 'Tích lũy & ETF', kind: 'savings', initialBalance: 65_000_000, color: '#3B82F6' },
  ];

  const txList: FinanceTransaction[] = [];
  const pushTx = (
    id: string,
    type: FinanceTransaction['type'],
    amount: number,
    date: string,
    walletId: string,
    categoryId: string | undefined,
    note: string,
    toWalletId?: string
  ) => {
    txList.push({
      id,
      type,
      amount,
      date,
      walletId,
      toWalletId,
      categoryId,
      note,
      createdAt: `${date}T09:00:00.000Z`,
    });
  };

  // Current month realistic transactions
  pushTx('tx-c-1', 'income', 28_000_000, buildDateInMonth(curMonth, 1), 'w-bank', 'cat-salary', 'Lương tháng này');
  pushTx('tx-c-2', 'income', 5_500_000, buildDateInMonth(curMonth, Math.min(curDay, 12)), 'w-bank', 'cat-freelance', 'Dự án API freelance');
  pushTx('tx-c-3', 'expense', 4_500_000, buildDateInMonth(curMonth, 2), 'w-bank', 'cat-housing', 'Thuê nhà & dịch vụ');
  pushTx('tx-c-4', 'expense', 650_000, buildDateInMonth(curMonth, 5), 'w-bank', 'cat-housing', 'Tiền điện & Internet');
  pushTx('tx-c-5', 'expense', 2_400_000, buildDateInMonth(curMonth, Math.min(curDay, 10)), 'w-ewallet', 'cat-food', 'Ăn uống & đi chợ tuần');
  pushTx('tx-c-6', 'expense', 485_000, buildDateInMonth(curMonth, Math.min(curDay, 14)), 'w-cash', 'cat-coffee', 'Cà phê làm việc cùng team');
  pushTx('tx-c-7', 'expense', 320_000, buildDateInMonth(curMonth, Math.min(curDay, 9)), 'w-cash', 'cat-transport', 'Đổ xăng & gửi xe');
  pushTx('tx-c-8', 'expense', 1_250_000, buildDateInMonth(curMonth, Math.min(curDay, 16)), 'w-ewallet', 'cat-shopping', 'Bàn phím cơ & phụ kiện');
  pushTx('tx-c-9', 'expense', 540_000, buildDateInMonth(curMonth, Math.min(curDay, 11)), 'w-bank', 'cat-edu', 'Gói công cụ AI & sách kỹ thuật');
  pushTx('tx-c-10', 'expense', 850_000, buildDateInMonth(curMonth, Math.min(curDay, 18)), 'w-ewallet', 'cat-entertain', 'Ăn tối & xem phim cuối tuần');
  pushTx('tx-c-11', 'transfer', 6_000_000, buildDateInMonth(curMonth, 3), 'w-bank', undefined, 'Chuyển tích lũy định kỳ', 'w-savings');

  // Prior 5 months summary entries so cashflow chart is alive
  const historyRows: Array<[string, number, number, number, number]> = [
    [prev1, 27_500_000, 3_200_000, 12_800_000, 2_100_000],
    [prev2, 26_000_000, 6_000_000, 11_400_000, 1_850_000],
    [prev3, 26_000_000, 1_500_000, 13_900_000, 2_300_000],
    [prev4, 25_000_000, 4_000_000, 10_600_000, 1_600_000],
    [prev5, 25_000_000, 0, 11_900_000, 1_900_000],
  ];
  historyRows.forEach(([mk, sal, free, fixedExp, varExp], i) => {
    pushTx(`tx-h-${i}-1`, 'income', sal, buildDateInMonth(mk, 1), 'w-bank', 'cat-salary', `Lương ${mk}`);
    if (free > 0) {
      pushTx(`tx-h-${i}-2`, 'income', free, buildDateInMonth(mk, 15), 'w-bank', 'cat-freelance', `Thu dự án ${mk}`);
    }
    pushTx(`tx-h-${i}-3`, 'expense', fixedExp, buildDateInMonth(mk, 5), 'w-bank', 'cat-food', `Sinh hoạt phí ${mk}`);
    pushTx(`tx-h-${i}-4`, 'expense', varExp, buildDateInMonth(mk, 20), 'w-ewallet', 'cat-entertain', `Mua sắm & giải trí ${mk}`);
  });

  return {
    version: 1,
    isSampleData: true,
    hideBalances: false,
    wallets,
    categories: DEFAULT_FINANCE_CATEGORIES.map((c) => ({ ...c, keywords: [...c.keywords] })),
    transactions: txList.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    budgets: [
      { categoryId: 'cat-food', monthlyLimit: 4_500_000 },
      { categoryId: 'cat-coffee', monthlyLimit: 800_000 },
      { categoryId: 'cat-shopping', monthlyLimit: 2_000_000 },
      { categoryId: 'cat-entertain', monthlyLimit: 1_500_000 },
      { categoryId: 'cat-transport', monthlyLimit: 800_000 },
    ],
    recurring: [
      { id: 'rec-salary', title: 'Lương công ty', type: 'income', amount: 28_000_000, walletId: 'w-bank', categoryId: 'cat-salary', dayOfMonth: 1, lastPostedMonth: curMonth },
      { id: 'rec-rent', title: 'Tiền thuê nhà', type: 'expense', amount: 4_500_000, walletId: 'w-bank', categoryId: 'cat-housing', dayOfMonth: 2, lastPostedMonth: curMonth },
      { id: 'rec-net', title: 'Internet & Điện thoại', type: 'expense', amount: 350_000, walletId: 'w-ewallet', categoryId: 'cat-bills', dayOfMonth: 10 },
      { id: 'rec-ai', title: 'Gói Cloud / AI Tools', type: 'expense', amount: 500_000, walletId: 'w-bank', categoryId: 'cat-edu', dayOfMonth: 15 },
    ],
    debts: [
      { id: 'debt-1', personName: 'Minh Anh', direction: 'receivable', totalAmount: 3_000_000, paidAmount: 1_000_000, dueDate: buildDateInMonth(shiftMonthKey(curMonth, 1), 15), note: 'Ứng tiền đặt vé nhóm', settled: false },
      { id: 'debt-2', personName: 'Thẻ tín dụng Techcom', direction: 'payable', totalAmount: 2_200_000, paidAmount: 0, dueDate: buildDateInMonth(shiftMonthKey(curMonth, 1), 5), note: 'Sao kê kỳ trước', settled: false },
    ],
    goals: [
      { id: 'goal-1', name: 'Quỹ khẩn cấp (6 tháng)', targetAmount: 90_000_000, currentAmount: 65_000_000, color: '#10B981' },
      { id: 'goal-2', name: 'Nâng cấp MacBook / PC', targetAmount: 42_000_000, currentAmount: 18_500_000, deadline: buildDateInMonth(shiftMonthKey(curMonth, 4), 28), color: '#3B82F6' },
      { id: 'goal-3', name: 'Chuyến du lịch Nhật Bản', targetAmount: 35_000_000, currentAmount: 9_000_000, deadline: buildDateInMonth(shiftMonthKey(curMonth, 8), 1), color: '#F59E0B' },
    ],
    updatedAt: new Date(`${todayIso}T09:00:00`).toISOString(),
  };
}

export function computeWalletBalances(db: FinanceDatabase): Record<string, number> {
  const balances: Record<string, number> = {};
  for (const w of db.wallets) {
    balances[w.id] = w.initialBalance;
  }
  for (const tx of db.transactions) {
    if (tx.type === 'income') {
      balances[tx.walletId] = (balances[tx.walletId] ?? 0) + tx.amount;
    } else if (tx.type === 'expense') {
      balances[tx.walletId] = (balances[tx.walletId] ?? 0) - tx.amount;
    } else if (tx.type === 'transfer') {
      balances[tx.walletId] = (balances[tx.walletId] ?? 0) - tx.amount;
      if (tx.toWalletId) {
        balances[tx.toWalletId] = (balances[tx.toWalletId] ?? 0) + tx.amount;
      }
    }
  }
  return balances;
}

export function computeNetWorth(db: FinanceDatabase): {
  assets: number;
  receivables: number;
  payables: number;
  netWorth: number;
} {
  const balances = computeWalletBalances(db);
  let assets = 0;
  for (const val of Object.values(balances)) {
    assets += val;
  }
  let receivables = 0;
  let payables = 0;
  for (const d of db.debts) {
    if (d.settled) continue;
    const remain = Math.max(0, d.totalAmount - d.paidAmount);
    if (d.direction === 'receivable') receivables += remain;
    else payables += remain;
  }
  return {
    assets,
    receivables,
    payables,
    netWorth: assets + receivables - payables,
  };
}

export function computeMonthlySummary(db: FinanceDatabase, monthKey: string): MonthlySummary {
  const prevKey = shiftMonthKey(monthKey, -1);
  let income = 0;
  let expense = 0;
  let prevIncome = 0;
  let prevExpense = 0;

  for (const tx of db.transactions) {
    if (tx.type === 'transfer') continue;
    const mk = getMonthKey(tx.date);
    if (mk === monthKey) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    } else if (mk === prevKey) {
      if (tx.type === 'income') prevIncome += tx.amount;
      else prevExpense += tx.amount;
    }
  }

  const net = income - expense;
  const savingsRatePct = income > 0 ? Math.round((net / income) * 100) : 0;
  const incomeDeltaPct = prevIncome > 0 ? Math.round(((income - prevIncome) / prevIncome) * 100) : null;
  const expenseDeltaPct = prevExpense > 0 ? Math.round(((expense - prevExpense) / prevExpense) * 100) : null;

  return {
    monthKey,
    income,
    expense,
    net,
    savingsRatePct,
    prevIncome,
    prevExpense,
    incomeDeltaPct,
    expenseDeltaPct,
  };
}

export function computeCategoryBreakdown(
  db: FinanceDatabase,
  monthKey: string,
  type: 'expense' | 'income'
): CategoryBreakdownItem[] {
  const catMap = new Map(db.categories.map((c) => [c.id, c]));
  const totals = new Map<string, number>();
  let grandTotal = 0;

  for (const tx of db.transactions) {
    if (tx.type !== type || getMonthKey(tx.date) !== monthKey) continue;
    const cid = tx.categoryId ?? (type === 'income' ? 'cat-other-inc' : 'cat-other-exp');
    totals.set(cid, (totals.get(cid) ?? 0) + tx.amount);
    grandTotal += tx.amount;
  }

  const items: CategoryBreakdownItem[] = [];
  for (const [cid, amount] of totals.entries()) {
    const cat = catMap.get(cid);
    items.push({
      categoryId: cid,
      name: cat?.name ?? 'Khác',
      color: cat?.color ?? '#94A3B8',
      bucket: cat?.bucket,
      amount,
      pct: grandTotal > 0 ? Math.round((amount / grandTotal) * 100) : 0,
    });
  }
  return items.sort((a, b) => b.amount - a.amount);
}

export function computeSixMonthCashflow(
  db: FinanceDatabase,
  anchorMonthKey: string
): SixMonthCashflowPoint[] {
  const points: SixMonthCashflowPoint[] = [];
  for (let i = -5; i <= 0; i += 1) {
    const mk = shiftMonthKey(anchorMonthKey, i);
    const [, m] = mk.split('-');
    const summary = computeMonthlySummary(db, mk);
    points.push({
      monthKey: mk,
      label: `T${Number(m)}`,
      income: summary.income,
      expense: summary.expense,
      net: summary.net,
    });
  }
  return points;
}

export function computeBudgetProgress(
  db: FinanceDatabase,
  monthKey: string,
  todayIso = getTodayIsoLocal()
): BudgetProgressItem[] {
  const catMap = new Map(db.categories.map((c) => [c.id, c]));
  const spentMap = new Map<string, number>();
  for (const tx of db.transactions) {
    if (tx.type !== 'expense' || getMonthKey(tx.date) !== monthKey || !tx.categoryId) continue;
    spentMap.set(tx.categoryId, (spentMap.get(tx.categoryId) ?? 0) + tx.amount);
  }

  const [y, m] = monthKey.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const todayMonth = getMonthKey(todayIso);
  const todayDay = Number(todayIso.slice(8, 10)) || 1;
  const daysLeft =
    monthKey === todayMonth
      ? Math.max(1, daysInMonth - todayDay + 1)
      : monthKey > todayMonth
      ? daysInMonth
      : 1;

  return db.budgets
    .map((b) => {
      const cat = catMap.get(b.categoryId);
      const spent = spentMap.get(b.categoryId) ?? 0;
      const remaining = b.monthlyLimit - spent;
      const pct = b.monthlyLimit > 0 ? Math.round((spent / b.monthlyLimit) * 100) : 0;
      const status: BudgetProgressItem['status'] =
        pct >= 100 ? 'over' : pct >= 75 ? 'warn' : 'ok';
      return {
        categoryId: b.categoryId,
        categoryName: cat?.name ?? 'Danh mục',
        color: cat?.color ?? '#64748B',
        monthlyLimit: b.monthlyLimit,
        spent,
        remaining,
        pct,
        status,
        daysLeft,
        safeDailySpend: remaining > 0 ? Math.floor(remaining / daysLeft) : 0,
      };
    })
    .sort((a, b) => b.pct - a.pct);
}

export function computeRule503020(db: FinanceDatabase, monthKey: string): Rule503020Summary {
  const catMap = new Map(db.categories.map((c) => [c.id, c]));
  let income = 0;
  let needs = 0;
  let wants = 0;
  let explicitSavings = 0;

  for (const tx of db.transactions) {
    if (getMonthKey(tx.date) !== monthKey || tx.type === 'transfer') continue;
    if (tx.type === 'income') {
      income += tx.amount;
    } else {
      const bucket = tx.categoryId ? catMap.get(tx.categoryId)?.bucket : 'wants';
      if (bucket === 'needs') needs += tx.amount;
      else if (bucket === 'savings') explicitSavings += tx.amount;
      else wants += tx.amount;
    }
  }

  const netRetained = Math.max(0, income - needs - wants - explicitSavings);
  const totalSavings = explicitSavings + netRetained;

  if (income <= 0) {
    return {
      income: 0,
      needsAmount: needs,
      wantsAmount: wants,
      savingsAmount: explicitSavings,
      needsPct: 0,
      wantsPct: 0,
      savingsPct: 0,
      hasIncome: false,
      statusText: 'Chưa có thu nhập trong tháng này để phân tích tỷ lệ 50/30/20.',
    };
  }

  const needsPct = Math.round((needs / income) * 100);
  const wantsPct = Math.round((wants / income) * 100);
  const savingsPct = Math.round((totalSavings / income) * 100);

  let statusText = 'Cân đối rất tốt! Tỷ lệ tiết kiệm đang đạt hoặc vượt chuẩn 20%.';
  if (needsPct > 55) {
    statusText = 'Chi thiết yếu đang vượt 50% thu nhập — thử rà soát nhà ở, ăn uống hoặc tăng nguồn thu.';
  } else if (wantsPct > 35) {
    statusText = 'Chi mong muốn đang vượt 30% — cân nhắc đặt hạn mức cho mua sắm & giải trí.';
  } else if (savingsPct < 15) {
    statusText = 'Tỷ lệ tiết kiệm dưới 15% — ưu tiên trích tự động 20% ngay khi nhận lương.';
  }

  return {
    income,
    needsAmount: needs,
    wantsAmount: wants,
    savingsAmount: totalSavings,
    needsPct,
    wantsPct,
    savingsPct,
    hasIncome: true,
    statusText,
  };
}

export function computeCompoundInterest(input: {
  principal: number;
  monthlyContribution: number;
  annualRatePct: number;
  years: number;
}): CompoundInterestResult {
  const principal = Math.max(0, Number.isFinite(input.principal) ? input.principal : 0);
  const monthly = Math.max(0, Number.isFinite(input.monthlyContribution) ? input.monthlyContribution : 0);
  const rate = Math.max(0, Number.isFinite(input.annualRatePct) ? input.annualRatePct : 0);
  const years = Math.max(1, Math.min(50, Math.round(Number.isFinite(input.years) ? input.years : 1)));

  const months = years * 12;
  const r = rate / 100 / 12;
  let balance = principal;
  for (let i = 0; i < months; i += 1) {
    balance = balance * (1 + r) + monthly;
  }
  const finalAmount = Math.round(balance);
  const totalContributed = Math.round(principal + monthly * months);
  return {
    finalAmount,
    totalContributed,
    totalInterest: Math.max(0, finalAmount - totalContributed),
  };
}

function csvEscape(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateFinanceCsv(db: FinanceDatabase, monthKey?: string): string {
  const walletMap = new Map(db.wallets.map((w) => [w.id, w.name]));
  const catMap = new Map(db.categories.map((c) => [c.id, c.name]));

  const rows = db.transactions
    .filter((tx) => (!monthKey ? true : getMonthKey(tx.date) === monthKey))
    .map((tx) => [
      csvEscape(tx.date),
      csvEscape(tx.type === 'income' ? 'Thu' : tx.type === 'expense' ? 'Chi' : 'Chuyển ví'),
      csvEscape(tx.amount),
      csvEscape(
        tx.type === 'transfer'
          ? 'Chuyển ví'
          : catMap.get(tx.categoryId ?? '') ?? 'Khác'
      ),
      csvEscape(walletMap.get(tx.walletId) ?? tx.walletId),
      csvEscape(tx.toWalletId ? walletMap.get(tx.toWalletId) ?? tx.toWalletId : ''),
      csvEscape(tx.note),
    ]);

  const header = ['Ngày', 'Loại', 'Số tiền (VND)', 'Danh mục', 'Ví nguồn', 'Ví đích', 'Ghi chú'];
  return '\uFEFF' + [header.map(csvEscape).join(','), ...rows.map((r) => r.join(','))].join('\r\n');
}

export function validateImportedFinanceDb(raw: unknown): FinanceDatabase | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<FinanceDatabase>;
  if (!Array.isArray(obj.wallets) || obj.wallets.length === 0) return null;
  if (!Array.isArray(obj.categories) || obj.categories.length === 0) return null;
  if (!Array.isArray(obj.transactions)) return null;

  return {
    version: 1,
    isSampleData: Boolean(obj.isSampleData),
    hideBalances: Boolean(obj.hideBalances),
    wallets: obj.wallets.filter((w) => w && typeof w.id === 'string' && typeof w.name === 'string'),
    categories: obj.categories.filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string'),
    transactions: obj.transactions.filter(
      (t) =>
        t &&
        typeof t.id === 'string' &&
        typeof t.amount === 'number' &&
        Number.isFinite(t.amount) &&
        t.amount > 0 &&
        typeof t.date === 'string'
    ),
    budgets: Array.isArray(obj.budgets) ? obj.budgets : [],
    recurring: Array.isArray(obj.recurring) ? obj.recurring : [],
    debts: Array.isArray(obj.debts) ? obj.debts : [],
    goals: Array.isArray(obj.goals) ? obj.goals : [],
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
  };
}

export function loadFinanceDb(): FinanceDatabase {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createSeedFinanceDb();
  }
  try {
    const raw = window.localStorage.getItem(FINANCE_STORAGE_KEY);
    if (!raw) return createSeedFinanceDb();
    const parsed = validateImportedFinanceDb(JSON.parse(raw));
    return parsed ?? createSeedFinanceDb();
  } catch {
    return createSeedFinanceDb();
  }
}

export function saveFinanceDb(db: FinanceDatabase): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(FINANCE_STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignore storage quota errors
  }
}
