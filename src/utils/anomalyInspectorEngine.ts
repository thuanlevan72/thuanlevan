import {
  ANOMALY_DAYS,
  AnomalyDayDefinition,
  AnomalyVerdict,
  DossierField,
  InspectionCase,
} from '../data/anomalyCases.ts';

export type AnomalyDifficultyId = 'trainee' | 'inspector' | 'nightmare';

export interface AnomalyDifficultyConfig {
  readonly id: AnomalyDifficultyId;
  readonly label: string;
  readonly badge: string;
  readonly description: string;
  readonly initialReputation: number;
  readonly timeLimitPerCaseSec: number | null; // null = untimed
  readonly dailyInvestigationTokens: number;
  readonly scoreMultiplier: number;
  readonly penaltyMultiplier: number;
  readonly redactNightmareFields: boolean;
}

export const ANOMALY_DIFFICULTIES: Record<AnomalyDifficultyId, AnomalyDifficultyConfig> = {
  trainee: {
    id: 'trainee',
    label: 'Tập Sự',
    badge: 'Dễ · Không giới hạn giờ',
    description: 'Phạt nhẹ (×0.75), 5 điểm điều tra/ngày, không áp lực thời gian để rèn kỹ năng soi mâu thuẫn.',
    initialReputation: 100,
    timeLimitPerCaseSec: null,
    dailyInvestigationTokens: 5,
    scoreMultiplier: 1,
    penaltyMultiplier: 0.75,
    redactNightmareFields: false,
  },
  inspector: {
    id: 'inspector',
    label: 'Kiểm Duyệt Viên',
    badge: 'Chuẩn · 45s/hồ sơ · ×1.3đ',
    description: 'Ca trực tiêu chuẩn với đồng hồ 45s mỗi hồ sơ, 3 điểm điều tra/ngày và thưởng suy luận ×1.3.',
    initialReputation: 100,
    timeLimitPerCaseSec: 45,
    dailyInvestigationTokens: 3,
    scoreMultiplier: 1.3,
    penaltyMultiplier: 1,
    redactNightmareFields: false,
  },
  nightmare: {
    id: 'nightmare',
    label: 'Hội Đồng Ác Mộng',
    badge: 'Khó · 28s · Che dữ liệu · ×1.85đ',
    description: 'Uy tín đầu ca 80, đồng hồ 28s, 1 trường CSDL bị mã hóa che mờ — buộc phải dùng UV/Thẩm vấn & trích dẫn điều luật!',
    initialReputation: 80,
    timeLimitPerCaseSec: 28,
    dailyInvestigationTokens: 2,
    scoreMultiplier: 1.85,
    penaltyMultiplier: 1.35,
    redactNightmareFields: true,
  },
};

export interface VerdictEvaluationOptions {
  readonly difficulty?: AnomalyDifficultyId;
  readonly citedRuleCodes?: readonly string[];
  readonly usedForensicAssist?: boolean;
}

export interface VerdictEvaluationResult {
  isCorrect: boolean;
  chosenVerdict: AnomalyVerdict;
  expectedVerdict: AnomalyVerdict;
  scoreDelta: number;
  clueBonus: number;
  ruleCitationBonus: number;
  matchedCluesCount: number;
  matchedRuleCodes: string[];
  reputationDelta: number;
  feedbackTitle: string;
  feedbackDetail: string;
}

export interface AnomalyProgressState {
  currentDayIndex: number; // 0-based index into ANOMALY_DAYS
  currentCaseIndex: number; // 0-based index into day.cases
  difficulty: AnomalyDifficultyId;
  score: number;
  bestScore: number;
  reputation: number; // 0..100
  investigationTokens: number;
  streak: number;
  correctCount: number;
  totalProcessed: number;
  highestUnlockedDay: number; // 1..ANOMALY_DAYS.length
}

export const INITIAL_REPUTATION = 100;
export const MAX_REPUTATION = 100;

export const VERDICT_LABELS: Record<AnomalyVerdict, { label: string; stamp: string }> = {
  approve: { label: 'Duyệt', stamp: 'ĐÃ DUYỆT' },
  reject: { label: 'Từ Chối', stamp: 'TỪ CHỐI' },
  alarm: { label: 'Báo Động', stamp: 'BÁO ĐỘNG ĐỎ' },
};

