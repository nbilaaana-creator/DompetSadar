import type {
  CashflowTimelinePoint,
  CashflowWarning,
  FinancialRecapSummary,
  FinancialSnapshot,
  FinancialState,
  FinancialTransaction,
  FundRunwayProjection,
  IncomeSource,
  RecapCategoryStat,
  RecapPeriodMode,
  RunwaySimulationOverrides,
  RunwayStatus,
  SimulationImpact,
  SimulationInput,
  WrappedTrendPoint,
} from '../types/finance';
import { addDaysISO, daysBetween, formatDateID, formatMonthYearID, formatRupiah, todayISO } from '../utils/formatters';

const RECAP_COLORS = [
  '#B9A2E8',
  '#9BCBF3',
  '#A8DCC5',
  '#F6D77A',
  '#F5B99F',
  '#ED9D9D',
  '#D8C8F4',
];

export function isUncertainFrequency(freq: IncomeSource['frequency']): boolean {
  return freq === 'Tidak menentu' || freq === 'Tidak tetap';
}

export function formatFrequencyLabel(freq: IncomeSource['frequency'], intervalMonths?: number): string {
  if (freq === 'Tidak tetap') return 'Tidak menentu';
  if (freq === 'Setiap beberapa bulan' && intervalMonths && intervalMonths > 1) {
    return `Setiap ${intervalMonths} bulan`;
  }
  return freq;
}

export function calculateFinancialSnapshot(state: FinancialState): FinancialSnapshot {
  const actualBalance = Number.isFinite(state.account.actualBalance)
    ? state.account.actualBalance
    : 0;

  const totalExpectedIncome = state.incomeSources
    .filter((s) => !s.isReceived)
    .reduce((sum, s) => sum + Math.max(0, s.amount), 0);

  const totalReceivedIncomeFromSources = state.incomeSources
    .filter((s) => s.isReceived)
    .reduce((sum, s) => sum + Math.max(0, s.amount), 0);

  const totalActualIncomeTx = state.transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + Math.max(0, t.amount), 0);

  const totalActualExpenseTx = state.transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + Math.max(0, t.amount), 0);

  const unpaidNeeds = state.plannedNeeds.filter((n) => n.status === 'unpaid');
  const paidNeeds = state.plannedNeeds.filter((n) => n.status === 'paid');

  const totalUnpaidNeeds = unpaidNeeds.reduce((sum, n) => sum + Math.max(0, n.amount), 0);
  const totalPaidNeeds = paidNeeds.reduce((sum, n) => sum + Math.max(0, n.amount), 0);

  // Separate savings and emergency fund strictly
  const savingsAllocations = state.allocations.filter((a) => a.type === 'savings');
  const emergencyAllocations = state.allocations.filter((a) => a.type === 'emergency');
  const otherAllocations = state.allocations.filter(
    (a) => a.type !== 'savings' && a.type !== 'emergency'
  );

  const savingsAllocated = savingsAllocations.reduce(
    (sum, a) => sum + Math.max(0, a.allocatedAmount),
    0
  );
  const emergencyAllocated = emergencyAllocations.reduce(
    (sum, a) => sum + Math.max(0, a.allocatedAmount),
    0
  );

  const savingsReserved = savingsAllocations
    .filter((a) => a.isProtected)
    .reduce((sum, a) => sum + Math.max(0, a.allocatedAmount), 0);

  const emergencyReserved = emergencyAllocations
    .filter((a) => a.isProtected)
    .reduce((sum, a) => sum + Math.max(0, a.allocatedAmount), 0);

  // Prevent double-counting linked obligations inside protected non-savings/emergency allocations
  let otherProtectedReserved = 0;
  let deductedDoubleCountOffset = 0;

  for (const alloc of otherAllocations) {
    if (!alloc.isProtected || alloc.allocatedAmount <= 0) continue;
    const linkedUnpaidSum = unpaidNeeds
      .filter((need) => need.linkedAllocationId === alloc.id)
      .reduce((sum, need) => sum + Math.max(0, need.amount), 0);

    const netProtected = Math.max(0, alloc.allocatedAmount - linkedUnpaidSum);
    deductedDoubleCountOffset += Math.min(alloc.allocatedAmount, linkedUnpaidSum);
    otherProtectedReserved += netProtected;
  }

  const totalProtectedReserves = savingsReserved + emergencyReserved + otherProtectedReserved;
  const totalAllocatedAmount = state.allocations.reduce(
    (sum, a) => sum + Math.max(0, a.allocatedAmount),
    0
  );
  const unallocatedBalance = actualBalance - totalAllocatedAmount;
  const isOverAllocated = totalAllocatedAmount > Math.max(0, actualBalance);

  const safeToSpend = actualBalance - totalUnpaidNeeds - totalProtectedReserves;

  return {
    actualBalance,
    totalExpectedIncome,
    totalReceivedIncomeFromSources,
    totalActualIncomeTx,
    totalActualExpenseTx,
    totalUnpaidNeeds,
    totalPaidNeeds,
    savingsAllocated,
    emergencyAllocated,
    savingsReserved,
    emergencyReserved,
    otherProtectedReserved,
    totalProtectedReserves,
    totalAllocatedAmount,
    unallocatedBalance,
    isOverAllocated,
    safeToSpend,
    isNegativeSafeToSpend: safeToSpend < 0,
    breakdown: {
      actualBalance,
      unpaidObligationsTotal: totalUnpaidNeeds,
      savingsReserved,
      emergencyReserved,
      otherProtectedReserved,
      deductedDoubleCountOffset,
      safeToSpend,
    },
  };
}

