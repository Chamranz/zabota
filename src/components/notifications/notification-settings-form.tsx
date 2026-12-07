"use client";

import { useActionState } from "react";
import { initialNotificationSettingsActionState } from "@/server/notifications/action-state";
import { saveNotificationSettingsAction } from "@/server/notifications/actions";

interface NotificationSettingsFormProps {
  emailEnabled: boolean;
  telegramEnabled: boolean;
  telegramLinked: boolean;
}

/** Настройки каналов: почта и Telegram. Telegram доступен только после привязки. */
export function NotificationSettingsForm({
  emailEnabled,
  telegramEnabled,
  telegramLinked,
}: NotificationSettingsFormProps) {
  const [state, formAction, isPending] = useActionState(
    saveNotificationSettingsAction,
    initialNotificationSettingsActionState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label className="flex min-h-11 items-center gap-3 text-base">
        <input
          type="checkbox"
          name="emailEnabled"
          defaultChecked={emailEnabled}
          className="size-5 accent-brand-indigo"
        />
        <span>Уведомления на почту</span>
      </label>

      <label className="flex min-h-11 items-center gap-3 text-base">
        <input
          type="checkbox"
          name="telegramEnabled"
          defaultChecked={telegramEnabled}
          disabled={!telegramLinked}
          className="size-5 accent-brand-indigo disabled:opacity-50"
        />
        <span>
          Уведомления в Telegram
          {telegramLinked ? "" : " (сначала привяжи)"}
        </span>
      </label>

      {state.error ? (
        <p role="alert" className="rounded-md bg-status-red/10 px-3 py-2 text-sm text-status-red">
          {state.error}
        </p>
      ) : null}

      {state.success ? (
        <p className="rounded-md bg-status-green/10 px-3 py-2 text-sm text-status-green">
          {state.success}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isPending}
        className="min-h-11 rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo disabled:opacity-60"
      >
        {isPending ? "Сохраняем…" : "Сохранить настройки"}
      </button>
    </form>
  );
}
