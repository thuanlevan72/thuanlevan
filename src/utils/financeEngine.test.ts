import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBudgetProgress,
  computeCompoundInterest,
  computeMonthlySummary,
  computeNetWorth,
  computeRule503020,
  computeSixMonthCashflow,
  computeWalletBalances,
  createEmptyFinanceDb,
  createSeedFinanceDb,
  DEFAULT_FINANCE_CATEGORIES,
  formatCompactVnd,
  formatVnd,
  generateFinanceCsv,
  parseVietnameseQuickTransaction,
  validateImportedFinanceDb,
} from './financeEngine.ts';

test('formatVnd and formatCompactVnd format Vietnamese currency and respect privacy mask', () => {
  assert.equal(formatVnd(1250000), '1.250.000 ₫');
  assert.equal(formatVnd(-45000), '-45.000 ₫');
  assert.equal(formatVnd(1250000, true), '•••••• ₫');
  assert.equal(formatCompactVnd(25_500_000), '25.5tr');
  assert.equal(formatCompactVnd(45_000), '45k');
  assert.equal(formatCompactVnd(1_500_000_000), '1.5tỷ');
});

test('parseVietnameseQuickTransaction handles k, tr, comma, 1tr5, dot thousands, and income keywords', () => {
  const wallets = createEmptyFinanceDb('2026-12-29').wallets;
  const cats = DEFAULT_FINANCE_CATEGORIES;

  const lunch = parseVietnameseQuickTransaction('ăn trưa 45k', wallets, cats, '2026-12-29');
  assert.ok(lunch);
  assert.equal(lunch.type, 'expense');
  assert.equal(lunch.amount, 45_000);
  assert.equal(lunch.categoryId, 'cat-food');

  const coffee = parseVietnameseQuickTransaction('cà phê muối 35.5k', wallets, cats, '2026-12-29');
  assert.ok(coffee);
  assert.equal(coffee.amount, 35_500);
  assert.equal(coffee.categoryId, 'cat-coffee');

  const rent = parseVietnameseQuickTransaction('thuê nhà 4,5tr', wallets, cats, '2026-12-29');
  assert.ok(rent);
  assert.equal(rent.amount, 4_500_000);
  assert.equal(rent.categoryId, 'cat-housing');

  const splitTr = parseVietnameseQuickTransaction('mua giày 1tr5', wallets, cats, '2026-12-29');
  assert.ok(splitTr);
  assert.equal(splitTr.amount, 1_500_000);
  assert.equal(splitTr.categoryId, 'cat-shopping');

  const gas = parseVietnameseQuickTransaction('đổ xăng 80.000', wallets, cats, '2026-12-29');
  assert.ok(gas);
  assert.equal(gas.amount, 80_000);
  assert.equal(gas.categoryId, 'cat-transport');

  const salary = parseVietnameseQuickTransaction('lương tháng 12 25tr', wallets, cats, '2026-12-29');
  assert.ok(salary);
  assert.equal(salary.type, 'income');
  assert.equal(salary.amount, 25_000_000);
  assert.equal(salary.categoryId, 'cat-salary');

  assert.equal(parseVietnameseQuickTransaction('không có số tiền', wallets, cats, '2026-12-29'), null);
});

test('wallet balances, net worth, and monthly summary keep inter-wallet transfers neutral', () => {
  const db = createEmptyFinanceDb('2026-12-29');
  db.wallets = [
    { id: 'w-a', name: 'Bank', kind: 'bank', initialBalance: 10_000_000, color: '#10B981' },
    { id: 'w-b', name: 'Cash', kind: 'cash', initialBalance: 1_000_000, color: '#F59E0B' },
  ];
  db.transactions = [
    { id: '1', type: 'income', amount: 20_000_000, date: '2026-12-01', walletId: 'w-a', categoryId: 'cat-salary', note: 'Lương', createdAt: '' },
    { id: '2', type: 'expense', amount: 5_000_000, date: '2026-12-02', walletId: 'w-a', categoryId: 'cat-housing', note: 'Nhà', createdAt: '' },
    { id: '3', type: 'transfer', amount: 3_000_000, date: '2026-12-03', walletId: 'w-a', toWalletId: 'w-b', note: 'Rút tiền', createdAt: '' },
  ];
  db.debts = [
    { id: 'd-1', personName: 'An', direction: 'receivable', totalAmount: 2_000_000, paidAmount: 500_000, settled: false },
    { id: 'd-2', personName: 'Card', direction: 'payable', totalAmount: 1_000_000, paidAmount: 0, settled: false },
  ];

  const balances = computeWalletBalances(db);
  assert.equal(balances['w-a'], 22_000_000);
  assert.equal(balances['w-b'], 4_000_000);

  const summary = computeMonthlySummary(db, '2026-12');
  assert.equal(summary.income, 20_000_000);
  assert.equal(summary.expense, 5_000_000);
  assert.equal(summary.net, 15_000_000);
  assert.equal(summary.savingsRatePct, 75);

  const nw = computeNetWorth(db);
  assert.equal(nw.assets, 26_000_000);
  assert.equal(nw.receivables, 1_500_000);
  assert.equal(nw.payables, 1_000_000);
  assert.equal(nw.netWorth, 26_500_000);
});

test('budgets calculate safeDailySpend, 50/30/20 sums accurately, and seed produces 6 cashflow points', () => {
  const seed = createSeedFinanceDb('2026-12-29');
  const points = computeSixMonthCashflow(seed, '2026-12');
  assert.equal(points.length, 6);
  assert.equal(points[5].monthKey, '2026-12');

  const budgets = computeBudgetProgress(seed, '2026-12', '2026-12-29');
  assert.ok(budgets.length >= 4);
  const food = budgets.find((b) => b.categoryId === 'cat-food')!;
  assert.equal(food.daysLeft, 3); // 29, 30, 31
  assert.equal(food.safeDailySpend, Math.floor((food.monthlyLimit - food.spent) / 3));

  const rule = computeRule503020(seed, '2026-12');
  assert.equal(rule.hasIncome, true);
  assert.ok(rule.needsPct + rule.wantsPct + rule.savingsPct >= 98);
  assert.ok(rule.needsPct + rule.wantsPct + rule.savingsPct <= 102);
});

test('computeCompoundInterest, CSV export, and JSON validation work correctly', () => {
  const ci = computeCompoundInterest({
    principal: 10_000_000,
    monthlyContribution: 5_000_000,
    annualRatePct: 8,
    years: 5,
  });
  assert.equal(ci.totalContributed, 310_000_000);
  assert.ok(ci.totalInterest > 50_000_000);
  assert.equal(ci.finalAmount, ci.totalContributed + ci.totalInterest);

  const seed = createSeedFinanceDb('2026-12-29');
  const csv = generateFinanceCsv(seed, '2026-12');
  assert.ok(csv.startsWith('\uFEFFNgày,Loại,Số tiền (VND)'));
  assert.ok(csv.includes('Lương tháng này'));

  assert.equal(validateImportedFinanceDb(null), null);
  assert.equal(validateImportedFinanceDb({ wallets: [] }), null);
  const valid = validateImportedFinanceDb(JSON.parse(JSON.stringify(seed)));
  assert.ok(valid);
  assert.equal(valid.wallets.length, seed.wallets.length);
});