export function resolveNextIncomeDate(state: FinancialState, referenceTodayISO = todayISO()): string | null {
  const candidates: string[] = [];
  if (state.account.nextIncomeDate && /^\d{4}-\d{2}-\d{2}$/.test(state.account.nextIncomeDate)) {
    if (daysBetween(referenceTodayISO, state.account.nextIncomeDate) >= 0) {
      candidates.push(state.account.nextIncomeDate);
    }
  }
  for (const source of state.incomeSources) {
    // Uncertain / one-time already-received sources do NOT produce a guaranteed recurring next date
    if (isUncertainFrequency(source.frequency) || source.incomeStatus === 'estimated') continue;
    if (source.frequency === 'Sekali saja' && source.isReceived) continue;
    if (source.nextExpectedDate && /^\d{4}-\d{2}-\d{2}$/.test(source.nextExpectedDate)) {
      if (daysBetween(referenceTodayISO, source.nextExpectedDate) >= 0) {
        candidates.push(source.nextExpectedDate);
      }
    }
  }
  if (candidates.length === 0) return null;
  candidates.sort();
  return candidates[0];
}

export function calculateFundRunway(
  state: FinancialState,
  snapshotInput?: FinancialSnapshot,
  referenceTodayISO = todayISO(),
  overrides?: RunwaySimulationOverrides
): FundRunwayProjection {
  const snapshot = snapshotInput ?? calculateFinancialSnapshot(state);

  const overrideNextDate =
    overrides && 'nextIncomeDate' in overrides
      ? overrides.nextIncomeDate && /^\d{4}-\d{2}-\d{2}$/.test(overrides.nextIncomeDate)
        ? overrides.nextIncomeDate
        : null
      : resolveNextIncomeDate(state, referenceTodayISO);

  const nextIncomeDate = overrideNextDate;
  const rawDaysUntilIncome = nextIncomeDate ? daysBetween(referenceTodayISO, nextIncomeDate) : null;
  const daysUntilNextIncome = rawDaysUntilIncome !== null ? Math.max(0, rawDaysUntilIncome) : null;
  const usingHorizonFallback = daysUntilNextIncome === null;

  const fallbackHorizon = Math.max(7, Math.min(120, Math.round(overrides?.planningHorizonDays ?? 30)));
  const periodTargetDays = daysUntilNextIncome !== null ? Math.max(1, daysUntilNextIncome) : fallbackHorizon;

  // Compute variable expenses in last 30 days
  const thirtyDaysAgoISO = addDaysISO(referenceTodayISO, -30);
  const recentVariableExpenses = state.transactions.filter(
    (t) =>
      t.type === 'expense' &&
      !t.linkedNeedId &&
      t.date >= thirtyDaysAgoISO &&
      t.date <= referenceTodayISO
  );

  let estimatedDailyBurn = 0;
  let burnRateSource: FundRunwayProjection['burnRateSource'] = 'none';

  const routineNeeds = state.plannedNeeds.filter(
    (n) =>
      n.status === 'unpaid' &&
      (n.category === 'Kebutuhan rutin' || n.category === 'Transportasi')
  );
  const routineNeedsSum = routineNeeds.reduce((sum, n) => sum + Math.max(0, n.amount), 0);

  if (
    overrides?.dailyBurnOverride !== undefined &&
    overrides.dailyBurnOverride !== null &&
    overrides.dailyBurnOverride > 0
  ) {
    estimatedDailyBurn = Math.round(overrides.dailyBurnOverride);
    burnRateSource = 'manual_override';
  } else if (overrides?.useManualBurn && state.account.dailyBurnFallback > 0) {
    estimatedDailyBurn = Math.round(state.account.dailyBurnFallback);
    burnRateSource = 'fallback_estimate';
  } else if (recentVariableExpenses.length >= 2) {
    const earliestDate = recentVariableExpenses.reduce(
      (min, t) => (t.date < min ? t.date : min),
      referenceTodayISO
    );
    const spanDays = Math.max(7, Math.min(30, daysBetween(earliestDate, referenceTodayISO) + 1));
    const totalVar = recentVariableExpenses.reduce((sum, t) => sum + Math.max(0, t.amount), 0);
    estimatedDailyBurn = Math.round(totalVar / spanDays);
    burnRateSource = 'actual_transactions';
  } else if (state.account.dailyBurnFallback > 0) {
    estimatedDailyBurn = Math.round(state.account.dailyBurnFallback);
    burnRateSource = 'fallback_estimate';
  } else if (routineNeedsSum > 0) {
    estimatedDailyBurn = Math.round(routineNeedsSum / periodTargetDays);
    burnRateSource = 'planned_routine';
  }

  const missingDataHints: string[] = [];
  if (!nextIncomeDate) {
    missingDataHints.push(
      `Tanggal pemasukan berikutnya belum terjadwal pasti, sehingga simulasi menggunakan rentang perencanaan ${fallbackHorizon} hari.`
    );
  }
  if (state.incomeSources.length === 0) {
    missingDataHints.push('Belum ada sumber pemasukan yang tercatat.');
  }
  if (estimatedDailyBurn <= 0 && state.plannedNeeds.filter((n) => n.status === 'unpaid').length === 0) {
    missingDataHints.push('Belum ada estimasi pengeluaran harian atau rencana kebutuhan.');
  }

  const isIncompleteData =
    estimatedDailyBurn <= 0 && snapshot.totalUnpaidNeeds === 0;

  // Free cash available for chronological cashflow simulation (excludes protected savings/emergency)
  const freeCashForRunway = snapshot.actualBalance - snapshot.totalProtectedReserves;

  // Avoid double counting routine planned needs when daily burn was derived from planned_routine
  const unpaidNeeds = state.plannedNeeds.filter((n) => n.status === 'unpaid');
  const scheduledNeeds =
    burnRateSource === 'planned_routine'
      ? unpaidNeeds.filter((n) => n.category !== 'Kebutuhan rutin' && n.category !== 'Transportasi')
      : unpaidNeeds;

  // Confirmed / scheduled future income arriving BEFORE the next cycle endpoint (never uncertain income!)
  const scheduledMidPeriodSources = state.incomeSources.filter((s) => {
    if (s.isReceived) return false;
    if (s.amount <= 0) return false;
    if (isUncertainFrequency(s.frequency) || s.incomeStatus === 'estimated') return false;
    if (!s.nextExpectedDate || !/^\d{4}-\d{2}-\d{2}$/.test(s.nextExpectedDate)) return false;
    const d = daysBetween(referenceTodayISO, s.nextExpectedDate);
    if (d < 0) return false;
    // If there is a target nextIncomeDate, only add mid-period income strictly before that date;
    // otherwise include scheduled incomes inside the planning horizon
    return daysUntilNextIncome !== null ? d < daysUntilNextIncome : d <= fallbackHorizon;
  });

  const simHorizonDays = Math.min(120, Math.max(periodTargetDays + 5, 30));
  const timeline: CashflowTimelinePoint[] = [];
  const cashflowWarnings: CashflowWarning[] = [];

  let runningBalance = freeCashForRunway;
  let runwayDays = 0;
  let depletionDate: string | null = null;
  let firstDeficitRecorded = false;

  const overdueNeeds = scheduledNeeds.filter((n) => daysBetween(referenceTodayISO, n.dueDate) < 0);
  const overdueAmount = overdueNeeds.reduce((s, n) => s + Math.max(0, n.amount), 0);

  let scheduledIncomeInPeriod = 0;
  let scheduledObligationsInPeriod = 0;

  for (let day = 0; day <= simHorizonDays; day++) {
    const currentISO = addDaysISO(referenceTodayISO, day);
    const dueToday = scheduledNeeds.filter((n) => n.dueDate === currentISO);
    const dueTodayAmount =
      dueToday.reduce((sum, n) => sum + Math.max(0, n.amount), 0) + (day === 0 ? overdueAmount : 0);

    const incomeTodayList = scheduledMidPeriodSources.filter((s) => s.nextExpectedDate === currentISO);
    const scheduledIncomeToday = incomeTodayList.reduce((sum, s) => sum + Math.max(0, s.amount), 0);

    const eventNames = [
      ...(day === 0 ? overdueNeeds.map((n) => `${n.name} (Lewat jatuh tempo)`) : []),
      ...dueToday.map((n) => n.name),
    ];
    const incomeEventNames = incomeTodayList.map((s) => s.name);

    if (day > 0) {
      runningBalance -= estimatedDailyBurn;
    }
    runningBalance += scheduledIncomeToday;
    runningBalance -= dueTodayAmount;

    if (day <= periodTargetDays) {
      scheduledIncomeInPeriod += scheduledIncomeToday;
      scheduledObligationsInPeriod += dueTodayAmount;
    }

    const isDeficit = runningBalance < 0;

    timeline.push({
      date: currentISO,
      dayIndex: day,
      projectedBalance: Math.round(runningBalance),
      obligationsDueToday: dueTodayAmount,
      scheduledIncomeToday,
      eventNames,
      incomeEventNames,
      isDeficit,
    });

    if (!isDeficit && !firstDeficitRecorded) {
      runwayDays = day;
    } else if (isDeficit && !firstDeficitRecorded) {
      firstDeficitRecorded = true;
      depletionDate = currentISO;
    }

    if (dueTodayAmount > 0 && isDeficit && day <= periodTargetDays) {
      cashflowWarnings.push({
        date: currentISO,
        title: eventNames.join(', ') || 'Jatuh tempo kewajiban',
        shortfallAmount: Math.abs(Math.round(runningBalance)),
        message: `Pada ${formatDateID(currentISO, true)}, proyeksi saldo kurang ${formatRupiah(
          Math.abs(runningBalance)
        )} setelah jatuh tempo ${eventNames.join(', ')}.`,
        severity: 'danger',
      });
    }
  }

  if (!firstDeficitRecorded && runningBalance >= 0) {
    runwayDays = simHorizonDays;
  }

  const periodEndPoint = timeline[Math.min(periodTargetDays, timeline.length - 1)];
  const projectedEndBalance = periodEndPoint ? periodEndPoint.projectedBalance : Math.round(freeCashForRunway);
  const estimatedNeededInPeriod = Math.round(
    estimatedDailyBurn * periodTargetDays + scheduledObligationsInPeriod
  );

  const bufferDays = daysUntilNextIncome !== null ? runwayDays - daysUntilNextIncome : runwayDays - fallbackHorizon;

  if (
    firstDeficitRecorded &&
    depletionDate &&
    runwayDays < periodTargetDays &&
    cashflowWarnings.length === 0
  ) {
    cashflowWarnings.push({
      date: depletionDate,
      title: 'Dana menipis sebelum akhir periode',
      shortfallAmount: Math.abs(Math.round(projectedEndBalance < 0 ? projectedEndBalance : estimatedDailyBurn)),
      message: `Dana diperkirakan habis pada ${formatDateID(depletionDate, true)} (${
        periodTargetDays - runwayDays
      } hari sebelum akhir periode).`,
      severity: 'warning',
    });
  }

  let status: RunwayStatus = 'Data belum lengkap';
  if (!isIncompleteData) {
    const thresholdDays = state.account.cashflowAlertThresholdDays || 5;
    if (snapshot.safeToSpend < 0 || runwayDays < periodTargetDays || projectedEndBalance < 0) {
      status = 'Berisiko';
    } else if (bufferDays <= thresholdDays || snapshot.safeToSpend < estimatedDailyBurn * 3) {
      status = 'Perlu perhatian';
    } else {
      status = 'Aman';
    }
  }

  const explanationFactors: string[] = [
    `Dana bebas untuk operasional: ${formatRupiah(freeCashForRunway)} (di luar Tabungan & Dana Darurat terlindungi ${formatRupiah(snapshot.totalProtectedReserves)}).`,
    `Kebutuhan harian: ${formatRupiah(estimatedDailyBurn)}/hari selama ${periodTargetDays} hari = ${formatRupiah(estimatedDailyBurn * periodTargetDays)}.`,
    scheduledObligationsInPeriod > 0
      ? `Kewajiban & rencana jatuh tempo dalam periode: ${formatRupiah(scheduledObligationsInPeriod)}.`
      : 'Tidak ada kewajiban belum dibayar dalam periode ini.',
  ];
  if (scheduledIncomeInPeriod > 0) {
    explanationFactors.push(
      `Pemasukan terjadwal pasti dalam periode: +${formatRupiah(scheduledIncomeInPeriod)} (pemasukan tidak menentu tidak dimasukkan).`
    );
  }

  return {
    actualBalance: snapshot.actualBalance,
    freeCashForRunway,
    nextIncomeDate,
    daysUntilNextIncome,
    planningHorizonDays: periodTargetDays,
    usingHorizonFallback,
    estimatedDailyBurn,
    burnRateSource,
    runwayDays,
    estimatedNeededInPeriod,
    projectedEndBalance,
    scheduledIncomeInPeriod,
    scheduledObligationsInPeriod,
    depletionDate,
    bufferDays,
    status,
    isIncompleteData,
    missingDataHints,
    explanationFactors,
    timeline,
    cashflowWarnings,
  };
}