export function createInitialAnomalyProgress(
  startDayNumber = 1,
  bestScore = 0,
  highestUnlockedDay = 1,
  difficulty: AnomalyDifficultyId = 'inspector'
): AnomalyProgressState {
  const safeDayIdx = Math.max(0, Math.min(ANOMALY_DAYS.length - 1, startDayNumber - 1));
  const diffCfg = ANOMALY_DIFFICULTIES[difficulty] ?? ANOMALY_DIFFICULTIES.inspector;
  return {
    currentDayIndex: safeDayIdx,
    currentCaseIndex: 0,
    difficulty,
    score: 0,
    bestScore: Math.max(0, bestScore),
    reputation: diffCfg.initialReputation,
    investigationTokens: diffCfg.dailyInvestigationTokens,
    streak: 0,
    correctCount: 0,
    totalProcessed: 0,
    highestUnlockedDay: Math.max(1, Math.min(ANOMALY_DAYS.length, highestUnlockedDay)),
  };
}

export function getActiveDay(progress: AnomalyProgressState): AnomalyDayDefinition {
  return ANOMALY_DAYS[Math.max(0, Math.min(ANOMALY_DAYS.length - 1, progress.currentDayIndex))];
}

export function getActiveCase(progress: AnomalyProgressState): InspectionCase | null {
  const day = getActiveDay(progress);
  return day.cases[progress.currentCaseIndex] ?? null;
}

/**
 * Infers which rule codes (e.g. ['QT-03']) apply to a case by analyzing rule severity
 * and case expectedVerdict/explanation keywords.
 */
export function inferExpectedRuleCodes(
  day: AnomalyDayDefinition,
  caseItem: InspectionCase
): string[] {
  if (caseItem.expectedVerdict === 'approve') return [];

  const matchedCodes: string[] = [];
  const hay = `${caseItem.explanationVi} ${caseItem.statement}`.toLowerCase();

  for (const rule of day.rules) {
    if (hay.includes(rule.code.toLowerCase())) {
      matchedCodes.push(rule.code);
    }
  }

  if (matchedCodes.length > 0) return matchedCodes;

  // Fallback by severity matching verdict tier
  if (caseItem.expectedVerdict === 'alarm') {
    const crit = day.rules.find((r) => r.severity === 'critical');
    if (crit) return [crit.code];
  }
  const nonCrit = day.rules.filter((r) => r.severity !== 'critical').map((r) => r.code);
  return nonCrit.length > 0 ? nonCrit : day.rules.map((r) => r.code);
}

export function evaluateInspectionVerdict(
  caseItem: InspectionCase,
  chosenVerdict: AnomalyVerdict,
  flaggedClueIds: readonly string[],
  currentStreak = 0,
  options?: VerdictEvaluationOptions
): VerdictEvaluationResult {
  const isCorrect = chosenVerdict === caseItem.expectedVerdict;
  const difficulty = options?.difficulty;
  const diffCfg = difficulty ? ANOMALY_DIFFICULTIES[difficulty] : null;
  const scoreMult = diffCfg ? diffCfg.scoreMultiplier : 1;
  const penaltyMult = diffCfg ? diffCfg.penaltyMultiplier : 1;

  const validCluesSet = new Set(caseItem.validClueIds);
  let matchedCluesCount = 0;
  for (const id of new Set(flaggedClueIds)) {
    if (validCluesSet.has(id)) {
      matchedCluesCount++;
    }
  }

  // Rule citation evaluation
  const dayDef = ANOMALY_DAYS.find((d) => d.cases.some((c) => c.id === caseItem.id));
  const expectedRuleCodes = dayDef ? inferExpectedRuleCodes(dayDef, caseItem) : [];
  const cited = Array.from(new Set(options?.citedRuleCodes ?? []));
  const matchedRuleCodes =
    caseItem.expectedVerdict === 'approve'
      ? []
      : cited.filter((code) => expectedRuleCodes.includes(code));

  if (isCorrect) {
    const basePoints = caseItem.expectedVerdict === 'alarm' ? 140 : 100;
    const streakBonus = Math.min(80, currentStreak * 20);
    const clueBonus = matchedCluesCount * 25;
    const ruleCitationBonus = matchedRuleCodes.length > 0 ? 35 : 0;
    const rawScore = basePoints + streakBonus + clueBonus + ruleCitationBonus;
    const scoreDelta = Math.round(rawScore * scoreMult);
    const reputationDelta = caseItem.expectedVerdict === 'alarm' ? 8 : 4;

    return {
      isCorrect: true,
      chosenVerdict,
      expectedVerdict: caseItem.expectedVerdict,
      scoreDelta,
      clueBonus,
      ruleCitationBonus,
      matchedCluesCount,
      matchedRuleCodes,
      reputationDelta,
      feedbackTitle: `Phán quyết chính xác · ${VERDICT_LABELS[chosenVerdict].stamp}`,
      feedbackDetail: caseItem.explanationVi,
    };
  }

  // Heavier reputation penalty if an ALARM threat slipped through!
  let basePenalty = -25;
  if (caseItem.expectedVerdict === 'alarm' && chosenVerdict === 'approve') {
    basePenalty = -45;
  } else if (caseItem.expectedVerdict === 'alarm' && chosenVerdict === 'reject') {
    basePenalty = -30;
  } else if (chosenVerdict === 'alarm' && caseItem.expectedVerdict === 'approve') {
    basePenalty = -30;
  }

  const reputationDelta = Math.round(basePenalty * penaltyMult);

  return {
    isCorrect: false,
    chosenVerdict,
    expectedVerdict: caseItem.expectedVerdict,
    scoreDelta: 0,
    clueBonus: 0,
    ruleCitationBonus: 0,
    matchedCluesCount,
    matchedRuleCodes: [],
    reputationDelta,
    feedbackTitle: `Sai quy tắc · Đáp án đúng: ${VERDICT_LABELS[caseItem.expectedVerdict].label}`,
    feedbackDetail: caseItem.explanationVi,
  };
}

