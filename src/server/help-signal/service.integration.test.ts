import { describe, expect, it } from "vitest";
import { HELP_REASON_LABELS } from "@/content/help-signal";
import { prisma } from "@/db/prisma";
import { grantConsent, revokeConsent } from "../consent/service";
import { acceptInvite, createTeam, issueInvite } from "../team/service";
import { acknowledgeHelpSignal, getLeaderHelpSignals, sendHelpSignal } from "./service";

process.env.SESSION_SECRET = "test-session-secret-32-bytes-minimum-value";
process.env.IDENTITY_ENCRYPTION_KEY = Buffer.alloc(32, 9).toString("base64");
process.env.IDENTITY_KEY_VERSION = "v1-test";
process.env.APP_URL = "http://localhost:3000";

const describeDb = process.env.RUN_DB_TESTS === "1" ? describe : describe.skip;

function suffix(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function createUser(label: string, role: string) {
  return prisma.user.create({ data: { email: `${role}-${label}@example.ru` } });
}

interface HelpFixture {
  themeId: string;
  teamId: string;
  leaderId: string;
  memberIds: string[];
}

async function setupTeam(memberCount: number): Promise<HelpFixture> {
  const label = suffix();
  const theme = await prisma.aliasTheme.create({
    data: {
      key: `it-help-theme-${label}`,
      title: `Набор ${label}`,
      labels: Array.from({ length: 10 }, (_, index) => `Псевдоним-${label}-${index}`),
    },
  });

  const leader = await createUser(label, "leader");
  const members = await Promise.all(
    Array.from({ length: memberCount }, (_, index) => createUser(label, `member-${index}`)),
  );

  const created = await createTeam({
    userId: leader.id,
    name: `Команда помощи ${label}`,
    aliasThemeId: theme.id,
    frequency: "WEEK",
  });

  if (!created.ok) throw new Error(created.message);

  const issued = await issueInvite(leader.id);

  if (!issued.ok) throw new Error(issued.message);

  for (const member of members) {
    const accepted = await acceptInvite({ userId: member.id, token: issued.data.token });
    expect(accepted.ok).toBe(true);
    await grantConsent(member.id);
  }

  return {
    themeId: theme.id,
    teamId: created.data.teamId,
    leaderId: leader.id,
    memberIds: members.map((member) => member.id),
  };
}

async function cleanup(fixture: HelpFixture): Promise<void> {
  const userIds = [fixture.leaderId, ...fixture.memberIds];

  await prisma.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
  await prisma.team.deleteMany({ where: { id: fixture.teamId } });
  await prisma.aliasTheme.deleteMany({ where: { id: fixture.themeId } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}

describeDb("сигнал «нужна помощь» на реальной БД", () => {
  it("создаёт сигнал: руководитель видит псевдоним, повод и время", async () => {
    const fixture = await setupTeam(1);

    try {
      const sent = await sendHelpSignal(fixture.memberIds[0] ?? "", {
        withName: false,
        reason: "workload",
        displayName: "Секрет",
      });

      expect(sent.ok).toBe(true);
      if (!sent.ok) throw new Error(sent.message);

      expect(sent.data.status).toBe("NEW");
      expect(sent.data.withName).toBe(false);
      expect(sent.data.displayName).toBeNull();

      const view = await getLeaderHelpSignals(fixture.leaderId);

      expect(view).toHaveLength(1);
      expect(view[0]?.aliasLabel.length ?? 0).toBeGreaterThan(0);
      expect(view[0]?.displayName).toBeNull();
      expect(view[0]?.reasonLabel).toBe(HELP_REASON_LABELS.workload);
      expect(view[0]?.status).toBe("NEW");
      expect(view[0]?.createdAt).toBeInstanceOf(Date);
    } finally {
      await cleanup(fixture);
    }
  });

  it("показывает имя только при withName", async () => {
    const fixture = await setupTeam(2);

    try {
      await sendHelpSignal(fixture.memberIds[0] ?? "", {
        withName: true,
        reason: "team",
        displayName: "Аня",
      });
      await sendHelpSignal(fixture.memberIds[1] ?? "", {
        withName: false,
        reason: "feedback",
        displayName: "Борис",
      });

      const view = await getLeaderHelpSignals(fixture.leaderId);
      const byReason = new Map(view.map((item) => [item.reasonLabel, item]));

      expect(byReason.get(HELP_REASON_LABELS.team)?.displayName).toBe("Аня");
      expect(byReason.get(HELP_REASON_LABELS.feedback)?.displayName).toBeNull();
    } finally {
      await cleanup(fixture);
    }
  });

  it("повторная отправка обновляет сигнал и не создаёт дубль", async () => {
    const fixture = await setupTeam(1);

    try {
      const first = await sendHelpSignal(fixture.memberIds[0] ?? "", {
        withName: false,
        reason: "workload",
      });
      expect(first.ok).toBe(true);

      const second = await sendHelpSignal(fixture.memberIds[0] ?? "", {
        withName: true,
        reason: "personal",
        displayName: "Аня",
      });

      expect(second.ok).toBe(true);
      if (!second.ok) throw new Error(second.message);

      expect(second.data.reason).toBe("personal");
      expect(second.data.displayName).toBe("Аня");

      const active = await prisma.helpSignal.count({
        where: { teamId: fixture.teamId, status: "NEW" },
      });
      expect(active).toBe(1);

      const view = await getLeaderHelpSignals(fixture.leaderId);
      expect(view).toHaveLength(1);
      expect(view[0]?.displayName).toBe("Аня");
    } finally {
      await cleanup(fixture);
    }
  });

  it("acknowledge доступен только своей команде", async () => {
    const fixture = await setupTeam(1);
    const foreign = await setupTeam(1);

    try {
      const sent = await sendHelpSignal(fixture.memberIds[0] ?? "", {
        withName: false,
        reason: "workload",
      });

      if (!sent.ok) throw new Error(sent.message);

      const view = await getLeaderHelpSignals(fixture.leaderId);
      const signalId = view[0]?.id ?? "";
      expect(signalId).not.toBe("");

      const acknowledged = await acknowledgeHelpSignal(fixture.leaderId, signalId);
      expect(acknowledged).toEqual({ ok: true, data: { status: "ACKNOWLEDGED" } });

      // Повторное подтверждение идемпотентно.
      const again = await acknowledgeHelpSignal(fixture.leaderId, signalId);
      expect(again.ok).toBe(true);

      // После подтверждения активных сигналов нет.
      expect(await getLeaderHelpSignals(fixture.leaderId)).toHaveLength(0);

      // Чужой руководитель сигнал не видит и подтвердить не может.
      const foreignAck = await acknowledgeHelpSignal(foreign.leaderId, signalId);
      expect(foreignAck.ok).toBe(false);

      if (foreignAck.ok) throw new Error("чужой сигнал не должен быть доступен");

      expect(foreignAck.code).toBe("SIGNAL_NOT_FOUND");
    } finally {
      await cleanup(foreign);
      await cleanup(fixture);
    }
  });

  it("не отдаёт персональные данные в leader-DTO", async () => {
    const fixture = await setupTeam(1);

    try {
      await sendHelpSignal(fixture.memberIds[0] ?? "", {
        withName: true,
        reason: "workload",
        displayName: "Аня",
      });

      const view = await getLeaderHelpSignals(fixture.leaderId);
      const serialized = JSON.stringify(view);

      expect(serialized).not.toContain("@example.ru");
      expect(serialized).not.toContain("membershipId");
      expect(serialized).not.toContain("userId");
      expect(serialized).not.toContain("email");
      expect(serialized).not.toContain(fixture.memberIds[0] ?? "нет-такого-ида");
    } finally {
      await cleanup(fixture);
    }
  });

  it("отзыв согласия удаляет сигнал, а отправка без согласия запрещена", async () => {
    const fixture = await setupTeam(1);

    try {
      await sendHelpSignal(fixture.memberIds[0] ?? "", {
        withName: false,
        reason: "workload",
      });

      expect(await prisma.helpSignal.count({ where: { teamId: fixture.teamId } })).toBe(1);

      await revokeConsent(fixture.memberIds[0] ?? "");

      // Каскад: сигнал удалён вместе с согласием.
      expect(await prisma.helpSignal.count({ where: { teamId: fixture.teamId } })).toBe(0);

      const blocked = await sendHelpSignal(fixture.memberIds[0] ?? "", {
        withName: false,
        reason: "workload",
      });

      expect(blocked.ok).toBe(false);

      if (blocked.ok) throw new Error("без согласия сигнал отправлять нельзя");

      expect(blocked.code).toBe("NO_CONSENT");
    } finally {
      await cleanup(fixture);
    }
  });

  it("руководитель не отправляет сигнал за сотрудника", async () => {
    const fixture = await setupTeam(1);

    try {
      const result = await sendHelpSignal(fixture.leaderId, {
        withName: false,
        reason: "workload",
      });

      expect(result.ok).toBe(false);

      if (result.ok) throw new Error("руководитель не отправляет сигнал");

      expect(result.code).toBe("NOT_MEMBER");
    } finally {
      await cleanup(fixture);
    }
  });
});
