import { buildHelpSignalView } from "@/core/access/leader-view";
import { HELP_REASON_LABELS } from "@/content/help-signal";
import {
  isHelpReasonKey,
  type HelpSignalStatusValue,
  type LeaderHelpSignalView,
  type MyHelpSignalView,
} from "./types";

export interface MyHelpSignalInput {
  status: HelpSignalStatusValue;
  withName: boolean;
  displayName: string | null;
  reason: string | null;
  createdAt: Date;
  acknowledgedAt: Date | null;
}

function reasonLabelFor(reason: string | null): string | null {
  return isHelpReasonKey(reason) ? HELP_REASON_LABELS[reason] : null;
}

/** Состояние своего сигнала; null — сигнала нет. */
export function buildMyHelpSignalView(signal: MyHelpSignalInput | null): MyHelpSignalView {
  if (!signal) {
    return {
      status: "NONE",
      withName: false,
      displayName: null,
      reason: null,
      reasonLabel: null,
      createdAt: null,
      acknowledgedAt: null,
    };
  }

  const reason = isHelpReasonKey(signal.reason) ? signal.reason : null;

  return {
    status: signal.status,
    withName: signal.withName,
    displayName: signal.displayName,
    reason,
    reasonLabel: reasonLabelFor(signal.reason),
    createdAt: signal.createdAt,
    acknowledgedAt: signal.acknowledgedAt,
  };
}

export interface LeaderHelpSignalInput {
  id: string;
  aliasLabel: string;
  withName: boolean;
  displayName: string | null;
  reason: string | null;
  status: HelpSignalStatusValue;
  createdAt: Date;
  acknowledgedAt: Date | null;
}

/**
 * Проекция сигналов для руководителя.
 * Имя проходит через `buildHelpSignalView`: оно отдаётся только при `withName`.
 */
export function buildLeaderHelpSignalsView(
  signals: readonly LeaderHelpSignalInput[],
): LeaderHelpSignalView[] {
  return signals.map((signal) => {
    const projected = buildHelpSignalView({
      aliasLabel: signal.aliasLabel,
      withName: signal.withName,
      name: signal.displayName,
    });

    return {
      id: signal.id,
      aliasLabel: projected.aliasLabel,
      displayName: projected.displayName,
      reasonLabel: reasonLabelFor(signal.reason),
      status: signal.status,
      createdAt: signal.createdAt,
      acknowledgedAt: signal.acknowledgedAt,
    };
  });
}