export function evaluateTimeoutFailure(
  caseItem: InspectionCase,
  difficulty: AnomalyDifficultyId
): VerdictEvaluationResult {
  const diffCfg = ANOMALY_DIFFICULTIES[difficulty];
  const repLoss = Math.round(-20 * diffCfg.penaltyMultiplier);
  return {
    isCorrect: false,
    chosenVerdict: 'reject',
    expectedVerdict: caseItem.expectedVerdict,
    scoreDelta: 0,
    clueBonus: 0,
    ruleCitationBonus: 0,
    matchedCluesCount: 0,
    matchedRuleCodes: [],
    reputationDelta: repLoss,
    feedbackTitle: `Hết giờ kiểm duyệt! · Đáp án đúng: ${VERDICT_LABELS[caseItem.expectedVerdict].label}`,
    feedbackDetail: caseItem.explanationVi,
  };
}

// ============================================================================
// FORENSIC & DEDUCTION SYSTEM (CROSS-CHECK DIFF, UV SCAN, INTERROGATION)
// ============================================================================

export interface InterrogationTurn {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
  readonly suspicionCue: string;
  readonly exposesDeception: boolean;
}

export interface ForensicDossierIntel {
  readonly redactedDbKeys: string[];
  readonly biometricSummary: string;
  readonly inkAndSealAudit: string;
  readonly uvScanFinding: string;
  readonly interrogationTurns: readonly InterrogationTurn[];
}

