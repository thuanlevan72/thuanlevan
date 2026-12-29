export type FinanceWalletKind = 'cash' | 'bank' | 'ewallet' | 'credit' | 'savings';

export type BudgetBucket = 'needs' | 'wants' | 'savings';

export type FinanceTxType = 'expense' | 'income' | 'transfer';

export type FinanceSubTab = 'overview' | 'budgets' | 'wallets' | 'goals';

export interface FinanceWallet {
  id: string;
  name: string;
  kind: FinanceWalletKind;
  initialBalance: number;
  color: string;
}

export interface FinanceCategory {
  id: string;
  name: string;
  type: 'expense' | 'income';
  bucket?: BudgetBucket;
  color: string;
  keywords: string[];
}

export interface FinanceTransaction {
  id: string;
  type: FinanceTxType;
  amount: number;
  date: string; // YYYY-MM-DD
  walletId: string;
  toWalletId?: string;
  categoryId?: string;
  note: string;
  createdAt: string;
}

export interface FinanceBudget {
  categoryId: string;
  monthlyLimit: number;
}

export interface FinanceRecurringItem {
  id: string;
  title: string;
  type: 'expense' | 'income';
  amount: number;
  walletId: string;
  categoryId: string;
  dayOfMonth: number; // 1..28
  lastPostedMonth?: string; // YYYY-MM
}

export interface FinanceDebt {
  id: string;
  personName: string;
  direction: 'receivable' | 'payable'; // receivable = người khác nợ mình, payable = mình đang nợ
  totalAmount: number;
  paidAmount: number;
  dueDate?: string; // YYYY-MM-DD
  note?: string;
  settled: boolean;
}

export interface FinanceGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline?: string; // YYYY-MM-DD
  color: string;
}

export interface FinanceDatabase {
  version: 1;
  isSampleData: boolean;
  hideBalances: boolean;
  wallets: FinanceWallet[];
  categories: FinanceCategory[];
  transactions: FinanceTransaction[];
  budgets: FinanceBudget[];
  recurring: FinanceRecurringItem[];
  debts: FinanceDebt[];
  goals: FinanceGoal[];
  updatedAt: string;
}

export interface ParsedQuickTransaction {
  type: 'expense' | 'income';
  amount: number;
  note: string;
  categoryId: string;
  walletId: string;
  date: string;
  rawAmountToken: string;
}

export interface MonthlySummary {
  monthKey: string;
  income: number;
  expense: number;
  net: number;
  savingsRatePct: number;
  prevIncome: number;
  prevExpense: number;
  incomeDeltaPct: number | null;
  expenseDeltaPct: number | null;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  color: string;
  bucket?: BudgetBucket;
  amount: number;
  pct: number;
}

export interface SixMonthCashflowPoint {
  monthKey: string;
  label: string;
  income: number;
  expense: number;
  net: number;
}

export interface BudgetProgressItem {
  categoryId: string;
  categoryName: string;
  color: string;
  monthlyLimit: number;
  spent: number;
  remaining: number;
  pct: number;
  status: 'ok' | 'warn' | 'over';
  daysLeft: number;
  safeDailySpend: number;
}

export interface Rule503020Summary {
  income: number;
  needsAmount: number;
  wantsAmount: number;
  savingsAmount: number;
  needsPct: number;
  wantsPct: number;
  savingsPct: number;
  hasIncome: boolean;
  statusText: string;
}

export interface CompoundInterestResult {
  finalAmount: number;
  totalContributed: number;
  totalInterest: number;
}
