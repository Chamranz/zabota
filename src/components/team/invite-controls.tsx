"use client";

import { useActionState, useState } from "react";
import { initialTeamActionState } from "@/server/team/action-state";
import { issueInviteAction, revokeInviteAction } from "@/server/team/actions";

export function InviteControls({ activeInviteId }: { activeInviteId: string | null }) {
  const [issueState, issueAction, isIssuing] = useActionState(
    issueInviteAction,
    initialTeamActionState,
  );
  const [revokeState, revokeAction, isRevoking] = useActionState(
    revokeInviteAction,
    initialTeamActionState,
  );
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    if (!issueState.inviteUrl) return;

    try {
      await navigator.clipboard.writeText(issueState.inviteUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <form action={issueAction}>
        <button
          type="submit"
          disabled={isIssuing}
          className="min-h-11 w-full rounded-md bg-brand-indigo px-5 py-3 text-base font-medium text-brand-surface disabled:opacity-60"
        >
          {isIssuing
            ? "Выпускаем ссылку…"
            : activeInviteId
              ? "Выпустить новую ссылку"
              : "Выпустить ссылку-приглашение"}
        </button>
      </form>

      {activeInviteId ? (
        <form action={revokeAction}>
          <input type="hidden" name="inviteId" value={activeInviteId} />
          <button
            type="submit"
            disabled={isRevoking}
            className="min-h-11 w-full rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo disabled:opacity-60"
          >
            {isRevoking ? "Отзываем…" : "Отозвать активную ссылку"}
          </button>
        </form>
      ) : null}

      {issueState.inviteUrl ? (
        <div className="flex flex-col gap-2 rounded-md bg-brand-blue/10 p-4">
          <label className="text-sm font-medium" htmlFor="invite-url">
            Ссылка-приглашение
          </label>
          <input
            id="invite-url"
            readOnly
            value={issueState.inviteUrl}
            className="min-h-11 w-full rounded-md border border-brand-indigo/20 bg-brand-surface px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={copyLink}
            className="min-h-11 rounded-md border border-brand-indigo/20 bg-brand-surface px-4 py-2 text-sm font-medium text-brand-indigo"
          >
            {copied ? "Скопировано" : "Скопировать ссылку"}
          </button>
        </div>
      ) : null}

      {issueState.success ? (
        <p className="text-sm text-brand-indigo/70">{issueState.success}</p>
      ) : null}

      {issueState.error ? (
        <p role="alert" className="rounded-md bg-status-red/10 px-3 py-2 text-sm text-status-red">
          {issueState.error}
        </p>
      ) : null}

      {revokeState.success ? (
        <p className="rounded-md bg-status-green/10 px-3 py-2 text-sm text-status-green">
          {revokeState.success}
        </p>
      ) : null}

      {revokeState.error ? (
        <p role="alert" className="rounded-md bg-status-red/10 px-3 py-2 text-sm text-status-red">
          {revokeState.error}
        </p>
      ) : null}
    </div>
  );
}
