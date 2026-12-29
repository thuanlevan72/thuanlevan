import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  Landmark,
  Pencil,
  PiggyBank,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  Sparkles,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Undo2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import {
  computeBudgetProgress,
  computeCategoryBreakdown,
  computeCompoundInterest,
  computeMonthlySummary,
  computeNetWorth,
  computeRule503020,
  computeSixMonthCashflow,
  computeWalletBalances,
  createEmptyFinanceDb,
  createSeedFinanceDb,
  formatMonthLabelVi,
  formatVnd,
  generateFinanceCsv,
  getMonthKey,
  getTodayIsoLocal,
  loadFinanceDb,
  parseVietnameseQuickTransaction,
  saveFinanceDb,
  shiftMonthKey,
  validateImportedFinanceDb,
  WALLET_KIND_LABELS,
} from '../../utils/financeEngine.ts';
import type {
  FinanceDatabase,
  FinanceDebt,
  FinanceGoal,
  FinanceRecurringItem,
  FinanceSubTab,
  FinanceTransaction,
  FinanceTxType,
  FinanceWallet,
} from '../../utils/financeTypes.ts';
import type { ThemeMode } from '../../utils/portfolioLogic.ts';
import { CashflowSixMonthChart, ExpenseDonutChart } from './FinanceCharts.tsx';

interface FinanceAppViewProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const AMOUNT_CHIPS = [20_000, 50_000, 100_000, 500_000, 1_000_000];
const WALLET_COLORS = ['#10B981', '#3B82F6', '#F59E0B', '#EC4899', '#8B5CF6', '#06B6D4'];

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function formatDateGroupLabel(dateIso: string, todayIso: string): string {
  if (dateIso === todayIso) return `Hôm nay · ${dateIso.slice(8, 10)}/${dateIso.slice(5, 7)}`;
  const [ty, tm, td] = todayIso.split('-').map(Number);
  const yest = new Date(ty, tm - 1, td - 1);
  const yestIso = getTodayIsoLocal(yest);
  if (dateIso === yestIso) return `Hôm qua · ${dateIso.slice(8, 10)}/${dateIso.slice(5, 7)}`;
  return `${dateIso.slice(8, 10)}/${dateIso.slice(5, 7)}/${dateIso.slice(0, 4)}`;
}