export function simulateScenario(
  state: FinancialState,
  currentSnapshot: FinancialSnapshot,
  currentRunway: FundRunwayProjection,
  input: SimulationInput,
  referenceTodayISO = todayISO()
): SimulationImpact {
  const cost = Math.max(0, input.amount);
  const delayDays = Math.max(0, input.delayIncomeDays ?? 0);

  const simulatedBalance = currentSnapshot.actualBalance - cost;
  const simulatedNextIncomeDate =
    delayDays > 0 && currentRunway.nextIncomeDate
      ? addDaysISO(currentRunway.nextIncomeDate, delayDays)
      : state.account.nextIncomeDate;

  const simulatedState: FinancialState = {
    ...state,
    account: {
      ...state.account,
      actualBalance: simulatedBalance,
      nextIncomeDate: simulatedNextIncomeDate,
    },
  };

  const simSnapshot = calculateFinancialSnapshot(simulatedState);
  const simRunway = calculateFundRunway(simulatedState, simSnapshot, referenceTodayISO);

  const coversUnpaidNeeds = simulatedBalance >= currentSnapshot.totalUnpaidNeeds;
  const freeCashAfterNeeds = simulatedBalance - currentSnapshot.totalUnpaidNeeds;

  let savingsAfterImpact = currentSnapshot.savingsReserved;
  let emergencyAfterImpact = currentSnapshot.emergencyReserved;
  let impactsSavingsOrEmergency = false;

  if (simSnapshot.safeToSpend < 0) {
    const deficit = Math.abs(simSnapshot.safeToSpend);
    if (currentSnapshot.savingsReserved > 0 || currentSnapshot.emergencyReserved > 0) {
      impactsSavingsOrEmergency = true;
      const takeFromSavings = Math.min(currentSnapshot.savingsReserved, deficit);
      savingsAfterImpact = Math.max(0, currentSnapshot.savingsReserved - takeFromSavings);
      const remainingDeficit = Math.max(0, deficit - takeFromSavings);
      emergencyAfterImpact = Math.max(0, currentSnapshot.emergencyReserved - remainingDeficit);
    }
  }

  let riskLevel: SimulationImpact['riskLevel'] = 'aman';
  let recommendation =
    'Pengeluaran ini masih berada di dalam batas Safe-to-Spend dan tidak mengganggu kewajiban maupun dana cadanganmu.';

  if (!coversUnpaidNeeds || freeCashAfterNeeds < 0) {
    riskLevel = 'berisiko';
    recommendation =
      'Peringatan: Saldo setelah skenario ini tidak cukup menutup kewajiban yang belum dibayar. Sebaiknya tunda atau cari alternatif lebih hemat.';
  } else if (simSnapshot.safeToSpend < 0 || simRunway.status === 'Berisiko') {
    riskLevel = 'berisiko';
    recommendation =
      'Skenario ini membuat Safe-to-Spend menjadi negatif dan berisiko membuat dana habis sebelum akhir periode. Pertimbangkan menunggu 24-48 jam atau memilih opsi lebih terjangkau.';
  } else if (simRunway.status === 'Perlu perhatian' || simSnapshot.safeToSpend < currentSnapshot.safeToSpend * 0.35) {
    riskLevel = 'hati-hati';
    recommendation =
      'Secara teknis masih bisa dilakukan, tetapi buffer dana menjelang pemasukan berikutnya menjadi tipis. Pastikan tidak ada pengeluaran mendadak.';
  }

  return {
    balanceBefore: currentSnapshot.actualBalance,
    balanceAfter: simulatedBalance,
    safeToSpendBefore: currentSnapshot.safeToSpend,
    safeToSpendAfter: simSnapshot.safeToSpend,
    unpaidNeedsTotal: currentSnapshot.totalUnpaidNeeds,
    coversUnpaidNeeds,
    impactsSavingsOrEmergency,
    savingsAfterImpact,
    emergencyAfterImpact,
    runwayDaysBefore: currentRunway.runwayDays,
    runwayDaysAfter: simRunway.runwayDays,
    runwayStatusBefore: currentRunway.status,
    runwayStatusAfter: simRunway.status,
    recommendation,
    riskLevel,
  };
}