export function buildForensicDossier(
  caseItem: InspectionCase,
  difficulty: AnomalyDifficultyId
): ForensicDossierIntel {
  const diffCfg = ANOMALY_DIFFICULTIES[difficulty];

  // In Nightmare mode, redact 1-2 DB fields (prioritizing suspect DB fields to force UV scan or interrogation!)
  const redactedDbKeys: string[] = [];
  if (diffCfg.redactNightmareFields && caseItem.databaseFields.length > 0) {
    const suspectDb = caseItem.databaseFields.find((f) => Boolean(f.suspectId));
    if (suspectDb) {
      redactedDbKeys.push(suspectDb.key);
    } else {
      redactedDbKeys.push(caseItem.databaseFields[0].key);
    }
  }

  const hasAlarm = caseItem.expectedVerdict === 'alarm';
  const hasReject = caseItem.expectedVerdict === 'reject';

  const suspectLabels = [...caseItem.documentFields, ...caseItem.databaseFields]
    .filter((f) => Boolean(f.suspectId && caseItem.validClueIds.includes(f.suspectId)))
    .map((f) => f.label);
  const uniqueSuspectLabels = Array.from(new Set(suspectLabels));

  const biometricSummary = hasAlarm
    ? 'Nhiễu sóng sinh học ở biên độ không ổn định · Cần đối chiếu chữ ký & dấu ấn thực tế.'
    : hasReject
      ? 'Chỉ số sinh trắc bình thường · Kiểm tra kỹ điều khoản hành chính & thời hạn.'
      : 'Chỉ số sinh trắc & phản xạ đồng tử khớp hồ sơ gốc.';

  const inkAndSealAudit =
    uniqueSuspectLabels.length > 0
      ? `Phổ mực mã ấn "${caseItem.sealNumber}" ghi nhận độ tán xạ nhẹ ở vùng: ${uniqueSuspectLabels.slice(0, 2).join(', ')}.`
      : `Mực con dấu "${caseItem.sealNumber}" đồng nhất trên toàn phôi giấy.`;

  // Non-spoiling UV scan: points to physical fields showing ink/watermark variance without revealing expected verdict
  const uvScanFinding =
    uniqueSuspectLabels.length > 0
      ? `Đèn UV làm sáng dấu mực chìm / tẩy xóa vi mô tại mục [${uniqueSuspectLabels.join(' · ')}]. Hãy tự đối chiếu với Sổ Quy Tắc để kết luận.`
      : 'Quét UV toàn trang: Không phát hiện mực tẩy xóa hay hình chìm sửa đổi trên các trường chính.';

  const firstDocField = caseItem.documentFields[0];
  const firstDbField = caseItem.databaseFields[0];
  const focusDocField =
    caseItem.documentFields.find((f) => Boolean(f.suspectId)) ?? firstDocField;
  const focusDbField =
    caseItem.databaseFields.find((f) => Boolean(f.suspectId)) ?? firstDbField;

  const interrogationTurns: InterrogationTurn[] = [
    {
      id: 'q-verify-record',
      question: `Đối chất mục [${focusDocField?.label ?? 'Thông tin'}]: Giá trị "${focusDocField?.value ?? ''}" so với dữ liệu gốc ra sao?`,
      answer: hasAlarm
        ? `"Mục ${focusDocField?.label ?? 'đó'} là do máy quét sai... đừng đối chiếu với [${focusDbField?.label ?? 'CSDL'}], tôi cần vào ngay!" (Nhịp thở gấp)`
        : hasReject
          ? `"Thành thật xin lỗi, mục [${focusDocField?.label ?? 'hồ sơ'}] ghi '${focusDocField?.value ?? ''}' vì chưa cập nhật lại theo mẫu mới..."`
          : `"Mục [${focusDocField?.label ?? 'hồ sơ'}] (${focusDocField?.value ?? ''}) hoàn toàn trùng khớp với CSDL (${focusDbField?.value ?? ''}), cán bộ cứ kiểm tra."`,
      suspicionCue:
        hasAlarm || hasReject
          ? `Ghi nhận phản ứng lúng túng quanh mục [${focusDocField?.label ?? 'khai báo'}]`
          : 'Phản hồi mạch lạc, khớp dữ liệu lưu trữ',
      exposesDeception: hasAlarm || hasReject,
    },
    {
      id: 'q-forensic-alibi',
      question: `Xác nhận mã ấn ${caseItem.sealNumber} và thời điểm trình diện (${caseItem.submittedAt})?`,
      answer: hasAlarm
        ? `"Mã ấn ${caseItem.sealNumber} được cấp lúc nửa đêm ở lối phụ... tôi không rõ tên người ký."`
        : hasReject
          ? `"Tôi mang đúng giấy tờ cũ mã ${caseItem.sealNumber} đến từ lúc ${caseItem.submittedAt}, mong được xem xét."`
          : `"Tôi xuất phát đúng tuyến lúc ${caseItem.submittedAt}, mang mã ấn ${caseItem.sealNumber} từ quầy chính."`,
      suspicionCue:
        uniqueSuspectLabels.length > 0
          ? 'Cần tự đối chiếu mức độ vi phạm theo từng điều trong Sổ Quy Tắc'
          : 'Lịch trình nhất quán với thời gian trình diện',
      exposesDeception: hasAlarm,
    },
  ];

  return {
    redactedDbKeys,
    biometricSummary,
    inkAndSealAudit,
    uvScanFinding,
    interrogationTurns,
  };
}

export interface CrossCheckResult {
  readonly hasMismatch: boolean;
  readonly title: string;
  readonly detail: string;
}

