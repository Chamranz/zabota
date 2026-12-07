"use client";

import { useActionState } from "react";
import { initialTelegramLinkActionState } from "@/server/notifications/action-state";
import { requestTelegramLinkAction, unlinkTelegramAction } from "@/server/notifications/actions";

/** Привязка и отвязка Telegram через одноразовую deep-link. */
export function TelegramLink({ linked }: { linked: boolean }) {
  const [linkState, linkAction, linkPending] = useActionState(
    requestTelegramLinkAction,
    initialTelegramLinkActionState,
  );
  const [unlinkState, unlinkAction, unlinkPending] = useActionState(
    unlinkTelegramAction,
    initialTelegramLinkActionState,
  );

  if (linked) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-brand-indigo/70">
          Telegram привязан. Уведомления приходят в бота.
        </p>

        <form action={unlinkAction}>
          <button
            type="submit"
            disabled={unlinkPending}
            className="min-h-11 rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo disabled:opacity-60"
          >
            {unlinkPending ? "Отвязываем…" : "Отвязать Telegram"}
          </button>
        </form>

        {unlinkState.error ? (
          <p role="alert" className="text-sm text-status-red">
            {unlinkState.error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-brand-indigo/70">
        Привяжи Telegram, чтобы получать уведомления в мессенджере.
      </p>

      <form action={linkAction}>
        <button
          type="submit"
          disabled={linkPending}
          className="min-h-11 rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo disabled:opacity-60"
        >
          {linkPending ? "Готовим ссылку…" : "Привязать Telegram"}
        </button>
      </form>

      {linkState.error ? (
        <p role="alert" className="text-sm text-status-red">
          {linkState.error}
        </p>
      ) : null}

      {linkState.deepLink ? (
        <a
          href={linkState.deepLink}
          target="_blank"
          rel="noreferrer"
          className="text-base underline"
        >
          Открыть бота и нажать «Start»
        </a>
      ) : null}
    </div>
  );
}