const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

function computeTrendDirectionSummary(points: WrappedTrendPoint[]): string | null {
  if (points.length < 2) return null;
  if (points.length === 2) {
    const first = points[0].amount;
    const second = points[1].amount;
    if (first <= 0 && second <= 0) return 'Tren pengeluaran relatif stabil';
    if (first <= 0 && second > 0) return 'Tren pengeluaran cenderung meningkat';
    const ratio = (second - first) / first;
    if (ratio <= -0.08) return 'Tren pengeluaran cenderung menurun';
    if (ratio >= 0.08) return 'Tren pengeluaran cenderung meningkat';
    return 'Tren pengeluaran relatif stabil';
  }

  const mid = Math.floor(points.length / 2);
  const firstHalf = points.slice(0, mid);
  const secondHalf = points.slice(mid);
  const firstAvg = firstHalf.reduce((s, p) => s + p.amount, 0) / Math.max(1, firstHalf.length);
  const secondAvg = secondHalf.reduce((s, p) => s + p.amount, 0) / Math.max(1, secondHalf.length);

  if (firstAvg <= 0 && secondAvg <= 0) return 'Tren pengeluaran relatif stabil';
  if (firstAvg <= 0 && secondAvg > 0) return 'Tren pengeluaran cenderung meningkat';

  const ratio = (secondAvg - firstAvg) / firstAvg;
  if (ratio <= -0.08) return 'Tren pengeluaran cenderung menurun';
  if (ratio >= 0.08) return 'Tren pengeluaran cenderung meningkat';
  return 'Tren pengeluaran relatif stabil';
}