export function evaluateCrossCheckPair(
  caseItem: InspectionCase,
  docField: DossierField,
  dbField: DossierField
): CrossCheckResult {
  const docSuspect = Boolean(docField.suspectId && caseItem.validClueIds.includes(docField.suspectId));
  const dbSuspect = Boolean(dbField.suspectId && caseItem.validClueIds.includes(dbField.suspectId));
  const sameSuspectId =
    Boolean(docField.suspectId && dbField.suspectId && docField.suspectId === dbField.suspectId);
  const labelOverlap =
    docField.label.toLowerCase().split(/\s+/).some((w) => w.length >= 3 && dbField.label.toLowerCase().includes(w));

  // Only flag contradiction when BOTH fields are tied to the suspect clue, or share the same semantic field
  if (sameSuspectId || (docSuspect && dbSuspect) || (labelOverlap && (docSuspect || dbSuspect))) {
    return {
      hasMismatch: true,
      title: 'PHÁT HIỆN MÂU THUẪN LOGIC!',
      detail: `Cặp [${docField.label}: "${docField.value}"] ↔ [${dbField.label}: "${dbField.value}"] đối chiếu trực tiếp ra điểm bất thường — hãy đánh dấu NGHI VẤN và kiểm tra Sổ Quy Tắc.`,
    };
  }

  return {
    hasMismatch: false,
    title: 'Cặp dữ liệu bình thường / Không mâu thuẫn trực tiếp',
    detail: `[${docField.label}] và [${dbField.label}] hiện chưa lộ xung đột logic. Hãy thử ghép các cặp trường khác nếu vẫn nghi ngờ.`,
  };
}

export type PostVerdictTransition = 'next_case' | 'day_complete' | 'victory' | 'fired';

export function applyVerdictToProgress(
  prev: AnomalyProgressState,
  evaluation: VerdictEvaluationResult
): { nextProgress: AnomalyProgressState; transition: PostVerdictTransition } {
  const nextReputation = Math.max(
    0,
    Math.min(MAX_REPUTATION, prev.reputation + evaluation.reputationDelta)
  );
  const nextScore = Math.max(0, prev.score + evaluation.scoreDelta);
  const nextBestScore = Math.max(prev.bestScore, nextScore);
  const nextStreak = evaluation.isCorrect ? prev.streak + 1 : 0;
  const nextCorrectCount = prev.correctCount + (evaluation.isCorrect ? 1 : 0);
  const nextTotalProcessed = prev.totalProcessed + 1;

  const updatedBase: AnomalyProgressState = {
    ...prev,
    score: nextScore,
    bestScore: nextBestScore,
    reputation: nextReputation,
    streak: nextStreak,
    correctCount: nextCorrectCount,
    totalProcessed: nextTotalProcessed,
  };

  if (nextReputation <= 0) {
    return {
      nextProgress: updatedBase,
      transition: 'fired',
    };
  }

  const day = getActiveDay(prev);
  const hasMoreCasesInDay = prev.currentCaseIndex + 1 < day.cases.length;
  if (hasMoreCasesInDay) {
    return {
      nextProgress: updatedBase,
      transition: 'next_case',
    };
  }

  const isLastDay = prev.currentDayIndex + 1 >= ANOMALY_DAYS.length;
  if (isLastDay) {
    return {
      nextProgress: {
        ...updatedBase,
        highestUnlockedDay: ANOMALY_DAYS.length,
      },
      transition: 'victory',
    };
  }

  const nextUnlocked = Math.max(prev.highestUnlockedDay, prev.currentDayIndex + 2);
  return {
    nextProgress: {
      ...updatedBase,
      highestUnlockedDay: Math.min(ANOMALY_DAYS.length, nextUnlocked),
    },
    transition: 'day_complete',
  };
}

export function advanceAfterVerdict(prev: AnomalyProgressState): AnomalyProgressState {
  const day = getActiveDay(prev);
  if (prev.currentCaseIndex + 1 < day.cases.length) {
    return {
      ...prev,
      currentCaseIndex: prev.currentCaseIndex + 1,
    };
  }
  return prev;
}

export function advanceToNextDay(prev: AnomalyProgressState): AnomalyProgressState {
  const nextDayIdx = Math.min(ANOMALY_DAYS.length - 1, prev.currentDayIndex + 1);
  const diffCfg = ANOMALY_DIFFICULTIES[prev.difficulty] ?? ANOMALY_DIFFICULTIES.inspector;
  return {
    ...prev,
    currentDayIndex: nextDayIdx,
    currentCaseIndex: 0,
    investigationTokens: diffCfg.dailyInvestigationTokens,
  };
}
