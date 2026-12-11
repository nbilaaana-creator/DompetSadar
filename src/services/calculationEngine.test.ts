import assert from 'node:assert/strict';
import { createDemoSasaState } from '../data/demoData';
import {
  calculateFinancialRecap,
  calculateFinancialSnapshot,
  calculateFundRunway,
  resolveNextIncomeDate,
  simulateScenario,
} from './calculationEngine';
import { addDaysISO, todayISO } from '../utils/formatters';
import { sanitizeAiTypography } from '../utils/aiTextSanitizer';
import type { FinancialTransaction } from '../types/finance';
import { getWrappedExportHeadline } from '../utils/wrappedExport';

function runTests() {
  const today = todayISO();

  // 1. Sasa Pratama initial demo numbers consistency
  const sasa = createDemoSasaState();
  const snap = calculateFinancialSnapshot(sasa);
  assert.equal(snap.actualBalance, 1_500_000, 'Sasa initial actual balance must be Rp1.500.000');
  assert.equal(snap.totalUnpaidNeeds, 1_000_000, 'Sasa initial unpaid needs must be Rp1.000.000');
  assert.equal(snap.safeToSpend, 500_000, 'Sasa initial Safe-to-Spend must be Rp500.000');
  assert.equal(snap.savingsReserved, 0, 'Savings reserved starts at 0 in initial demo');
  assert.equal(snap.emergencyReserved, 0, 'Emergency reserved starts at 0 in initial demo');

  // 2. Double-counting prevention test (UKT Rp300.000 example)
  const doubleCountState = createDemoSasaState();
  const eduAlloc = doubleCountState.allocations.find((a) => a.type === 'education')!;
  eduAlloc.isProtected = true;
  eduAlloc.allocatedAmount = 300_000;
  doubleCountState.plannedNeeds = [
    {
      id: 'ukt_test',
      ownerId: 'demo-sasa',
      name: 'UKT Semester',
      category: 'UKT',
      amount: 300_000,
      dueDate: today,
      status: 'unpaid',
      isObligation: true,
      linkedAllocationId: eduAlloc.id,
      paidTransactionId: '',
      notes: '',
    },
  ];
  const dcSnap = calculateFinancialSnapshot(doubleCountState);
  assert.equal(dcSnap.breakdown.deductedDoubleCountOffset, 300_000, 'Should offset linked unpaid need');
  assert.equal(dcSnap.breakdown.otherProtectedReserved, 0, 'Protected education alloc should not double-deduct UKT');
  assert.equal(dcSnap.safeToSpend, 1_200_000, 'Safe-to-Spend must deduct Rp300.000 only ONCE');

  // 3. Payment status toggle consistency (paying a need must NOT reduce Safe-to-Spend twice)
  const beforePay = calculateFinancialSnapshot(sasa);
  const afterPayState = createDemoSasaState();
  const needToPay = afterPayState.plannedNeeds[2]; // Rp200.000 UKT
  needToPay.status = 'paid';
  needToPay.paidTransactionId = 'tx_paid_ukt';
  afterPayState.account.actualBalance -= needToPay.amount;
  const afterPay = calculateFinancialSnapshot(afterPayState);
  assert.equal(afterPay.actualBalance, 1_300_000);
  assert.equal(afterPay.totalUnpaidNeeds, 800_000);
  assert.equal(
    afterPay.safeToSpend,
    beforePay.safeToSpend,
    'Paying an already-counted unpaid obligation must keep Safe-to-Spend unchanged (no double counting)'
  );

  // 4. Negative Safe-to-Spend must NOT be clamped to 0
  const negState = createDemoSasaState();
  negState.account.actualBalance = 400_000;
  const negSnap = calculateFinancialSnapshot(negState);
  assert.equal(negSnap.safeToSpend, -600_000, 'Negative Safe-to-Spend must remain -600000');
  assert.equal(negSnap.isNegativeSafeToSpend, true);

  // 5. Simulation must NOT mutate actual state
  const runway = calculateFundRunway(sasa, snap, today);
  const simImpact = simulateScenario(sasa, snap, runway, {
    title: 'Headphone Mahal',
    amount: 750_000,
    category: 'Lain-lain',
    priority: 'rendah',
    plannedDate: today,
    scenarioType: 'purchase',
  }, today);
  assert.equal(simImpact.safeToSpendAfter, -250_000);
  assert.equal(sasa.account.actualBalance, 1_500_000, 'Simulation must not modify actualBalance');

  // 6. Uncertain & One-Time income must NOT fabricate recurring next income dates or inflate Runway
  const uncertainState = createDemoSasaState();
  uncertainState.account.nextIncomeDate = '';
  uncertainState.incomeSources = [
    {
      id: 'inc_once',
      ownerId: 'demo-sasa',
      name: 'Hadiah Lomba',
      category: 'Lainnya',
      amount: 500_000,
      receivedDate: today,
      frequency: 'Sekali saja',
      nextExpectedDate: '',
      isReceived: true,
      incomeStatus: 'received',
      notes: '',
    },
    {
      id: 'inc_uncertain',
      ownerId: 'demo-sasa',
      name: 'Proyek Freelance Belum Pasti',
      category: 'Freelance',
      amount: 2_000_000,
      receivedDate: '',
      frequency: 'Tidak menentu',
      nextExpectedDate: addDaysISO(today, 5),
      isReceived: false,
      incomeStatus: 'estimated',
      notes: '',
    },
  ];
  assert.equal(
    resolveNextIncomeDate(uncertainState, today),
    null,
    'Uncertain & received one-time income should not yield a guaranteed next income date'
  );
  const horizonRunway = calculateFundRunway(uncertainState, undefined, today, {
    planningHorizonDays: 14,
    dailyBurnOverride: 20_000,
  });
  assert.equal(horizonRunway.usingHorizonFallback, true);
  assert.equal(horizonRunway.planningHorizonDays, 14);
  assert.equal(horizonRunway.scheduledIncomeInPeriod, 0, 'Uncertain income must NOT be added to Runway inflow');

  // 7. Runway parameter overrides immediately change daily burn, survival days, and projected end balance
  const lowBurnRunway = calculateFundRunway(sasa, snap, today, {
    dailyBurnOverride: 10_000,
  });
  const highBurnRunway = calculateFundRunway(sasa, snap, today, {
    dailyBurnOverride: 60_000,
  });
  assert.equal(lowBurnRunway.estimatedDailyBurn, 10_000);
  assert.equal(highBurnRunway.estimatedDailyBurn, 60_000);
  assert.ok(
    lowBurnRunway.runwayDays > highBurnRunway.runwayDays,
    'Lower daily burn override must extend runway days'
  );
  assert.ok(
    lowBurnRunway.projectedEndBalance > highBurnRunway.projectedEndBalance,
    'Lower daily burn must yield higher projected end balance'
  );

  // 8. Sufficient balance on due date must NOT mark point as deficit/red
  const enoughState = createDemoSasaState();
  enoughState.account.actualBalance = 5_000_000;
  const enoughRunway = calculateFundRunway(enoughState, undefined, today, { dailyBurnOverride: 20_000 });
  assert.equal(enoughRunway.cashflowWarnings.length, 0, 'No deficit warnings when balance covers all due obligations');
  assert.equal(
    enoughRunway.timeline.some((pt) => pt.obligationsDueToday > 0 && pt.isDeficit),
    false,
    'Obligation due point must not be marked deficit when projected balance remains positive'
  );

  // 9. Financial Recap & Your Money Wrapped: accurate actuals, unfiltered cashflow, biggestExpense & honest comparisons
  const emptyRecap = calculateFinancialRecap([], 'monthly', 0, 2026);
  assert.equal(emptyRecap.hasTransactions, false);
  assert.equal(emptyRecap.hasExpenses, false);
  assert.equal(emptyRecap.previousMonthComparison, null);
  assert.ok(Boolean(emptyRecap.comparisonInsufficientReason), 'Empty period must explain why comparison is unavailable');

  const now = new Date();
  const fullWrapped = calculateFinancialRecap(sasa.transactions, 'monthly', now.getMonth(), now.getFullYear());
  assert.equal(fullWrapped.hasExpenses, true);
  assert.ok(fullWrapped.totalActualExpense > 0);
  const hiddenWrapped = calculateFinancialRecap(
    sasa.transactions,
    'monthly',
    now.getMonth(),
    now.getFullYear(),
    ['Kebutuhan rutin', 'Transportasi', 'Buku dan perlengkapan kuliah']
  );
  assert.equal(hiddenWrapped.hasExpenses, false, 'Hiding all expense categories should result in zero visible shareable expenses');
  assert.equal(
    hiddenWrapped.totalActualExpenseUnfiltered,
    fullWrapped.totalActualExpenseUnfiltered,
    'Private Financial Recap unfiltered total expense must stay intact even when My Spending Wrapped hides categories'
  );
  assert.equal(
    hiddenWrapped.netCashflowUnfiltered,
    fullWrapped.netCashflowUnfiltered,
    'Private Financial Recap unfiltered net cashflow must stay intact even when My Spending Wrapped hides categories'
  );

  // Deterministic period & comparison verification (March 2026 vs February 2026)
  const deterministicTx: FinancialTransaction[] = [
    {
      id: 'tx_inc_mar',
      ownerId: 'demo-sasa',
      type: 'income',
      name: 'Uang Saku Maret',
      category: 'Uang Saku',
      amount: 1_500_000,
      date: '2026-03-01',
      linkedNeedId: '',
      linkedSourceId: '',
      linkedAllocationId: '',
      notes: 'Pemasukan aktual diterima',
    },
    {
      id: 'tx_exp_mar_1',
      ownerId: 'demo-sasa',
      type: 'expense',
      name: 'Bayar Kos Maret',
      category: 'Kos',
      amount: 700_000,
      date: '2026-03-02',
      linkedNeedId: '',
      linkedSourceId: '',
      linkedAllocationId: '',
      notes: 'Catatan sensitif nomor rekening ibu kos',
    },
    {
      id: 'tx_exp_mar_2',
      ownerId: 'demo-sasa',
      type: 'expense',
      name: 'Makan & Kopi',
      category: 'Makan & Minum',
      amount: 300_000,
      date: '2026-03-05',
      linkedNeedId: '',
      linkedSourceId: '',
      linkedAllocationId: '',
      notes: '',
    },
    {
      id: 'tx_exp_feb_1',
      ownerId: 'demo-sasa',
      type: 'expense',
      name: 'Pengeluaran Februari',
      category: 'Makan & Minum',
      amount: 800_000,
      date: '2026-02-15',
      linkedNeedId: '',
      linkedSourceId: '',
      linkedAllocationId: '',
      notes: '',
    },
  ];
  const marchRecap = calculateFinancialRecap(deterministicTx, 'monthly', 2, 2026, ['Kos']);
  assert.equal(marchRecap.totalActualIncome, 1_500_000);
  assert.equal(marchRecap.totalActualExpenseUnfiltered, 1_000_000, 'Private Financial Recap counts all actual expenses');
  assert.equal(marchRecap.netCashflowUnfiltered, 500_000, 'Private Financial Recap net cashflow = 1.500.000 - 1.000.000');
  assert.equal(marchRecap.totalActualExpense, 300_000, 'My Spending Wrapped hides filtered category (Kos)');
  assert.equal(marchRecap.biggestExpense?.id, 'tx_exp_mar_2', 'Filtered biggestExpense reflects visible shareable spending');
  assert.equal(marchRecap.previousMonthComparison?.previousTotalExpense, 800_000);
  assert.equal(marchRecap.previousMonthComparison?.differenceAmount, -500_000);
  assert.equal(marchRecap.previousMonthComparison?.trend, 'turun');

  const marchUnfiltered = calculateFinancialRecap(deterministicTx, 'monthly', 2, 2026, []);
  assert.equal(marchUnfiltered.biggestExpense?.id, 'tx_exp_mar_1', 'Unfiltered biggestExpense picks highest actual paid expense');
  assert.equal(marchUnfiltered.biggestExpense?.amount, 700_000);

  const febRecap = calculateFinancialRecap(deterministicTx, 'monthly', 1, 2026, []);
  assert.equal(febRecap.previousMonthComparison, null, 'Must return null comparison when January has zero transactions');
  assert.ok(
    febRecap.comparisonInsufficientReason?.includes('Januari 2026'),
    'Must provide honest reason naming missing comparison period'
  );

  // 10. AI Typography Sanitizer: remove em/en/improper dashes while preserving valid hyphens
  const dirtyAiText =
    '## Ringkasan\n---\nDana kamu cukup 15 hari—sementara uang saku belum masuk.\nSafe-to-Spend kamu Rp500.000 - masih aman untuk kebutuhan sehari-hari.\n- Sisa anggaran: -Rp50.000 (atau 24–48 jam lagi)\n- Hitungan: Rp1.500.000 - Rp1.000.000 = Rp500.000';
  const cleanAiText = sanitizeAiTypography(dirtyAiText);
  assert.equal(cleanAiText.includes('—'), false, 'Must remove em dashes');
  assert.equal(cleanAiText.includes('–'), false, 'Must remove en dashes');
  assert.equal(cleanAiText.includes('Safe-to-Spend'), true, 'Must preserve compound hyphen Safe-to-Spend');
  assert.equal(cleanAiText.includes('sehari-hari'), true, 'Must preserve Indonesian reduplication sehari-hari');
  assert.equal(cleanAiText.includes('-Rp50.000'), true, 'Must preserve negative Rupiah amount');
  assert.equal(cleanAiText.includes('24-48 jam'), true, 'Must normalize numeric range cleanly');
  assert.equal(cleanAiText.includes('Rp1.500.000 - Rp1.000.000'), true, 'Must preserve subtraction arithmetic');
  assert.equal(cleanAiText.includes('\n- Sisa anggaran'), true, 'Must preserve bullet list hyphen');
  assert.equal(cleanAiText.includes('Rp500.000, masih aman'), true, 'Must replace spaced prose hyphen with comma');
  assert.equal(cleanAiText.includes('15 hari, sementara'), true, 'Must replace em dash with comma');

  // 11. Wrapped export headline consistency (including yearly)
  assert.equal(getWrappedExportHeadline('monthly', 2026), 'My Spending Wrapped 2026');
  assert.equal(getWrappedExportHeadline('yearly', 2025), 'My Spending Wrapped 2025');
  assert.equal(getWrappedExportHeadline('last30', 2026), 'My Spending Wrapped 30 Hari');
  assert.equal(getWrappedExportHeadline('all', 2026), 'My Spending Wrapped');

  // 12. Period definitions (Bulanan, Tahunan, 30 Hari Terakhir, Sejak Awal Menggunakan DompetSadar > 12 months)
  const multiMonthHistory: FinancialTransaction[] = [];
  for (let i = 0; i < 16; i++) {
    const year = 2025 + Math.floor(i / 12);
    const month = (i % 12) + 1;
    const mm = String(month).padStart(2, '0');
    multiMonthHistory.push({
      id: `tx_hist_${i}`,
      ownerId: 'demo-sasa',
      type: 'expense',
      name: `Pengeluaran Bulan ${i + 1}`,
      category: 'Kebutuhan rutin',
      amount: 100_000 + i * 10_000,
      date: `${year}-${mm}-10`,
      linkedNeedId: '',
      linkedSourceId: '',
      linkedAllocationId: '',
      notes: '',
    });
  }
  const allTimeRecap = calculateFinancialRecap(multiMonthHistory, 'all', 0, 2026, [], '2026-04-30');
  assert.equal(allTimeRecap.periodLabel, 'Sejak Awal Menggunakan DompetSadar');
  assert.equal(allTimeRecap.periodStartDate, '2025-01-10');
  assert.equal(allTimeRecap.periodEndDate, '2026-04-10');
  assert.equal(allTimeRecap.expenseCount, 16, 'All Time must include all 16 transactions across >12 months');
  assert.equal(
    allTimeRecap.monthlyExpenseTrend.length,
    16,
    'All Time monthly trend must NOT cap at 12 months or 10 points'
  );
  assert.equal(allTimeRecap.trendGranularity, 'monthly');
  assert.equal(allTimeRecap.trendSummaryText, 'Tren pengeluaran cenderung meningkat');
  assert.equal(allTimeRecap.highestSpendPoint?.amount, 250_000);
  assert.equal(allTimeRecap.lowestSpendPoint?.amount, 100_000);

  // Tahunan: completed calendar year 2025 (Jan 1 - Dec 31) vs ongoing year 2026
  const full2025Yearly = calculateFinancialRecap(multiMonthHistory, 'yearly', 0, 2025, [], '2026-04-30');
  assert.equal(full2025Yearly.periodLabel, 'Tahun 2025');
  assert.equal(full2025Yearly.periodStartDate, '2025-01-01');
  assert.equal(full2025Yearly.periodEndDate, '2025-12-31');
  assert.equal(full2025Yearly.isOngoingPeriod, false);
  assert.equal(full2025Yearly.monthlyExpenseTrend.length, 12, 'Completed 2025 has 12 recorded months');
  assert.equal(full2025Yearly.previousMonthComparison, null, 'No 2024 data so yearly comparison must be null');
  assert.ok(full2025Yearly.comparisonInsufficientReason?.includes('Tahun 2024'));

  const ongoing2026Yearly = calculateFinancialRecap(multiMonthHistory, 'yearly', 0, 2026, [], '2026-04-30');
  assert.equal(ongoing2026Yearly.periodLabel, 'Tahun 2026');
  assert.equal(ongoing2026Yearly.periodStartDate, '2026-01-01');
  assert.equal(ongoing2026Yearly.periodEndDate, '2026-04-10', 'Ongoing year caps end date at latest recorded date');
  assert.equal(ongoing2026Yearly.isOngoingPeriod, true);
  assert.equal(ongoing2026Yearly.monthlyExpenseTrend.length, 4, 'Ongoing 2026 shows only recorded months Jan..Apr');
  assert.equal(ongoing2026Yearly.highestSpendPoint?.label, 'Apr');
  assert.equal(ongoing2026Yearly.lowestSpendPoint?.label, 'Jan');
  assert.equal(ongoing2026Yearly.patternAverageUnit, 'per bulan tercatat');
  assert.equal(ongoing2026Yearly.previousMonthComparison?.previousPeriodLabel, 'Tahun 2025');

  // Bulanan: November 2026 must cover 2026-11-01 to 2026-11-30
  const novCalendarRecap = calculateFinancialRecap(
    [
      {
        id: 'tx_oct',
        ownerId: 'demo-sasa',
        type: 'expense',
        name: 'Okt',
        category: 'Kebutuhan rutin',
        amount: 200_000,
        date: '2026-10-31',
        linkedNeedId: '',
        linkedSourceId: '',
        linkedAllocationId: '',
        notes: '',
      },
      {
        id: 'tx_nov_1',
        ownerId: 'demo-sasa',
        type: 'expense',
        name: 'Nov Awal',
        category: 'Kebutuhan rutin',
        amount: 150_000,
        date: '2026-11-01',
        linkedNeedId: '',
        linkedSourceId: '',
        linkedAllocationId: '',
        notes: '',
      },
      {
        id: 'tx_nov_30',
        ownerId: 'demo-sasa',
        type: 'expense',
        name: 'Nov Akhir',
        category: 'Transportasi',
        amount: 90_000,
        date: '2026-11-30',
        linkedNeedId: '',
        linkedSourceId: '',
        linkedAllocationId: '',
        notes: '',
      },
      {
        id: 'tx_dec_1',
        ownerId: 'demo-sasa',
        type: 'expense',
        name: 'Des',
        category: 'Kebutuhan rutin',
        amount: 500_000,
        date: '2026-12-01',
        linkedNeedId: '',
        linkedSourceId: '',
        linkedAllocationId: '',
        notes: '',
      },
    ],
    'monthly',
    10,
    2026,
    [],
    '2026-12-10'
  );
  assert.equal(novCalendarRecap.periodStartDate, '2026-11-01');
  assert.equal(novCalendarRecap.periodEndDate, '2026-11-30');
  assert.equal(novCalendarRecap.totalActualExpense, 240_000, 'November 2026 must include only Nov 1..30');
  assert.equal(novCalendarRecap.dailyExpenseTrend.length, 2);
  assert.equal(novCalendarRecap.monthlyExpenseTrend.length, 2, 'Monthly trend up to Nov 2026 excludes Dec 2026');

  // 30 Hari Terakhir on 2026-12-10 -> 2026-11-11 to 2026-12-10 (excludes 2026-11-10)
  const rolling30Recap = calculateFinancialRecap(
    [
      {
        id: 'tx_outside',
        ownerId: 'demo-sasa',
        type: 'expense',
        name: 'Hari ke-31',
        category: 'Kebutuhan rutin',
        amount: 300_000,
        date: '2026-11-10',
        linkedNeedId: '',
        linkedSourceId: '',
        linkedAllocationId: '',
        notes: '',
      },
      {
        id: 'tx_in_1',
        ownerId: 'demo-sasa',
        type: 'expense',
        name: 'Dalam 30 Hari 1',
        category: 'Kebutuhan rutin',
        amount: 120_000,
        date: '2026-11-11',
        linkedNeedId: '',
        linkedSourceId: '',
        linkedAllocationId: '',
        notes: '',
      },
      {
        id: 'tx_in_2',
        ownerId: 'demo-sasa',
        type: 'expense',
        name: 'Dalam 30 Hari 2',
        category: 'Transportasi',
        amount: 60_000,
        date: '2026-12-10',
        linkedNeedId: '',
        linkedSourceId: '',
        linkedAllocationId: '',
        notes: '',
      },
    ],
    'last30',
    11,
    2026,
    [],
    '2026-12-10'
  );
  assert.equal(rolling30Recap.periodStartDate, '2026-11-11');
  assert.equal(rolling30Recap.periodEndDate, '2026-12-10');
  assert.equal(rolling30Recap.totalActualExpense, 180_000, '30 Hari Terakhir must exclude transactions older than 30 days');
  assert.equal(rolling30Recap.trendGranularity, 'daily');
  assert.equal(rolling30Recap.dailyExpenseTrend.length, 2);
  assert.equal(rolling30Recap.previousMonthComparison?.previousTotalExpense, 300_000);
  assert.equal(rolling30Recap.previousMonthComparison?.trend, 'turun');

  console.log('All DompetSadar calculationEngine, typography, and wrapped export tests passed!');
}

runTests();
