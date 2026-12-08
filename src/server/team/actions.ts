"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { can } from "@/core/access/policy";
import { getActorContext } from "../auth/actor";
import { getCurrentUser } from "../auth/current-user";
import type { TeamActionState } from "./action-state";
import {
  acceptInvite,
  createTeam,
  issueInvite,
  leaveTeam,
  revokeInvite,
  updateTeamSettings,
} from "./service";

const teamNameSchema = z
  .string()
  .trim()
  .min(2, "Название команды должно быть от 2 до 60 символов")
  .max(60, "Название команды должно быть от 2 до 60 символов");

const frequencySchema = z.enum(["WEEK", "BIWEEK", "MONTH"]);

const createTeamSchema = z.object({
  name: teamNameSchema,
  aliasThemeId: z.string().min(1, "Выбери набор псевдонимов"),
  frequency: frequencySchema,
});

const settingsSchema = z.object({
  name: teamNameSchema,
  frequency: frequencySchema,
});

const inviteIdSchema = z.object({
  inviteId: z.string().min(1),
});

const acceptInviteSchema = z.object({
  token: z.string().trim().min(16, "Ссылка выглядит неполной").max(256),
});

function errorState(message: string): TeamActionState {
  return { error: message, success: null, inviteUrl: null };
}

function successState(message: string, inviteUrl: string | null = null): TeamActionState {
  return { error: null, success: message, inviteUrl };
}

async function requireLeader(userId: string): Promise<boolean> {
  const actor = await getActorContext(userId);

  if (!actor) return false;

  return can(actor, "manage:team", { teamId: actor.teamId ?? undefined });
}

export async function createTeamAction(
  _prevState: TeamActionState,
  formData: FormData,
): Promise<TeamActionState> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=%2Fteam%2Fnew");
  }

  const parsed = createTeamSchema.safeParse({
    name: formData.get("name"),
    aliasThemeId: formData.get("aliasThemeId"),
    frequency: formData.get("frequency"),
  });

  if (!parsed.success) {
    return errorState(parsed.error.issues[0]?.message ?? "Проверь поля формы");
  }

  const result = await createTeam({
    userId: user.id,
    name: parsed.data.name,
    aliasThemeId: parsed.data.aliasThemeId,
    frequency: parsed.data.frequency,
  });

  if (!result.ok) {
    return errorState(result.message);
  }

  revalidatePath("/team");
  revalidatePath("/profile");
  redirect("/team?created=1");
}

export async function updateTeamSettingsAction(
  _prevState: TeamActionState,
  formData: FormData,
): Promise<TeamActionState> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=%2Fteam");
  }

  if (!(await requireLeader(user.id))) {
    return errorState("Настройки команды доступны только руководителю");
  }

  const parsed = settingsSchema.safeParse({
    name: formData.get("name"),
    frequency: formData.get("frequency"),
  });

  if (!parsed.success) {
    return errorState(parsed.error.issues[0]?.message ?? "Проверь поля формы");
  }

  const result = await updateTeamSettings({
    userId: user.id,
    name: parsed.data.name,
    frequency: parsed.data.frequency,
  });

  if (!result.ok) {
    return errorState(result.message);
  }

  revalidatePath("/team");
  return successState("Настройки сохранены");
}

export async function issueInviteAction(
  prevState: TeamActionState,
  formData: FormData,
): Promise<TeamActionState> {
  void prevState;
  void formData;

  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=%2Fteam");
  }

  if (!(await requireLeader(user.id))) {
    return errorState("Ссылку может выпустить только руководитель");
  }

  const result = await issueInvite(user.id);

  if (!result.ok) {
    return errorState(result.message);
  }

  revalidatePath("/team");

  return successState(
    "Ссылка выпущена. Скопируй её сейчас: после обновления страницы она больше не покажется.",
    result.data.url,
  );
}

export async function revokeInviteAction(
  _prevState: TeamActionState,
  formData: FormData,
): Promise<TeamActionState> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=%2Fteam");
  }

  if (!(await requireLeader(user.id))) {
    return errorState("Отозвать ссылку может только руководитель");
  }

  const parsed = inviteIdSchema.safeParse({ inviteId: formData.get("inviteId") });

  if (!parsed.success) {
    return errorState("Не удалось определить ссылку");
  }

  const result = await revokeInvite(user.id, parsed.data.inviteId);

  if (!result.ok) {
    return errorState(result.message);
  }

  revalidatePath("/team");
  return successState("Ссылка отозвана");
}

export async function acceptInviteAction(
  _prevState: TeamActionState,
  formData: FormData,
): Promise<TeamActionState> {
  const parsed = acceptInviteSchema.safeParse({ token: formData.get("token") });

  if (!parsed.success) {
    return errorState(parsed.error.issues[0]?.message ?? "Ссылка выглядит неполной");
  }

  const user = await getCurrentUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/invite/${parsed.data.token}`)}`);
  }

  const result = await acceptInvite({ userId: user.id, token: parsed.data.token });

  if (!result.ok) {
    return errorState(result.message);
  }

  revalidatePath("/profile");
  revalidatePath("/team");
  revalidatePath("/consent");

  if (result.data.alreadyMember) {
    redirect("/profile?team=already");
  }

  redirect("/consent?team=joined");
}

/**
 * Выход сотрудника из команды. Доступно только сотруднику (не руководителю);
 * после выхода можно принять новое приглашение.
 */
export async function leaveTeamAction(
  _prevState: TeamActionState,
  _formData: FormData,
): Promise<TeamActionState> {
  void _prevState;
  void _formData;

  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=%2Fteam");
  }

  const result = await leaveTeam(user.id);

  if (!result.ok) {
    return errorState(result.message);
  }

  revalidatePath("/team");
  revalidatePath("/profile");
  revalidatePath("/leader");

  redirect("/profile?team=left");
}