export const FinanceAppView: React.FC<FinanceAppViewProps> = () => {
  const todayIso = useMemo(() => getTodayIsoLocal(), []);
  const currentMonthKey = useMemo(() => getMonthKey(todayIso), [todayIso]);

  const [db, setDb] = useState<FinanceDatabase>(() => loadFinanceDb());
  const [activeTab, setActiveTab] = useState<FinanceSubTab>('overview');
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);

  // Quick-add 3-second input
  const [quickInput, setQuickInput] = useState('');
  const [showFullForm, setShowFullForm] = useState(false);

  // Structured transaction form / edit modal state
  const [editingTx, setEditingTx] = useState<FinanceTransaction | null>(null);
  const [txType, setTxType] = useState<FinanceTxType>('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txWalletId, setTxWalletId] = useState(db.wallets[0]?.id ?? 'w-cash');
  const [txToWalletId, setTxToWalletId] = useState(db.wallets[1]?.id ?? db.wallets[0]?.id ?? 'w-bank');
  const [txCategoryId, setTxCategoryId] = useState('cat-food');
  const [txDate, setTxDate] = useState(todayIso);
  const [txNote, setTxNote] = useState('');

  // Ledger filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | FinanceTxType>('all');
  const [filterWallet, setFilterWallet] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');

  // Toast + undo deleted transaction
  const [toast, setToast] = useState<{ msg: string; undoTx?: FinanceTransaction } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  // Budget form
  const [budgetCatId, setBudgetCatId] = useState('cat-food');
  const [budgetLimitInput, setBudgetLimitInput] = useState('');

  // Wallet form
  const [newWalletName, setNewWalletName] = useState('');
  const [newWalletKind, setNewWalletKind] = useState<FinanceWallet['kind']>('bank');
  const [newWalletBalance, setNewWalletBalance] = useState('');

  // Recurring form
  const [recTitle, setRecTitle] = useState('');
  const [recType, setRecType] = useState<'expense' | 'income'>('expense');
  const [recAmount, setRecAmount] = useState('');
  const [recCatId, setRecCatId] = useState('cat-bills');
  const [recDay, setRecDay] = useState('5');

  // Debt form
  const [debtPerson, setDebtPerson] = useState('');
  const [debtDir, setDebtDir] = useState<'receivable' | 'payable'>('receivable');
  const [debtAmount, setDebtAmount] = useState('');
  const [debtDue, setDebtDue] = useState('');
  const [debtNote, setDebtNote] = useState('');

  // Goal form
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalCurrent, setGoalCurrent] = useState('');

  // Compound interest calculator
  const [ciPrincipal, setCiPrincipal] = useState('20000000');
  const [ciMonthly, setCiMonthly] = useState('5000000');
  const [ciRate, setCiRate] = useState('8');
  const [ciYears, setCiYears] = useState('10');

  useEffect(() => {
    saveFinanceDb(db);
  }, [db]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (msg: string, undoTx?: FinanceTransaction) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ msg, undoTx });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 5000);
  };

  const updateDb = (updater: (prev: FinanceDatabase) => FinanceDatabase) => {
    setDb((prev) => ({
      ...updater(prev),
      updatedAt: new Date().toISOString(),
    }));
  };

  const hidden = db.hideBalances;
  const walletMap = useMemo(() => new Map(db.wallets.map((w) => [w.id, w])), [db.wallets]);
  const catMap = useMemo(() => new Map(db.categories.map((c) => [c.id, c])), [db.categories]);

  const walletBalances = useMemo(() => computeWalletBalances(db), [db]);
  const netWorthInfo = useMemo(() => computeNetWorth(db), [db]);
  const summary = useMemo(() => computeMonthlySummary(db, selectedMonth), [db, selectedMonth]);
  const expenseBreakdown = useMemo(
    () => computeCategoryBreakdown(db, selectedMonth, 'expense'),
    [db, selectedMonth]
  );
  const sixMonthPoints = useMemo(
    () => computeSixMonthCashflow(db, selectedMonth),
    [db, selectedMonth]
  );
  const budgetProgress = useMemo(
    () => computeBudgetProgress(db, selectedMonth, todayIso),
    [db, selectedMonth, todayIso]
  );
  const rule503020 = useMemo(() => computeRule503020(db, selectedMonth), [db, selectedMonth]);
  const compoundResult = useMemo(
    () =>
      computeCompoundInterest({
        principal: Number(ciPrincipal) || 0,
        monthlyContribution: Number(ciMonthly) || 0,
        annualRatePct: Number(ciRate) || 0,
        years: Number(ciYears) || 1,
      }),
    [ciPrincipal, ciMonthly, ciRate, ciYears]
  );

  const quickParsed = useMemo(
    () => parseVietnameseQuickTransaction(quickInput, db.wallets, db.categories, todayIso),
    [quickInput, db.wallets, db.categories, todayIso]
  );

  const filteredTx = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return db.transactions
      .filter((tx) => getMonthKey(tx.date) === selectedMonth)
      .filter((tx) => (filterType === 'all' ? true : tx.type === filterType))
      .filter((tx) =>
        filterWallet === 'all' ? true : tx.walletId === filterWallet || tx.toWalletId === filterWallet
      )
      .filter((tx) => (filterCategory === 'all' ? true : tx.categoryId === filterCategory))
      .filter((tx) => {
        if (!q) return true;
        const catName = catMap.get(tx.categoryId ?? '')?.name.toLowerCase() ?? '';
        const wName = walletMap.get(tx.walletId)?.name.toLowerCase() ?? '';
        return tx.note.toLowerCase().includes(q) || catName.includes(q) || wName.includes(q);
      })
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt.localeCompare(a.createdAt)));
  }, [db.transactions, selectedMonth, filterType, filterWallet, filterCategory, searchQuery, catMap, walletMap]);

  const groupedTx = useMemo(() => {
    const groups: Array<{ date: string; net: number; items: FinanceTransaction[] }> = [];
    const map = new Map<string, { date: string; net: number; items: FinanceTransaction[] }>();
    for (const tx of filteredTx) {
      let g = map.get(tx.date);
      if (!g) {
        g = { date: tx.date, net: 0, items: [] };
        map.set(tx.date, g);
        groups.push(g);
      }
      g.items.push(tx);
      if (tx.type === 'income') g.net += tx.amount;
      else if (tx.type === 'expense') g.net -= tx.amount;
    }
    return groups;
  }, [filteredTx]);

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickParsed) return;
    const newTx: FinanceTransaction = {
      id: makeId('tx'),
      type: quickParsed.type,
      amount: quickParsed.amount,
      date: quickParsed.date,
      walletId: db.wallets[0]?.id ?? quickParsed.walletId,
      categoryId: quickParsed.categoryId,
      note: quickParsed.note,
      createdAt: new Date().toISOString(),
    };
    updateDb((prev) => ({
      ...prev,
      transactions: [newTx, ...prev.transactions],
    }));
    setSelectedMonth(getMonthKey(newTx.date));
    setQuickInput('');
    showToast(
      `Đã ghi ${newTx.type === 'income' ? '+' : '-'}${formatVnd(newTx.amount)} · ${newTx.note}`
    );
  };

  const resetTxForm = (nextType: FinanceTxType = 'expense') => {
    setEditingTx(null);
    setTxType(nextType);
    setTxAmount('');
    setTxWalletId(db.wallets[0]?.id ?? 'w-cash');
    setTxToWalletId(db.wallets[1]?.id ?? db.wallets[0]?.id ?? 'w-bank');
    setTxCategoryId(nextType === 'income' ? 'cat-salary' : 'cat-food');
    setTxDate(todayIso);
    setTxNote('');
  };

  const handleOpenEditTx = (tx: FinanceTransaction) => {
    setEditingTx(tx);
    setTxType(tx.type);
    setTxAmount(String(tx.amount));
    setTxWalletId(tx.walletId);
    setTxToWalletId(tx.toWalletId ?? db.wallets[1]?.id ?? tx.walletId);
    setTxCategoryId(tx.categoryId ?? (tx.type === 'income' ? 'cat-salary' : 'cat-food'));
    setTxDate(tx.date);
    setTxNote(tx.note);
    setShowFullForm(true);
  };

  const handleSaveStructuredTx = (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = Number(txAmount.replace(/[^\d]/g, ''));
    if (!Number.isFinite(amountNum) || amountNum <= 0) return;
    if (txType === 'transfer' && txWalletId === txToWalletId) {
      showToast('Ví nguồn và ví đích phải khác nhau.');
      return;
    }

    const txRecord: FinanceTransaction = {
      id: editingTx?.id ?? makeId('tx'),
      type: txType,
      amount: amountNum,
      date: txDate || todayIso,
      walletId: txWalletId,
      toWalletId: txType === 'transfer' ? txToWalletId : undefined,
      categoryId: txType === 'transfer' ? undefined : txCategoryId,
      note:
        txNote.trim() ||
        (txType === 'transfer'
          ? 'Chuyển tiền nội bộ'
          : catMap.get(txCategoryId)?.name ?? 'Giao dịch'),
      createdAt: editingTx?.createdAt ?? new Date().toISOString(),
    };

    updateDb((prev) => ({
      ...prev,
      transactions: editingTx
        ? prev.transactions.map((t) => (t.id === editingTx.id ? txRecord : t))
        : [txRecord, ...prev.transactions],
    }));
    setSelectedMonth(getMonthKey(txRecord.date));
    setShowFullForm(false);
    resetTxForm();
    showToast(editingTx ? 'Đã cập nhật giao dịch.' : 'Đã thêm giao dịch mới.');
  };

  const handleDeleteTx = (tx: FinanceTransaction) => {
    updateDb((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== tx.id),
    }));
    showToast(`Đã xóa "${tx.note}"`, tx);
  };

  const handleUndoDelete = () => {
    if (!toast?.undoTx) return;
    const restored = toast.undoTx;
    updateDb((prev) => ({
      ...prev,
      transactions: [restored, ...prev.transactions],
    }));
    setToast(null);
  };

  const handleDuplicateTx = (tx: FinanceTransaction) => {
    const dup: FinanceTransaction = {
      ...tx,
      id: makeId('tx'),
      date: todayIso,
      createdAt: new Date().toISOString(),
    };
    updateDb((prev) => ({
      ...prev,
      transactions: [dup, ...prev.transactions],
    }));
    showToast(`Đã nhân bản "${tx.note}" vào hôm nay.`);
  };

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const limit = Number(budgetLimitInput.replace(/[^\d]/g, ''));
    if (!limit || limit <= 0) return;
    updateDb((prev) => {
      const exists = prev.budgets.some((b) => b.categoryId === budgetCatId);
      return {
        ...prev,
        budgets: exists
          ? prev.budgets.map((b) =>
              b.categoryId === budgetCatId ? { ...b, monthlyLimit: limit } : b
            )
          : [...prev.budgets, { categoryId: budgetCatId, monthlyLimit: limit }],
      };
    });
    setBudgetLimitInput('');
    showToast('Đã lưu hạn mức ngân sách.');
  };

  const handleAddWallet = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newWalletName.trim();
    if (!name) return;
    const bal = Number(newWalletBalance.replace(/[^\d-]/g, '')) || 0;
    const color = WALLET_COLORS[db.wallets.length % WALLET_COLORS.length];
    updateDb((prev) => ({
      ...prev,
      wallets: [
        ...prev.wallets,
        { id: makeId('w'), name, kind: newWalletKind, initialBalance: bal, color },
      ],
    }));
    setNewWalletName('');
    setNewWalletBalance('');
    showToast(`Đã thêm ví "${name}".`);
  };

  const handlePostRecurring = (item: FinanceRecurringItem) => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const maxDay = new Date(y, m, 0).getDate();
    const date = `${selectedMonth}-${String(Math.min(maxDay, Math.max(1, item.dayOfMonth))).padStart(2, '0')}`;
    const newTx: FinanceTransaction = {
      id: makeId('tx'),
      type: item.type,
      amount: item.amount,
      date,
      walletId: item.walletId,
      categoryId: item.categoryId,
      note: `${item.title} (Định kỳ)`,
      createdAt: new Date().toISOString(),
    };
    updateDb((prev) => ({
      ...prev,
      transactions: [newTx, ...prev.transactions],
      recurring: prev.recurring.map((r) =>
        r.id === item.id ? { ...r, lastPostedMonth: selectedMonth } : r
      ),
    }));
    showToast(`Đã ghi sổ định kỳ "${item.title}".`);
  };

  const handleAddRecurring = (e: React.FormEvent) => {
    e.preventDefault();
    const title = recTitle.trim();
    const amount = Number(recAmount.replace(/[^\d]/g, ''));
    if (!title || !amount) return;
    const item: FinanceRecurringItem = {
      id: makeId('rec'),
      title,
      type: recType,
      amount,
      walletId: db.wallets[0]?.id ?? 'w-cash',
      categoryId: recCatId,
      dayOfMonth: Math.max(1, Math.min(28, Number(recDay) || 5)),
    };
    updateDb((prev) => ({ ...prev, recurring: [...prev.recurring, item] }));
    setRecTitle('');
    setRecAmount('');
    showToast(`Đã thêm khoản định kỳ "${title}".`);
  };

  const handleAddDebt = (e: React.FormEvent) => {
    e.preventDefault();
    const person = debtPerson.trim();
    const amount = Number(debtAmount.replace(/[^\d]/g, ''));
    if (!person || !amount) return;
    const debt: FinanceDebt = {
      id: makeId('debt'),
      personName: person,
      direction: debtDir,
      totalAmount: amount,
      paidAmount: 0,
      dueDate: debtDue || undefined,
      note: debtNote.trim() || undefined,
      settled: false,
    };
    updateDb((prev) => ({ ...prev, debts: [debt, ...prev.debts] }));
    setDebtPerson('');
    setDebtAmount('');
    setDebtDue('');
    setDebtNote('');
    showToast(`Đã ghi sổ công nợ với ${person}.`);
  };

  const handleSettleDebt = (debt: FinanceDebt) => {
    const remaining = Math.max(0, debt.totalAmount - debt.paidAmount);
    const tx: FinanceTransaction | null =
      remaining > 0 && db.wallets[0]
        ? {
            id: makeId('tx'),
            type: debt.direction === 'receivable' ? 'income' : 'expense',
            amount: remaining,
            date: todayIso,
            walletId: db.wallets[0].id,
            categoryId: debt.direction === 'receivable' ? 'cat-other-inc' : 'cat-other-exp',
            note:
              debt.direction === 'receivable'
                ? `Thu hồi nợ từ ${debt.personName}`
                : `Trả nợ ${debt.personName}`,
            createdAt: new Date().toISOString(),
          }
        : null;
    updateDb((prev) => ({
      ...prev,
      debts: prev.debts.map((d) =>
        d.id === debt.id ? { ...d, paidAmount: d.totalAmount, settled: true } : d
      ),
      transactions: tx ? [tx, ...prev.transactions] : prev.transactions,
    }));
    showToast(`Đã tất toán công nợ "${debt.personName}".`);
  };

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const name = goalName.trim();
    const target = Number(goalTarget.replace(/[^\d]/g, ''));
    const current = Number(goalCurrent.replace(/[^\d]/g, '')) || 0;
    if (!name || !target) return;
    const goal: FinanceGoal = {
      id: makeId('goal'),
      name,
      targetAmount: target,
      currentAmount: Math.min(target, current),
      color: WALLET_COLORS[db.goals.length % WALLET_COLORS.length],
    };
    updateDb((prev) => ({ ...prev, goals: [...prev.goals, goal] }));
    setGoalName('');
    setGoalTarget('');
    setGoalCurrent('');
    showToast(`Đã tạo mục tiêu "${name}".`);
  };

  const handleContributeGoal = (goal: FinanceGoal, amount: number) => {
    const tx: FinanceTransaction | null = db.wallets[0]
      ? {
          id: makeId('tx'),
          type: 'expense',
          amount,
          date: todayIso,
          walletId: db.wallets[0].id,
          categoryId: 'cat-invest',
          note: `Nạp mục tiêu: ${goal.name}`,
          createdAt: new Date().toISOString(),
        }
      : null;
    updateDb((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goal.id
          ? { ...g, currentAmount: Math.min(g.targetAmount, g.currentAmount + amount) }
          : g
      ),
      transactions: tx ? [tx, ...prev.transactions] : prev.transactions,
    }));
    showToast(`Đã nạp +${formatVnd(amount)} vào "${goal.name}".`);
  };

  const handleExportCsv = () => {
    const csv = generateFinanceCsv(db, selectedMonth);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tai-chinh-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tai-chinh-backup-${todayIso}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = validateImportedFinanceDb(JSON.parse(await file.text()));
      if (!parsed) {
        showToast('File JSON không đúng định dạng sao lưu Tài Chính.');
        return;
      }
      setDb(parsed);
      showToast(`Đã khôi phục ${parsed.transactions.length} giao dịch.`);
    } catch {
      showToast('Không thể đọc file JSON.');
    }
    e.target.value = '';
  };

  const subTabs: Array<{ id: FinanceSubTab; label: string; Icon: typeof BarChart3 }> = [
    { id: 'overview', label: 'Tổng Quan & Sổ', Icon: BarChart3 },
    { id: 'budgets', label: 'Ngân Sách & 50/30/20', Icon: PiggyBank },
    { id: 'wallets', label: 'Ví, Định Kỳ & Nợ', Icon: Landmark },
    { id: 'goals', label: 'Mục Tiêu & Dữ Liệu', Icon: Target },
  ];

  const availableCatsForForm = db.categories.filter(
    (c) => c.type === (txType === 'income' ? 'income' : 'expense')
  );

  return (
    <div data-testid="finance-app" className="space-y-4 text-[var(--ux-ink)]">
      {/* Header Control Bar */}
      <div className="ux-liquid-glass rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="inline-flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[var(--ux-accent-soft)] text-[var(--ux-accent)] inline-flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </span>
            <h1 className="font-sans text-lg sm:text-xl font-bold tracking-tight truncate">
              Quản Lý Tài Chính
            </h1>
          </div>
          <p className="text-xs text-[var(--ux-ink-2)]">
            Ghi nhanh 3 giây · Đa ví · Ngân sách 50/30/20 · Định kỳ · Công nợ · Lưu cục bộ riêng tư
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-[var(--ux-line)] bg-[var(--ux-surface)]/80 p-0.5">
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
              aria-label="Tháng trước"
              className="p-1.5 rounded-lg hover:bg-[var(--ux-surface-2)] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedMonth(currentMonthKey)}
              className="px-2.5 text-xs font-mono font-semibold whitespace-nowrap cursor-pointer"
              title="Bấm để về tháng hiện tại"
            >
              {formatMonthLabelVi(selectedMonth)}
            </button>
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
              aria-label="Tháng sau"
              className="p-1.5 rounded-lg hover:bg-[var(--ux-surface-2)] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            data-testid="finance-privacy-toggle"
            onClick={() => updateDb((prev) => ({ ...prev, hideBalances: !prev.hideBalances }))}
            className="ux-liquid-pill inline-flex items-center gap-1.5 rounded-xl px-3 h-9 text-xs font-medium cursor-pointer"
          >
            {hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{hidden ? 'Hiện số dư' : 'Ẩn số dư'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              resetTxForm('expense');
              setShowFullForm((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ux-accent)] text-[var(--ux-accent-ink)] hover:opacity-90 px-3.5 h-9 text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Ghi chi tiết</span>
          </button>
        </div>
      </div>

      {/* Sample Data Banner */}
      {db.isSampleData && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-amber-800 dark:text-amber-200">
            Đang hiển thị <strong>dữ liệu mẫu</strong> để bạn xem thử biểu đồ &amp; ngân sách. Toàn bộ dữ liệu chỉ lưu trên trình duyệt của bạn.
          </span>
          <button
            type="button"
            data-testid="finance-reset-empty-btn"
            onClick={() => {
              setDb(createEmptyFinanceDb(todayIso));
              showToast('Đã xóa dữ liệu mẫu — sẵn sàng bắt đầu sổ trống!');
            }}
            className="rounded-lg bg-amber-600 hover:bg-amber-500 text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
          >
            Xóa mẫu để dùng thật
          </button>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="ux-liquid-glass rounded-2xl p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[var(--ux-ink-2)]">
            <span>Tài sản ròng</span>
            <Wallet className="w-3.5 h-3.5 text-[var(--ux-accent)]" />
          </div>
          <div className="font-mono text-base sm:text-xl font-bold tabular-nums truncate">
            {formatVnd(netWorthInfo.netWorth, hidden)}
          </div>
          <div className="text-[10px] text-[var(--ux-ink-3)] font-mono truncate">
            Ví {formatVnd(netWorthInfo.assets, hidden)}
          </div>
        </div>

        <div className="ux-liquid-glass rounded-2xl p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[var(--ux-ink-2)]">
            <span>Thu tháng này</span>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <div className="font-mono text-base sm:text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 truncate">
            {formatVnd(summary.income, hidden)}
          </div>
          <div className="text-[10px] text-[var(--ux-ink-3)] font-mono">
            {summary.incomeDeltaPct === null
              ? 'Chưa có tháng trước'
              : `${summary.incomeDeltaPct >= 0 ? '+' : ''}${summary.incomeDeltaPct}% vs tháng trước`}
          </div>
        </div>

        <div className="ux-liquid-glass rounded-2xl p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[var(--ux-ink-2)]">
            <span>Chi tháng này</span>
            <TrendingDown className="w-3.5 h-3.5 text-rose-500" />
          </div>
          <div className="font-mono text-base sm:text-xl font-bold tabular-nums text-rose-600 dark:text-rose-400 truncate">
            {formatVnd(summary.expense, hidden)}
          </div>
          <div className="text-[10px] text-[var(--ux-ink-3)] font-mono">
            {summary.expenseDeltaPct === null
              ? 'Chưa có tháng trước'
              : `${summary.expenseDeltaPct >= 0 ? '+' : ''}${summary.expenseDeltaPct}% vs tháng trước`}
          </div>
        </div>

        <div className="ux-liquid-glass rounded-2xl p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[var(--ux-ink-2)]">
            <span>Dư &amp; Tiết kiệm</span>
            <PiggyBank className="w-3.5 h-3.5 text-sky-500" />
          </div>
          <div
            className={`font-mono text-base sm:text-xl font-bold tabular-nums truncate ${
              summary.net >= 0
                ? 'text-sky-600 dark:text-sky-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {summary.net >= 0 && !hidden ? '+' : ''}
            {formatVnd(summary.net, hidden)}
          </div>
          <div className="text-[10px] text-[var(--ux-ink-3)] font-mono">
            Tỷ lệ tiết kiệm: {summary.savingsRatePct}%
          </div>
        </div>
      </div>

      {/* 3-Second Quick-Add Bar */}
      <div className="ux-liquid-glass rounded-2xl p-3.5 space-y-2.5">
        <form onSubmit={handleQuickAddSubmit} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1 min-w-0">
            <Sparkles className="w-4 h-4 text-[var(--ux-accent)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              data-testid="finance-quick-input"
              value={quickInput}
              onChange={(e) => setQuickInput(e.target.value)}
              placeholder='Ghi nhanh: "ăn trưa 45k", "cà phê 35.5k", "đổ xăng 80k", "lương 25tr"...'
              className="w-full rounded-xl border border-[var(--ux-line-2)] bg-[var(--ux-surface)] pl-9 pr-3 py-2 text-base sm:text-sm outline-none focus:border-[var(--ux-accent)]"
            />
          </div>
          <button
            type="submit"
            data-testid="finance-quick-submit"
            disabled={!quickParsed}
            className="shrink-0 h-10 px-4 rounded-xl bg-[var(--ux-accent)] text-[var(--ux-accent-ink)] disabled:opacity-45 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Ghi ngay</span>
          </button>
        </form>

        {quickParsed && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] px-1">
            <span
              className={`rounded-full px-2 py-0.5 font-semibold ${
                quickParsed.type === 'income'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
              }`}
            >
              {quickParsed.type === 'income' ? 'Thu nhập' : 'Chi tiêu'}
            </span>
            <span className="font-mono font-bold tabular-nums">
              {formatVnd(quickParsed.amount)}
            </span>
            <span className="text-[var(--ux-ink-2)]">
              · {catMap.get(quickParsed.categoryId)?.name ?? 'Khác'}
            </span>
            <span className="text-[var(--ux-ink-3)]">
              · {walletMap.get(db.wallets[0]?.id ?? '')?.name}
            </span>
            <span className="text-[var(--ux-ink-3)] ml-auto hidden sm:inline">
              Nhấn Enter để lưu
            </span>
          </div>
        )}

        {/* Expandable Structured Form / Edit Transaction */}
        {showFullForm && (
          <form
            onSubmit={handleSaveStructuredTx}
            className="pt-3 border-t border-[var(--ux-line)] space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <div className="inline-flex rounded-lg border border-[var(--ux-line)] p-0.5 bg-[var(--ux-surface)]">
                {(['expense', 'income', 'transfer'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setTxType(t);
                      if (t === 'income') setTxCategoryId('cat-salary');
                      if (t === 'expense') setTxCategoryId('cat-food');
                    }}
                    className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                      txType === t
                        ? t === 'expense'
                          ? 'bg-rose-500 text-white'
                          : t === 'income'
                          ? 'bg-emerald-500 text-white'
                          : 'bg-sky-500 text-white'
                        : 'text-[var(--ux-ink-2)]'
                    }`}
                  >
                    {t === 'expense' ? 'Chi tiêu' : t === 'income' ? 'Thu nhập' : 'Chuyển ví'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowFullForm(false);
                  setEditingTx(null);
                }}
                className="p-1 text-[var(--ux-ink-3)] hover:text-[var(--ux-ink)] cursor-pointer"
                aria-label="Đóng biểu mẫu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[11px] text-[var(--ux-ink-3)] mb-1">Số tiền (VND)</label>
                <input
                  type="number"
                  min={1}
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  placeholder="50000"
                  required
                  className="w-full rounded-lg border border-[var(--ux-line-2)] bg-[var(--ux-surface)] px-2.5 py-1.5 font-mono"
                />
                <div className="flex flex-wrap gap-1 mt-1">
                  {AMOUNT_CHIPS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setTxAmount(String((Number(txAmount) || 0) + c))}
                      className="rounded border border-[var(--ux-line)] px-1.5 py-0.5 font-mono text-[10px] hover:border-[var(--ux-accent)] cursor-pointer"
                    >
                      +{c >= 1_000_000 ? `${c / 1_000_000}tr` : `${c / 1_000}k`}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[var(--ux-ink-3)] mb-1">
                  {txType === 'transfer' ? 'Ví nguồn' : 'Ví thanh toán'}
                </label>
                <select
                  value={txWalletId}
                  onChange={(e) => setTxWalletId(e.target.value)}
                  className="w-full rounded-lg border border-[var(--ux-line-2)] bg-[var(--ux-surface)] px-2.5 py-1.5"
                >
                  {db.wallets.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>

              {txType === 'transfer' ? (
                <div>
                  <label className="block text-[11px] text-[var(--ux-ink-3)] mb-1">Ví đích</label>
                  <select
                    value={txToWalletId}
                    onChange={(e) => setTxToWalletId(e.target.value)}
                    className="w-full rounded-lg border border-[var(--ux-line-2)] bg-[var(--ux-surface)] px-2.5 py-1.5"
                  >
                    {db.wallets.map((w) => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] text-[var(--ux-ink-3)] mb-1">Danh mục</label>
                  <select
                    value={txCategoryId}
                    onChange={(e) => setTxCategoryId(e.target.value)}
                    className="w-full rounded-lg border border-[var(--ux-line-2)] bg-[var(--ux-surface)] px-2.5 py-1.5"
                  >
                    {availableCatsForForm.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[11px] text-[var(--ux-ink-3)] mb-1">Ngày</label>
                <input
                  type="date"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="w-full rounded-lg border border-[var(--ux-line-2)] bg-[var(--ux-surface)] px-2.5 py-1.5 font-mono"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={txNote}
                onChange={(e) => setTxNote(e.target.value)}
                placeholder="Ghi chú giao dịch..."
                className="flex-1 rounded-lg border border-[var(--ux-line-2)] bg-[var(--ux-surface)] px-3 py-1.5"
              />
              <button
                type="submit"
                className="rounded-lg bg-[var(--ux-accent)] text-[var(--ux-accent-ink)] px-4 py-1.5 font-bold cursor-pointer"
              >
                {editingTx ? 'Cập nhật' : 'Lưu giao dịch'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Sub-Tabs */}
      <div className="flex overflow-x-auto gap-1.5 pb-1 no-scrollbar">
        {subTabs.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              data-testid={`finance-tab-${id}`}
              onClick={() => setActiveTab(id)}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3.5 h-9 text-xs font-semibold transition-all cursor-pointer ${
                active
                  ? 'bg-[var(--ux-accent)] text-[var(--ux-accent-ink)] shadow-sm'
                  : 'ux-liquid-pill text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & LEDGER */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="ux-liquid-glass rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">Cơ cấu chi tiêu</h2>
                {filterCategory !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setFilterCategory('all')}
                    className="text-[11px] font-medium text-[var(--ux-accent)] hover:underline cursor-pointer"
                  >
                    Bỏ lọc danh mục
                  </button>
                )}
              </div>
              <ExpenseDonutChart
                items={expenseBreakdown}
                totalAmount={summary.expense}
                hidden={hidden}
                activeCategoryId={filterCategory}
                onSelectCategory={setFilterCategory}
              />
            </div>

            <div className="ux-liquid-glass rounded-2xl p-4 space-y-3">
              <h2 className="text-sm font-bold">Dòng tiền 6 tháng gần nhất</h2>
              <CashflowSixMonthChart
                points={sixMonthPoints}
                hidden={hidden}
                activeMonthKey={selectedMonth}
                onSelectMonth={setSelectedMonth}
              />
            </div>
          </div>

          {/* Ledger */}
          <div className="ux-liquid-glass rounded-2xl p-4 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
              <h2 className="text-sm font-bold">
                Sổ giao dịch ({filteredTx.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="relative flex-1 sm:flex-initial min-w-[160px]">
                  <Search className="w-3.5 h-3.5 text-[var(--ux-ink-3)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm ghi chú..."
                    className="w-full rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] pl-8 pr-2.5 py-1.5"
                  />
                </div>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as 'all' | FinanceTxType)}
                  className="rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-2.5 py-1.5"
                >
                  <option value="all">Tất cả loại</option>
                  <option value="expense">Chi tiêu</option>
                  <option value="income">Thu nhập</option>
                  <option value="transfer">Chuyển ví</option>
                </select>
                <select
                  value={filterWallet}
                  onChange={(e) => setFilterWallet(e.target.value)}
                  className="rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-2.5 py-1.5"
                >
                  <option value="all">Tất cả ví</option>
                  {db.wallets.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {groupedTx.length === 0 ? (
              <div className="py-10 text-center text-xs text-[var(--ux-ink-3)]">
                Chưa có giao dịch phù hợp trong {formatMonthLabelVi(selectedMonth)}.
              </div>
            ) : (
              <div className="space-y-3">
                {groupedTx.map((group) => (
                  <div key={group.date} className="space-y-1">
                    <div className="flex items-center justify-between px-2 py-1 text-[11px] font-semibold text-[var(--ux-ink-2)] border-b border-[var(--ux-line)]">
                      <span>{formatDateGroupLabel(group.date, todayIso)}</span>
                      <span
                        className={`font-mono tabular-nums ${
                          group.net >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {group.net >= 0 && !hidden ? '+' : ''}
                        {formatVnd(group.net, hidden)}
                      </span>
                    </div>
                    {group.items.map((tx) => {
                      const cat = tx.categoryId ? catMap.get(tx.categoryId) : undefined;
                      const wFrom = walletMap.get(tx.walletId);
                      const wTo = tx.toWalletId ? walletMap.get(tx.toWalletId) : undefined;
                      return (
                        <div
                          key={tx.id}
                          data-testid="finance-tx-row"
                          className="group flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 hover:bg-[var(--ux-surface-2)]/70 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0 text-white text-[11px] font-bold"
                              style={{
                                backgroundColor:
                                  tx.type === 'transfer'
                                    ? '#0EA5E9'
                                    : cat?.color ?? '#64748B',
                              }}
                            >
                              {tx.type === 'transfer' ? (
                                <ArrowLeftRight className="w-3.5 h-3.5" />
                              ) : (
                                (cat?.name ?? 'K').slice(0, 1)
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-medium truncate">
                                {tx.note}
                              </p>
                              <p className="text-[11px] text-[var(--ux-ink-3)] truncate">
                                {tx.type === 'transfer'
                                  ? `${wFrom?.name ?? ''} → ${wTo?.name ?? ''}`
                                  : `${cat?.name ?? 'Khác'} · ${wFrom?.name ?? ''}`}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`font-mono text-xs sm:text-sm font-bold tabular-nums ${
                                tx.type === 'income'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : tx.type === 'transfer'
                                  ? 'text-sky-600 dark:text-sky-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {tx.type === 'income' && !hidden ? '+' : tx.type === 'expense' && !hidden ? '-' : ''}
                              {formatVnd(tx.amount, hidden)}
                            </span>

                            <div className="flex items-center gap-0.5 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                              <button
                                type="button"
                                onClick={() => handleOpenEditTx(tx)}
                                title="Sửa"
                                aria-label="Sửa giao dịch"
                                className="p-1.5 rounded-lg hover:bg-[var(--ux-surface)] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDuplicateTx(tx)}
                                title="Nhân bản vào hôm nay"
                                aria-label="Nhân bản giao dịch"
                                className="p-1.5 rounded-lg hover:bg-[var(--ux-surface)] cursor-pointer hidden sm:inline-flex"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTx(tx)}
                                title="Xóa"
                                aria-label="Xóa giao dịch"
                                className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: BUDGETS & 50/30/20 */}
      {activeTab === 'budgets' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 ux-liquid-glass rounded-2xl p-4 space-y-4">
            <h2 className="text-sm font-bold">
              Hạn mức ngân sách ({formatMonthLabelVi(selectedMonth)})
            </h2>

            <form onSubmit={handleSaveBudget} className="flex flex-col sm:flex-row gap-2 text-xs">
              <select
                value={budgetCatId}
                onChange={(e) => setBudgetCatId(e.target.value)}
                className="rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-2.5 py-2"
              >
                {db.categories
                  .filter((c) => c.type === 'expense')
                  .map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
              </select>
              <input
                type="number"
                min={1000}
                value={budgetLimitInput}
                onChange={(e) => setBudgetLimitInput(e.target.value)}
                placeholder="Hạn mức VND/tháng (vd: 3000000)"
                className="flex-1 rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-3 py-2 font-mono"
              />
              <button
                type="submit"
                className="rounded-lg bg-[var(--ux-accent)] text-[var(--ux-accent-ink)] px-4 py-2 font-bold cursor-pointer"
              >
                Lưu hạn mức
              </button>
            </form>

            {budgetProgress.length === 0 ? (
              <p className="text-xs text-[var(--ux-ink-3)] py-6 text-center">
                Chưa đặt hạn mức ngân sách nào. Thêm hạn mức ở trên để theo dõi giới hạn chi tiêu mỗi ngày.
              </p>
            ) : (
              <div className="space-y-3">
                {budgetProgress.map((bp) => {
                  const barColor =
                    bp.status === 'over'
                      ? 'bg-rose-500'
                      : bp.status === 'warn'
                      ? 'bg-amber-500'
                      : 'bg-emerald-500';
                  return (
                    <div key={bp.categoryId} className="rounded-xl border border-[var(--ux-line)] bg-[var(--ux-surface)]/70 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-2 font-semibold">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: bp.color }} />
                          {bp.categoryName}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono tabular-nums text-[11px]">
                            {formatVnd(bp.spent, hidden)} / {formatVnd(bp.monthlyLimit, hidden)} ({bp.pct}%)
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateDb((prev) => ({
                                ...prev,
                                budgets: prev.budgets.filter((b) => b.categoryId !== bp.categoryId),
                              }))
                            }
                            className="text-[var(--ux-ink-3)] hover:text-rose-500 cursor-pointer"
                            aria-label="Xóa hạn mức"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--ux-surface-2)] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                          style={{ width: `${Math.min(100, bp.pct)}%` }}
                        />
                      </div>
                      <div className="text-[11px] text-[var(--ux-ink-2)]">
                        {bp.status === 'over'
                          ? `Đã vượt ${formatVnd(Math.abs(bp.remaining), hidden)} — nên tạm dừng khoản chi này.`
                          : `Còn ${formatVnd(bp.remaining, hidden)} · An toàn tiêu ~${formatVnd(bp.safeDailySpend, hidden)}/ngày (${bp.daysLeft} ngày còn lại).`}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 ux-liquid-glass rounded-2xl p-4 space-y-4">
            <h2 className="text-sm font-bold">Phân tích quy tắc 50 / 30 / 20</h2>
            <p className="text-xs text-[var(--ux-ink-2)]">{rule503020.statusText}</p>
            <div className="space-y-3">
              {[
                { label: 'Thiết yếu (Chuẩn 50%)', pct: rule503020.needsPct, target: 50, amt: rule503020.needsAmount, color: 'bg-blue-500' },
                { label: 'Mong muốn (Chuẩn 30%)', pct: rule503020.wantsPct, target: 30, amt: rule503020.wantsAmount, color: 'bg-pink-500' },
                { label: 'Tiết kiệm & Đầu tư (Chuẩn 20%)', pct: rule503020.savingsPct, target: 20, amt: rule503020.savingsAmount, color: 'bg-emerald-500' },
              ].map((row) => (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{row.label}</span>
                    <span className="font-mono font-bold tabular-nums">
                      {row.pct}% ({formatVnd(row.amt, hidden)})
                    </span>
                  </div>
                  <div className="relative h-2.5 rounded-full bg-[var(--ux-surface-2)] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${row.color}`}
                      style={{ width: `${Math.min(100, row.pct)}%` }}
                    />
                    <span
                      className="absolute top-0 bottom-0 w-0.5 bg-[var(--ux-ink)]/50"
                      style={{ left: `${row.target}%` }}
                      title={`Mốc chuẩn ${row.target}%`}
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-[var(--ux-line)] bg-[var(--ux-surface)]/60 p-3 text-[11px] text-[var(--ux-ink-2)] space-y-1">
              <p><strong>Mẹo thực dụng:</strong></p>
              <p>• Nhận lương → trích ngay 20% sang ví Tiết kiệm / Đầu tư.</p>
              <p>• Cố định Thiết yếu dưới 50% giúp tài chính luôn có biên an toàn khi biến cố xảy ra.</p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: WALLETS, RECURRING & DEBTS */}
      {activeTab === 'wallets' && (
        <div className="space-y-4">
          {/* Wallets */}
          <div className="ux-liquid-glass rounded-2xl p-4 space-y-3">
            <h2 className="text-sm font-bold">Các ví &amp; Tài khoản ({db.wallets.length})</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {db.wallets.map((w) => {
                const bal = walletBalances[w.id] ?? 0;
                return (
                  <div key={w.id} className="rounded-xl border border-[var(--ux-line)] bg-[var(--ux-surface)]/80 p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="inline-flex items-center gap-1.5 text-xs font-bold truncate">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: w.color }} />
                          <span className="truncate">{w.name}</span>
                        </div>
                        <p className="text-[10px] text-[var(--ux-ink-3)]">{WALLET_KIND_LABELS[w.kind]}</p>
                      </div>
                      {db.wallets.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateDb((prev) => ({
                              ...prev,
                              wallets: prev.wallets.filter((x) => x.id !== w.id),
                            }))
                          }
                          aria-label="Xóa ví"
                          className="text-[var(--ux-ink-3)] hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="font-mono text-base font-bold tabular-nums">
                      {formatVnd(bal, hidden)}
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddWallet} className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[var(--ux-line)] text-xs">
              <input
                type="text"
                value={newWalletName}
                onChange={(e) => setNewWalletName(e.target.value)}
                placeholder="Tên ví mới (vd: ACB, Binance...)"
                className="flex-1 rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-3 py-1.5"
              />
              <select
                value={newWalletKind}
                onChange={(e) => setNewWalletKind(e.target.value as FinanceWallet['kind'])}
                className="rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-2.5 py-1.5"
              >
                {Object.entries(WALLET_KIND_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
              <input
                type="number"
                value={newWalletBalance}
                onChange={(e) => setNewWalletBalance(e.target.value)}
                placeholder="Số dư ban đầu"
                className="w-full sm:w-40 rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-3 py-1.5 font-mono"
              />
              <button
                type="submit"
                className="rounded-lg bg-[var(--ux-accent)] text-[var(--ux-accent-ink)] px-4 py-1.5 font-bold cursor-pointer"
              >
                + Thêm ví
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Recurring */}
            <div className="ux-liquid-glass rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold inline-flex items-center gap-1.5">
                  <Repeat className="w-4 h-4 text-[var(--ux-accent)]" />
                  Thu/Chi định kỳ hằng tháng
                </h2>
              </div>

              <div className="space-y-2">
                {db.recurring.map((r) => {
                  const posted = r.lastPostedMonth === selectedMonth;
                  return (
                    <div key={r.id} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--ux-line)] bg-[var(--ux-surface)]/75 p-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{r.title}</p>
                        <p className="text-[10px] text-[var(--ux-ink-3)] font-mono">
                          Ngày {r.dayOfMonth} · {r.type === 'income' ? '+' : '-'}{formatVnd(r.amount, hidden)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {posted ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="w-3 h-3" /> Đã ghi
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handlePostRecurring(r)}
                            className="rounded-lg bg-[var(--ux-accent)] text-[var(--ux-accent-ink)] px-2.5 py-1 text-[10px] font-bold cursor-pointer"
                          >
                            Ghi sổ
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            updateDb((prev) => ({
                              ...prev,
                              recurring: prev.recurring.filter((x) => x.id !== r.id),
                            }))
                          }
                          aria-label="Xóa định kỳ"
                          className="p-1 text-[var(--ux-ink-3)] hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleAddRecurring} className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--ux-line)] text-xs">
                <input
                  type="text"
                  value={recTitle}
                  onChange={(e) => setRecTitle(e.target.value)}
                  placeholder="Tên khoản..."
                  className="col-span-2 rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-2.5 py-1.5"
                />
                <select
                  value={recType}
                  onChange={(e) => {
                    const v = e.target.value as 'expense' | 'income';
                    setRecType(v);
                    setRecCatId(v === 'income' ? 'cat-salary' : 'cat-bills');
                  }}
                  className="rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-2 py-1.5"
                >
                  <option value="expense">Chi</option>
                  <option value="income">Thu</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={28}
                  value={recDay}
                  onChange={(e) => setRecDay(e.target.value)}
                  placeholder="Ngày"
                  className="rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-2 py-1.5 font-mono"
                />
                <input
                  type="number"
                  value={recAmount}
                  onChange={(e) => setRecAmount(e.target.value)}
                  placeholder="Số tiền VND"
                  className="col-span-2 sm:col-span-3 rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-2.5 py-1.5 font-mono"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[var(--ux-ink)] text-[var(--ux-surface)] px-3 py-1.5 font-bold cursor-pointer"
                >
                  + Thêm
                </button>
              </form>
            </div>

            {/* Debts & Loans */}
            <div className="ux-liquid-glass rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <h2 className="text-sm font-bold">Vay &amp; Cho vay</h2>
                <span className="font-mono text-[10px] text-[var(--ux-ink-3)]">
                  Phải thu {formatVnd(netWorthInfo.receivables, hidden)} · Phải trả {formatVnd(netWorthInfo.payables, hidden)}
                </span>
              </div>

              <div className="space-y-2">
                {db.debts.map((d) => {
                  const remain = Math.max(0, d.totalAmount - d.paidAmount);
                  return (
                    <div key={d.id} className="rounded-xl border border-[var(--ux-line)] bg-[var(--ux-surface)]/75 p-2.5 text-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className={`inline-block mr-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            d.direction === 'receivable'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          }`}>
                            {d.direction === 'receivable' ? 'Cho vay' : 'Đang nợ'}
                          </span>
                          <span className="font-semibold">{d.personName}</span>
                        </div>
                        <span className="font-mono font-bold tabular-nums">
                          {d.settled ? 'Đã xong' : formatVnd(remain, hidden)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-[var(--ux-ink-3)]">
                        <span>{d.dueDate ? `Hạn: ${d.dueDate}` : d.note ?? 'Không có hạn'}</span>
                        <div className="flex items-center gap-1.5">
                          {!d.settled && (
                            <button
                              type="button"
                              onClick={() => handleSettleDebt(d)}
                              className="rounded-md bg-emerald-600 text-white px-2 py-0.5 font-semibold cursor-pointer"
                            >
                              Tất toán
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              updateDb((prev) => ({
                                ...prev,
                                debts: prev.debts.filter((x) => x.id !== d.id),
                              }))
                            }
                            aria-label="Xóa công nợ"
                            className="p-0.5 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleAddDebt} className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--ux-line)] text-xs">
                <input
                  type="text"
                  value={debtPerson}
                  onChange={(e) => setDebtPerson(e.target.value)}
                  placeholder="Tên người / bên vay..."
                  className="rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-2.5 py-1.5"
                />
                <select
                  value={debtDir}
                  onChange={(e) => setDebtDir(e.target.value as 'receivable' | 'payable')}
                  className="rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-2.5 py-1.5"
                >
                  <option value="receivable">Người khác nợ mình</option>
                  <option value="payable">Mình đang nợ</option>
                </select>
                <input
                  type="number"
                  value={debtAmount}
                  onChange={(e) => setDebtAmount(e.target.value)}
                  placeholder="Số tiền VND"
                  className="rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-2.5 py-1.5 font-mono"
                />
                <input
                  type="date"
                  value={debtDue}
                  onChange={(e) => setDebtDue(e.target.value)}
                  className="rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-2.5 py-1.5 font-mono"
                />
                <input
                  type="text"
                  value={debtNote}
                  onChange={(e) => setDebtNote(e.target.value)}
                  placeholder="Ghi chú (tùy chọn)..."
                  className="rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-2.5 py-1.5"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[var(--ux-ink)] text-[var(--ux-surface)] px-3 py-1.5 font-bold cursor-pointer"
                >
                  + Ghi công nợ
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: GOALS, COMPOUND INTEREST & BACKUP */}
      {activeTab === 'goals' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Savings Goals */}
            <div className="lg:col-span-7 ux-liquid-glass rounded-2xl p-4 space-y-3">
              <h2 className="text-sm font-bold">Mục tiêu tích lũy</h2>
              <div className="space-y-3">
                {db.goals.map((g) => {
                  const pct = g.targetAmount > 0 ? Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100)) : 0;
                  const remain = Math.max(0, g.targetAmount - g.currentAmount);
                  const etaMonths =
                    remain > 0 && summary.net > 0 ? Math.ceil(remain / summary.net) : null;
                  return (
                    <div key={g.id} className="rounded-xl border border-[var(--ux-line)] bg-[var(--ux-surface)]/80 p-3 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold truncate">{g.name}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono font-bold tabular-nums">{pct}%</span>
                          <button
                            type="button"
                            onClick={() =>
                              updateDb((prev) => ({
                                ...prev,
                                goals: prev.goals.filter((x) => x.id !== g.id),
                              }))
                            }
                            aria-label="Xóa mục tiêu"
                            className="text-[var(--ux-ink-3)] hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--ux-surface-2)] overflow-hidden">
                        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: g.color }} />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ux-ink-2)]">
                        <span className="font-mono tabular-nums">
                          {formatVnd(g.currentAmount, hidden)} / {formatVnd(g.targetAmount, hidden)}
                          {etaMonths ? ` · ~${etaMonths} tháng` : ''}
                        </span>
                        {remain > 0 && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleContributeGoal(g, Math.min(remain, 500_000))}
                              className="rounded-md bg-[var(--ux-accent-soft)] text-[var(--ux-accent)] px-2 py-0.5 font-semibold cursor-pointer"
                            >
                              +500k
                            </button>
                            <button
                              type="button"
                              onClick={() => handleContributeGoal(g, Math.min(remain, 2_000_000))}
                              className="rounded-md bg-[var(--ux-accent)] text-[var(--ux-accent-ink)] px-2 py-0.5 font-semibold cursor-pointer"
                            >
                              +2tr
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleAddGoal} className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[var(--ux-line)] text-xs">
                <input
                  type="text"
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  placeholder="Tên mục tiêu..."
                  className="rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-2.5 py-1.5"
                />
                <input
                  type="number"
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                  placeholder="Mục tiêu VND"
                  className="rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-2.5 py-1.5 font-mono"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={goalCurrent}
                    onChange={(e) => setGoalCurrent(e.target.value)}
                    placeholder="Đã có"
                    className="flex-1 min-w-0 rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-2.5 py-1.5 font-mono"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[var(--ux-accent)] text-[var(--ux-accent-ink)] px-3 py-1.5 font-bold cursor-pointer shrink-0"
                  >
                    + Tạo
                  </button>
                </div>
              </form>
            </div>

            {/* Compound Interest Calculator */}
            <div className="lg:col-span-5 ux-liquid-glass rounded-2xl p-4 space-y-3">
              <h2 className="text-sm font-bold">Máy tính lãi kép &amp; Tích lũy</h2>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--ux-ink-3)]">Vốn ban đầu (VND)</span>
                  <input
                    type="number"
                    value={ciPrincipal}
                    onChange={(e) => setCiPrincipal(e.target.value)}
                    className="w-full rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-2.5 py-1.5 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--ux-ink-3)]">Góp mỗi tháng (VND)</span>
                  <input
                    type="number"
                    value={ciMonthly}
                    onChange={(e) => setCiMonthly(e.target.value)}
                    className="w-full rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-2.5 py-1.5 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--ux-ink-3)]">Lãi suất (%/năm)</span>
                  <input
                    type="number"
                    step="0.5"
                    value={ciRate}
                    onChange={(e) => setCiRate(e.target.value)}
                    className="w-full rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-2.5 py-1.5 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--ux-ink-3)]">Số năm</span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={ciYears}
                    onChange={(e) => setCiYears(e.target.value)}
                    className="w-full rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)] px-2.5 py-1.5 font-mono"
                  />
                </label>
              </div>
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[var(--ux-ink-2)]">Tổng vốn gốc đã góp:</span>
                  <span className="font-mono font-semibold tabular-nums">{formatVnd(compoundResult.totalContributed, hidden)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ux-ink-2)]">Tiền lãi kép sinh ra:</span>
                  <span className="font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    +{formatVnd(compoundResult.totalInterest, hidden)}
                  </span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-emerald-500/25 text-sm font-bold">
                  <span>Tổng nhận sau {ciYears} năm:</span>
                  <span className="font-mono tabular-nums inline-flex items-center gap-1">
                    <ArrowRight className="w-3.5 h-3.5 text-emerald-500" />
                    {formatVnd(compoundResult.finalAmount, hidden)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Backup & Export */}
          <div className="ux-liquid-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-sm font-bold">Sao lưu &amp; Xuất dữ liệu</h2>
              <p className="text-xs text-[var(--ux-ink-2)]">
                Xuất Excel (CSV chuẩn UTF-8 tiếng Việt) hoặc sao lưu JSON an toàn.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={handleExportCsv}
                className="ux-liquid-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Xuất CSV ({selectedMonth})
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="ux-liquid-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Sao lưu JSON
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="ux-liquid-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-semibold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Nhập JSON
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleImportJson(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => {
                  setDb(createSeedFinanceDb(todayIso));
                  showToast('Đã nạp lại dữ liệu mẫu.');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ux-line)] px-3 py-2 font-medium hover:bg-[var(--ux-surface-2)] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Nạp dữ liệu mẫu
              </button>
              <button
                type="button"
                onClick={() => {
                  setDb(createEmptyFinanceDb(todayIso));
                  showToast('Đã làm trống sổ tài chính.');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/40 text-rose-600 dark:text-rose-300 px-3 py-2 font-semibold hover:bg-rose-500/10 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Sổ trống
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Undo Toast */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 ux-liquid-glass-strong rounded-2xl border border-[var(--ux-line)] shadow-xl px-4 py-2.5 flex items-center gap-3 text-xs font-medium max-w-[92vw]">
          <span className="truncate">{toast.msg}</span>
          {toast.undoTx && (
            <button
              type="button"
              onClick={handleUndoDelete}
              className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[var(--ux-accent)] text-[var(--ux-accent-ink)] px-2.5 py-1 font-bold cursor-pointer"
            >
              <Undo2 className="w-3 h-3" />
              Hoàn tác
            </button>
          )}
        </div>
      )}
    </div>
  );
};