export function calculateFinancialRecap(
  transactions: FinancialTransaction[],
  mode: RecapPeriodMode,
  selectedMonth: number,
  selectedYear: number,
  hiddenCategories: string[] = [],
  referenceTodayISO = todayISO()
): FinancialRecapSummary {
  const hiddenSet = new Set(hiddenCategories);
  const currentYear = Number(referenceTodayISO.slice(0, 4));
  const thirtyStart = addDaysISO(referenceTodayISO, -29);
  const mm = String(selectedMonth + 1).padStart(2, '0');
  const selectedMonthKey = `${selectedYear}-${mm}`;
  const daysInSelectedMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
  const monthStart = `${selectedMonthKey}-01`;
  const monthEnd = `${selectedMonthKey}-${String(daysInSelectedMonth).padStart(2, '0')}`;

  const filteredByPeriod =
    mode === 'all'
      ? transactions
      : mode === 'last30'
      ? transactions.filter(
          (t) => /^\d{4}-\d{2}-\d{2}/.test(t.date) && t.date >= thirtyStart && t.date <= referenceTodayISO
        )
      : mode === 'yearly'
      ? transactions.filter(
          (t) => /^\d{4}-\d{2}-\d{2}/.test(t.date) && Number(t.date.slice(0, 4)) === selectedYear
        )
      : transactions.filter((t) => {
          if (!/^\d{4}-\d{2}-\d{2}/.test(t.date)) return false;
          const [y, m] = t.date.split('-').map(Number);
          return y === selectedYear && m - 1 === selectedMonth;
        });

  const sortedAllDates = transactions
    .map((t) => t.date)
    .filter((d) => /^\d{4}-\d{2}-\d{2}/.test(d))
    .sort();

  const sortedYearDates = filteredByPeriod
    .map((t) => t.date)
    .filter((d) => /^\d{4}-\d{2}-\d{2}/.test(d))
    .sort();

  const isOngoingPeriod = mode === 'yearly' && selectedYear === currentYear;

  const periodStartDate =
    mode === 'monthly'
      ? monthStart
      : mode === 'yearly'
      ? `${selectedYear}-01-01`
      : mode === 'last30'
      ? thirtyStart
      : sortedAllDates[0] ?? null;
  const periodEndDate =
    mode === 'monthly'
      ? monthEnd
      : mode === 'yearly'
      ? isOngoingPeriod
        ? sortedYearDates[sortedYearDates.length - 1] ?? referenceTodayISO
        : `${selectedYear}-12-31`
      : mode === 'last30'
      ? referenceTodayISO
      : sortedAllDates[sortedAllDates.length - 1] ?? null;

  const periodLabel =
    mode === 'all'
      ? 'Sejak Awal Menggunakan DompetSadar'
      : mode === 'yearly'
      ? `Tahun ${selectedYear}`
      : mode === 'last30'
      ? '30 Hari Terakhir'
      : formatMonthYearID(selectedMonth, selectedYear);

  const periodDescription =
    mode === 'all'
      ? periodStartDate && periodEndDate
        ? `Seluruh riwayat tercatat (${formatDateID(periodStartDate, false)} s.d. ${formatDateID(
            periodEndDate,
            false
          )})`
        : 'Seluruh data aktual sejak pertama kali menggunakan DompetSadar'
      : mode === 'yearly'
      ? isOngoingPeriod
        ? `Tahun berjalan (${formatDateID(periodStartDate!, false)} s.d. ${formatDateID(
            periodEndDate!,
            false
          )} · belum 1 tahun penuh)`
        : `1 tahun kalender (${formatDateID(periodStartDate!, false)} s.d. ${formatDateID(
            periodEndDate!,
            false
          )})`
      : mode === 'last30'
      ? `30 hari berjalan (${formatDateID(thirtyStart, false)} s.d. ${formatDateID(
          referenceTodayISO,
          false
        )})`
      : `1 bulan kalender (${formatDateID(monthStart, false)} s.d. ${formatDateID(monthEnd, false)})`;

  const allPeriodExpenseTx = filteredByPeriod.filter((t) => t.type === 'expense');
  const visibleExpenseTx = allPeriodExpenseTx.filter((t) => !hiddenSet.has(t.category));
  const incomeTx = filteredByPeriod.filter((t) => t.type === 'income');

  const totalActualIncome = incomeTx.reduce((s, t) => s + Math.max(0, t.amount), 0);
  const totalActualExpenseUnfiltered = allPeriodExpenseTx.reduce(
    (s, t) => s + Math.max(0, t.amount),
    0
  );
  const totalActualExpense = visibleExpenseTx.reduce((s, t) => s + Math.max(0, t.amount), 0);
  const netCashflow = totalActualIncome - totalActualExpense;
  const netCashflowUnfiltered = totalActualIncome - totalActualExpenseUnfiltered;

  if (filteredByPeriod.length === 0 || visibleExpenseTx.length === 0) {
    return {
      periodLabel,
      periodStartDate,
      periodEndDate,
      periodDescription,
      isOngoingPeriod,
      hasTransactions: filteredByPeriod.length > 0,
      hasExpenses: false,
      totalActualIncome,
      totalActualExpense: 0,
      totalActualExpenseUnfiltered,
      netCashflow,
      netCashflowUnfiltered,
      transactionCount: filteredByPeriod.length,
      incomeCount: incomeTx.length,
      expenseCount: 0,
      activeSpendingDays: 0,
      averageExpensePerTransaction: 0,
      biggestExpense: null,
      topExpenseCategory: null,
      mostFrequentCategory: null,
      top5Expenses: [],
      categoryBreakdown: [],
      expenseTrend: [],
      dailyExpenseTrend: [],
      weeklyExpenseTrend: [],
      monthlyExpenseTrend: [],
      trendGranularity: mode === 'last30' ? 'daily' : 'monthly',
      trendSummaryText: null,
      highestSpendPoint: null,
      lowestSpendPoint: null,
      patternAverageAmount: 0,
      patternAverageUnit: 'per hari aktif',
      previousMonthComparison: null,
      comparisonInsufficientReason:
        mode === 'all'
          ? 'Mode Sejak Awal Menggunakan DompetSadar menampilkan akumulasi seluruh riwayat transaksi tanpa periode pembanding terpisah.'
          : 'Belum ada transaksi pengeluaran aktual yang cukup untuk dibandingkan.',
      balanceChange: netCashflowUnfiltered,
      insights: [],
      evaluationTips: [],
    };
  }

  const categoryMap = new Map<string, { amount: number; count: number }>();
  const uniqueDays = new Set<string>();
  const dailyMap = new Map<string, { amount: number; count: number }>();
  const weeklyMap = new Map<
    string,
    { label: string; fullLabel: string; amount: number; count: number }
  >();

  for (const tx of visibleExpenseTx) {
    uniqueDays.add(tx.date);
    const prev = categoryMap.get(tx.category) ?? { amount: 0, count: 0 };
    categoryMap.set(tx.category, {
      amount: prev.amount + Math.max(0, tx.amount),
      count: prev.count + 1,
    });

    if (/^\d{4}-\d{2}-\d{2}/.test(tx.date)) {
      const prevDay = dailyMap.get(tx.date) ?? { amount: 0, count: 0 };
      dailyMap.set(tx.date, {
        amount: prevDay.amount + Math.max(0, tx.amount),
        count: prevDay.count + 1,
      });

      // Build weekly bucket only for recorded dates (never fabricates empty periods)
      if (mode === 'monthly') {
        const dayNum = Number(tx.date.slice(8, 10));
        const weekIdx = Math.min(4, Math.floor((dayNum - 1) / 7) + 1);
        const startDay = (weekIdx - 1) * 7 + 1;
        const endDay = weekIdx === 4 ? daysInSelectedMonth : weekIdx * 7;
        const key = `${selectedMonthKey}-w${weekIdx}`;
        const prevW = weeklyMap.get(key) ?? {
          label: `Mg ${weekIdx}`,
          fullLabel: `Minggu ${weekIdx} (${startDay}-${endDay} ${SHORT_MONTHS_ID[selectedMonth]} ${selectedYear})`,
          amount: 0,
          count: 0,
        };
        weeklyMap.set(key, {
          ...prevW,
          amount: prevW.amount + Math.max(0, tx.amount),
          count: prevW.count + 1,
        });
      } else if (mode === 'last30') {
        const offsetDays = Math.max(0, Math.min(29, daysBetween(thirtyStart, tx.date)));
        const bucketIdx = Math.min(3, Math.floor(offsetDays / 7));
        const bStart = addDaysISO(thirtyStart, bucketIdx * 7);
        const bEnd = bucketIdx === 3 ? referenceTodayISO : addDaysISO(thirtyStart, bucketIdx * 7 + 6);
        const key = `last30-w${bucketIdx + 1}`;
        const prevW = weeklyMap.get(key) ?? {
          label: `Mg ${bucketIdx + 1}`,
          fullLabel: `${formatDateID(bStart, true).replace(/\s\d{4}$/, '')} - ${formatDateID(
            bEnd,
            true
          )}`,
          amount: 0,
          count: 0,
        };
        weeklyMap.set(key, {
          ...prevW,
          amount: prevW.amount + Math.max(0, tx.amount),
          count: prevW.count + 1,
        });
      }
    }
  }

  // Monthly progression uses ALL recorded months (no 12-month truncation);
  // in yearly mode, includes ONLY recorded months within selectedYear;
  // in monthly mode, capped up to selectedMonthKey so past-month recaps remain chronologically accurate.
  const monthlyMap = new Map<string, { amount: number; count: number }>();
  for (const tx of transactions) {
    if (tx.type !== 'expense' || hiddenSet.has(tx.category) || !/^\d{4}-\d{2}-\d{2}/.test(tx.date)) {
      continue;
    }
    const txYear = Number(tx.date.slice(0, 4));
    const monthKey = tx.date.slice(0, 7);
    if (mode === 'yearly' && txYear !== selectedYear) {
      continue;
    }
    if (mode === 'monthly' && monthKey > selectedMonthKey) {
      continue;
    }
    const prevM = monthlyMap.get(monthKey) ?? { amount: 0, count: 0 };
    monthlyMap.set(monthKey, {
      amount: prevM.amount + Math.max(0, tx.amount),
      count: prevM.count + 1,
    });
  }

  const dailyExpenseTrend: WrappedTrendPoint[] = Array.from(dailyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([dateKey, data]) => ({
      key: dateKey,
      label: formatDateID(dateKey, true).replace(/\s\d{4}$/, ''),
      fullLabel: formatDateID(dateKey, false),
      amount: data.amount,
      count: data.count,
    }));

  const weeklyExpenseTrend: WrappedTrendPoint[] = Array.from(weeklyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, data]) => ({
      key,
      label: data.label,
      fullLabel: data.fullLabel,
      amount: data.amount,
      count: data.count,
    }));

  const monthlyExpenseTrend: WrappedTrendPoint[] = Array.from(monthlyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([monthKey, data]) => {
      const [y, m] = monthKey.split('-').map(Number);
      const shortMonth = SHORT_MONTHS_ID[(m - 1 + 12) % 12];
      return {
        key: monthKey,
        label: mode === 'yearly' ? shortMonth : `${shortMonth} ${String(y).slice(-2)}`,
        fullLabel: formatMonthYearID(m - 1, y),
        amount: data.amount,
        count: data.count,
      };
    });

  const trendGranularity: 'daily' | 'weekly' | 'monthly' =
    mode === 'yearly' || mode === 'all'
      ? 'monthly'
      : dailyExpenseTrend.length > 10 && weeklyExpenseTrend.length >= 2
      ? 'weekly'
      : 'daily';

  const expenseTrend =
    trendGranularity === 'monthly'
      ? monthlyExpenseTrend
      : trendGranularity === 'weekly'
      ? weeklyExpenseTrend
      : dailyExpenseTrend;
  const trendSummaryText = computeTrendDirectionSummary(expenseTrend);

  const highestSpendPoint =
    expenseTrend.length > 0
      ? expenseTrend.reduce((max, pt) => (pt.amount > max.amount ? pt : max), expenseTrend[0])
      : null;
  const lowestSpendPoint =
    expenseTrend.length >= 2
      ? expenseTrend.reduce((min, pt) => (pt.amount < min.amount ? pt : min), expenseTrend[0])
      : null;
  const patternAverageAmount =
    expenseTrend.length > 0
      ? Math.round(expenseTrend.reduce((sum, pt) => sum + pt.amount, 0) / expenseTrend.length)
      : 0;
  const patternAverageUnit =
    trendGranularity === 'daily'
      ? 'per hari aktif'
      : trendGranularity === 'weekly'
      ? 'per minggu tercatat'
      : 'per bulan tercatat';

  const categoryBreakdown: RecapCategoryStat[] = Array.from(categoryMap.entries())
    .sort((a, b) => b[1].amount - a[1].amount)
    .map(([category, data], index) => ({
      category,
      amount: data.amount,
      percentage: totalActualExpense > 0 ? Math.round((data.amount / totalActualExpense) * 100) : 0,
      count: data.count,
      color: RECAP_COLORS[index % RECAP_COLORS.length],
    }));

  const topExpenseCategory = categoryBreakdown[0] ?? null;
  const mostFrequentCategory =
    [...categoryBreakdown].sort((a, b) => b.count - a.count || b.amount - a.amount)[0] ?? null;

  const top5Expenses = [...visibleExpenseTx].sort((a, b) => b.amount - a.amount).slice(0, 5);
  const biggestExpense = top5Expenses[0] ?? null;
  const averageExpensePerTransaction = Math.round(totalActualExpense / visibleExpenseTx.length);

  let previousMonthComparison: FinancialRecapSummary['previousMonthComparison'] = null;
  let comparisonInsufficientReason: string | null = null;
  if (mode === 'monthly') {
    const prevMonth = selectedMonth === 0 ? 11 : selectedMonth - 1;
    const prevYear = selectedMonth === 0 ? selectedYear - 1 : selectedYear;
    const prevLabel = formatMonthYearID(prevMonth, prevYear);
    const prevTx = transactions.filter((t) => {
      if (t.type !== 'expense' || hiddenSet.has(t.category) || !/^\d{4}-\d{2}-\d{2}/.test(t.date)) {
        return false;
      }
      const [y, m] = t.date.split('-').map(Number);
      return y === prevYear && m - 1 === prevMonth;
    });

    if (prevTx.length > 0) {
      const previousTotalExpense = prevTx.reduce((s, t) => s + Math.max(0, t.amount), 0);
      const differenceAmount = totalActualExpense - previousTotalExpense;
      const differencePercent =
        previousTotalExpense > 0
          ? Math.round((differenceAmount / previousTotalExpense) * 100)
          : 0;
      const trend =
        differenceAmount > 0 ? 'naik' : differenceAmount < 0 ? 'turun' : 'stabil';

      previousMonthComparison = {
        previousPeriodLabel: prevLabel,
        previousTotalExpense,
        differenceAmount,
        differencePercent,
        trend,
      };
    } else {
      comparisonInsufficientReason = `Belum ada transaksi pengeluaran aktual pada ${prevLabel} sebagai pembanding yang sebanding.`;
    }
  } else if (mode === 'yearly') {
    const prevYear = selectedYear - 1;
    const prevLabel = `Tahun ${prevYear}`;
    const prevYearTx = transactions.filter(
      (t) =>
        t.type === 'expense' &&
        !hiddenSet.has(t.category) &&
        /^\d{4}-\d{2}-\d{2}/.test(t.date) &&
        Number(t.date.slice(0, 4)) === prevYear
    );
    if (prevYearTx.length > 0) {
      const previousTotalExpense = prevYearTx.reduce((s, t) => s + Math.max(0, t.amount), 0);
      const differenceAmount = totalActualExpense - previousTotalExpense;
      const differencePercent =
        previousTotalExpense > 0
          ? Math.round((differenceAmount / previousTotalExpense) * 100)
          : 0;
      const trend =
        differenceAmount > 0 ? 'naik' : differenceAmount < 0 ? 'turun' : 'stabil';

      previousMonthComparison = {
        previousPeriodLabel: prevLabel,
        previousTotalExpense,
        differenceAmount,
        differencePercent,
        trend,
      };
    } else {
      comparisonInsufficientReason = `Belum ada transaksi pengeluaran aktual pada ${prevLabel} sebagai pembanding yang seimbang.`;
    }
  } else if (mode === 'last30') {
    const prev30Start = addDaysISO(referenceTodayISO, -59);
    const prev30End = addDaysISO(referenceTodayISO, -30);
    const prev30Tx = transactions.filter(
      (t) =>
        t.type === 'expense' &&
        !hiddenSet.has(t.category) &&
        /^\d{4}-\d{2}-\d{2}/.test(t.date) &&
        t.date >= prev30Start &&
        t.date <= prev30End
    );
    if (prev30Tx.length > 0) {
      const previousTotalExpense = prev30Tx.reduce((s, t) => s + Math.max(0, t.amount), 0);
      const differenceAmount = totalActualExpense - previousTotalExpense;
      const differencePercent =
        previousTotalExpense > 0
          ? Math.round((differenceAmount / previousTotalExpense) * 100)
          : 0;
      const trend =
        differenceAmount > 0 ? 'naik' : differenceAmount < 0 ? 'turun' : 'stabil';
      previousMonthComparison = {
        previousPeriodLabel: '30 Hari Sebelumnya',
        previousTotalExpense,
        differenceAmount,
        differencePercent,
        trend,
      };
    } else {
      comparisonInsufficientReason =
        'Belum ada transaksi pengeluaran aktual pada rentang 30 hari sebelumnya sebagai pembanding.';
    }
  } else {
    comparisonInsufficientReason =
      'Mode Sejak Awal Menggunakan DompetSadar menampilkan akumulasi seluruh riwayat tanpa pembanding antar-siklus.';
  }

  const insights: string[] = [];
  if (topExpenseCategory) {
    insights.push(
      `Pos pengeluaran terbesarmu adalah ${topExpenseCategory.category} dengan porsi ${topExpenseCategory.percentage}% dari total pengeluaran periode ini.`
    );
  }
  if (mostFrequentCategory && mostFrequentCategory.category !== topExpenseCategory?.category) {
    insights.push(
      `Transaksi paling sering muncul pada kategori ${mostFrequentCategory.category} (${mostFrequentCategory.count} kali tercatat).`
    );
  } else if (mostFrequentCategory) {
    insights.push(
      `Selain nominal terbesar, ${mostFrequentCategory.category} juga paling sering muncul (${mostFrequentCategory.count} transaksi pada ${uniqueDays.size} hari aktif).`
    );
  }
  if (biggestExpense && totalActualExpense > 0) {
    const sharePct = Math.round((biggestExpense.amount / totalActualExpense) * 100);
    if (sharePct >= 30 && visibleExpenseTx.length > 1) {
      insights.push(
        `Satu pengeluaran terbesar di kategori ${biggestExpense.category} menyumbang ${sharePct}% dari total pengeluaran periode ini.`
      );
    }
  }
  if (previousMonthComparison) {
    const absPct = Math.abs(previousMonthComparison.differencePercent);
    if (previousMonthComparison.trend === 'turun') {
      insights.push(
        `Pengeluaranmu tercatat lebih hemat ${absPct}% dibanding ${previousMonthComparison.previousPeriodLabel}.`
      );
    } else if (previousMonthComparison.trend === 'naik') {
      insights.push(
        `Pengeluaran tercatat naik ${absPct}% dibanding ${previousMonthComparison.previousPeriodLabel}.`
      );
    } else {
      insights.push(
        `Ritme pengeluaranmu stabil sama seperti ${previousMonthComparison.previousPeriodLabel}.`
      );
    }
  }

  const evaluationTips: string[] = [];
  if (topExpenseCategory && topExpenseCategory.percentage >= 45) {
    evaluationTips.push(
      `Pos ${topExpenseCategory.category} menyerap ${topExpenseCategory.percentage}% pengeluaran. Pertimbangkan menetapkan batas mingguan untuk pos ini pada rencana siklus berikutnya.`
    );
  } else if (visibleExpenseTx.length >= 2) {
    evaluationTips.push(
      `Distribusi pengeluaran tersebar di ${categoryBreakdown.length} kategori dengan rata-rata ${visibleExpenseTx.length > 0 ? Math.round(visibleExpenseTx.length / Math.max(1, uniqueDays.size)) : 1} transaksi per hari aktif.`
    );
  }
  if (mostFrequentCategory && mostFrequentCategory.count >= 4) {
    evaluationTips.push(
      `Pantau pengeluaran berulang di pos ${mostFrequentCategory.category} (${mostFrequentCategory.count}x) agar akumulasi transaksi kecil tetap sesuai Safe-to-Spend.`
    );
  } else {
    evaluationTips.push(
      'Gunakan Simulator Keputusan sebelum check-out keinginan baru agar dana aman tetap terjaga hingga pemasukan berikutnya.'
    );
  }

  return {
    periodLabel,
    periodStartDate,
    periodEndDate,
    periodDescription,
    isOngoingPeriod,
    hasTransactions: true,
    hasExpenses: true,
    totalActualIncome,
    totalActualExpense,
    totalActualExpenseUnfiltered,
    netCashflow,
    netCashflowUnfiltered,
    transactionCount: filteredByPeriod.length,
    incomeCount: incomeTx.length,
    expenseCount: visibleExpenseTx.length,
    activeSpendingDays: uniqueDays.size,
    averageExpensePerTransaction,
    biggestExpense,
    topExpenseCategory,
    mostFrequentCategory,
    top5Expenses,
    categoryBreakdown,
    expenseTrend,
    dailyExpenseTrend,
    weeklyExpenseTrend,
    monthlyExpenseTrend,
    trendGranularity,
    trendSummaryText,
    highestSpendPoint,
    lowestSpendPoint,
    patternAverageAmount,
    patternAverageUnit,
    previousMonthComparison,
    comparisonInsufficientReason,
    balanceChange: netCashflowUnfiltered,
    insights,
    evaluationTips,
  };
}
