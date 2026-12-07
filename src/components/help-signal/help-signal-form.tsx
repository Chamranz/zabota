"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { BrandIcon } from "@/components/brand/brand-image";
import { HELP_REASON_LABELS, HELP_SIGNAL_TEXTS } from "@/content/help-signal";
import {
  HELP_REASON_KEYS,
  type HelpReasonKey,
  type MyHelpSignalView,
} from "@/core/help-signal/types";
import { sendHelpSignalAction } from "@/server/help-signal/actions";

const primaryButtonStyles =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-brand-indigo px-5 py-3 text-base font-medium text-brand-surface disabled:opacity-60";
const secondaryButtonStyles =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo";

/**
 * Экран 5: выбор «под псевдонимом / с именем», короткий повод из списка,
 * отправка или отмена. Имя отправляется только при выборе «с именем».
 */
export function HelpSignalForm({ current }: { current: MyHelpSignalView }) {
  const [withName, setWithName] = useState(current.withName);
  const [name, setName] = useState(current.displayName ?? "");
  const [reason, setReason] = useState<HelpReasonKey | "">(current.reason ?? "");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();

  function submit() {
    if (pending) return;

    if (!reason) {
      setError(HELP_SIGNAL_TEXTS.formReasonRequired);
      return;
    }

    if (withName && !name.trim()) {
      setError(HELP_SIGNAL_TEXTS.formNameRequired);
      return;
    }

    setError(null);
    setSuccess(false);

    startTransition(async () => {
      const result = await sendHelpSignalAction({
        withName,
        reason,
        displayName: withName ? name : null,
      });

      if (result.ok) {
        setSuccess(true);
      } else {
        setError(result.error ?? HELP_SIGNAL_TEXTS.formError);
      }
    });
  }

  return (
    <section
      aria-labelledby="help-signal-form"
      className="flex flex-col gap-4 rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]"
    >
      <h2 id="help-signal-form" className="text-xl">
        {HELP_SIGNAL_TEXTS.title}
      </h2>

      {error ? (
        <p role="alert" className="rounded-md bg-status-red/10 px-3 py-2 text-sm text-status-red">
          {error}
        </p>
      ) : null}

      {success ? (
        <p role="status" className="rounded-md bg-status-green/10 px-3 py-2 text-sm text-status-green">
          {HELP_SIGNAL_TEXTS.currentStatusNew}
        </p>
      ) : null}

      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm text-brand-indigo/70">
          {HELP_SIGNAL_TEXTS.formIdentityLegend}
        </legend>

        <label className="flex cursor-pointer items-start gap-3 rounded-md border border-brand-indigo/20 p-3">
          <input
            type="radio"
            name="help-identity"
            className="mt-1"
            checked={!withName}
            onChange={() => setWithName(false)}
          />
          <span>
            <span className="block text-base font-medium">
              {HELP_SIGNAL_TEXTS.formIdentityAlias}
            </span>
            <span className="block text-sm text-brand-indigo/70">
              {HELP_SIGNAL_TEXTS.formIdentityAliasHint}
            </span>
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-3 rounded-md border border-brand-indigo/20 p-3">
          <input
            type="radio"
            name="help-identity"
            className="mt-1"
            checked={withName}
            onChange={() => setWithName(true)}
          />
          <span>
            <span className="block text-base font-medium">
              {HELP_SIGNAL_TEXTS.formIdentityName}
            </span>
            <span className="block text-sm text-brand-indigo/70">
              {HELP_SIGNAL_TEXTS.formIdentityNameHint}
            </span>
          </span>
        </label>
      </fieldset>

      {withName ? (
        <label className="flex flex-col gap-2">
          <span className="text-sm text-brand-indigo/70">{HELP_SIGNAL_TEXTS.formNameLabel}</span>
          <input
            type="text"
            value={name}
            maxLength={80}
            onChange={(event) => setName(event.target.value)}
            placeholder={HELP_SIGNAL_TEXTS.formNamePlaceholder}
            className="min-h-11 rounded-md border border-brand-indigo/20 bg-brand-surface px-3 py-2 text-base"
          />
        </label>
      ) : null}

      <label className="flex flex-col gap-2">
        <span className="text-sm text-brand-indigo/70">{HELP_SIGNAL_TEXTS.formReasonLabel}</span>
        <select
          value={reason}
          onChange={(event) => setReason(event.target.value as HelpReasonKey | "")}
          className="min-h-11 rounded-md border border-brand-indigo/20 bg-brand-surface px-3 py-2 text-base"
        >
          <option value="">{HELP_SIGNAL_TEXTS.formReasonPlaceholder}</option>
          {HELP_REASON_KEYS.map((key) => (
            <option key={key} value={key}>
              {HELP_REASON_LABELS[key]}
            </option>
          ))}
        </select>
      </label>

      <p className="text-sm text-brand-indigo/60">{HELP_SIGNAL_TEXTS.formPrivacy}</p>

      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={submit}
          disabled={pending}
          className={primaryButtonStyles}
        >
          <BrandIcon name="hand-heart" size={24} />
          {HELP_SIGNAL_TEXTS.formSubmit}
        </button>
        <Link href="/result" className={secondaryButtonStyles}>
          {HELP_SIGNAL_TEXTS.formCancel}
        </Link>
      </div>
    </section>
  );
}
