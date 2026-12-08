import { describe, expect, it } from "vitest";
import { decryptIdentity } from "@/core/privacy/identity-crypto";
import { prisma } from "@/db/prisma";
import { getActorContext } from "../auth/actor";
import {
  acceptInvite,
  createTeam,
  getMemberTeamRoster,
  getTeamOverview,
  issueInvite,
  leaveTeam,
  revokeInvite,
} from "./service";

process.env.SESSION_SECRET = "test-session-secret-32-bytes-minimum-value";
process.env.IDENTITY_ENCRYPTION_KEY = Buffer.alloc(32, 5).toString("base64");
process.env.IDENTITY_KEY_VERSION = "v1-test";
process.env.APP_URL = "http://localhost:3000";

const describeDb = process.env.RUN_DB_TESTS === "1" ? describe : describe.skip;
const identityKey = Buffer.alloc(32, 5);

async function createUser(label: string, suffix: string) {
  return prisma.user.create({
    data: { email: `${label}-${suffix}@example.ru` },
  });
}

async function createTheme(suffix: string, labels: string[]) {
  return prisma.aliasTheme.create({
    data: {
      key: `it-theme-${suffix}`,
      title: `Набор ${suffix}`,
      labels,
    },
  });
}

describeDb("команда и приглашения на реальной БД", () => {
  it("создаёт команду, принимает четырёх, шифрует связку и перевыпускает ссылку", async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const theme = await createTheme(suffix, [
      "Выдра",
      "Тигр",
      "Сова",
      "Лиса",
      "Кит",
      "Ёж",
    ]);
    const leader = await createUser("leader", suffix);
    const members = await Promise.all(
      Array.from({ length: 4 }, (_, index) => createUser(`member-${index}`, suffix)),
    );
    const extra = await createUser("extra", suffix);

    try {
      const created = await createTeam({
        userId: leader.id,
        name: "Интеграционная команда",
        aliasThemeId: theme.id,
        frequency: "MONTH",
      });

      expect(created.ok).toBe(true);
      if (!created.ok) throw new Error(created.message);

      const issued = await issueInvite(leader.id);
      expect(issued.ok).toBe(true);
      if (!issued.ok) throw new Error(issued.message);

      for (const member of members) {
        const accepted = await acceptInvite({ userId: member.id, token: issued.data.token });
        expect(accepted.ok).toBe(true);
      }

      const overview = await getTeamOverview(leader.id);
      expect(overview?.readiness.ready).toBe(true);
      // Готовность считает только сотрудников: руководитель не закрывает порог.
      expect(overview?.acceptedMembers).toBe(4);
      // Список участников включает руководителя: 4 сотрудника + руководитель.
      expect(overview?.members).toHaveLength(5);
      expect(overview?.activeMembers).toBe(5);
      expect(
        overview?.members.filter((member) => member.role === "LEADER"),
      ).toHaveLength(1);

      const labels = overview?.members.map((member) => member.aliasLabel) ?? [];
      expect(new Set(labels).size).toBe(labels.length);

      const serialized = JSON.stringify(overview);
      for (const member of [...members, leader]) {
        expect(serialized).not.toContain(member.email);
      }
      expect(serialized).not.toContain("userId");

      const assignments = await prisma.aliasAssignment.findMany({
        where: { membership: { teamId: overview?.teamId } },
      });
      expect(assignments).toHaveLength(5);

      for (const assignment of assignments) {
        expect(assignment.encryptedUserId).toMatch(/^v1\./);
        expect(assignment.encryptedUserId).not.toContain("user");
        expect(assignment.keyVersion).toBe("v1-test");
      }

      const memberMembership = await prisma.membership.findUnique({
        where: {
          teamId_userId: { teamId: overview?.teamId ?? "", userId: members[0]?.id ?? "" },
        },
      });
      const memberAssignment = await prisma.aliasAssignment.findUnique({
        where: { membershipId: memberMembership?.id ?? "" },
      });

      expect(memberAssignment).not.toBeNull();
      expect(
        decryptIdentity(memberAssignment?.encryptedUserId ?? "", identityKey, {
          teamId: overview?.teamId ?? "",
          membershipId: memberMembership?.id ?? "",
        }),
      ).toBe(members[0]?.id);

      const again = await acceptInvite({ userId: members[0]?.id ?? "", token: issued.data.token });
      expect(again.ok && again.data.alreadyMember).toBe(true);

      const reissued = await issueInvite(leader.id);
      expect(reissued.ok).toBe(true);
      if (!reissued.ok) throw new Error(reissued.message);

      const oldLink = await acceptInvite({ userId: extra.id, token: issued.data.token });
      expect(oldLink.ok).toBe(false);
      if (!oldLink.ok) expect(oldLink.code).toBe("INVITE_REVOKED");

      const newLink = await acceptInvite({ userId: extra.id, token: reissued.data.token });
      expect(newLink.ok).toBe(true);

      const beforeRevoke = await getTeamOverview(leader.id);
      const activeInvite = beforeRevoke?.invites.find((invite) => invite.status === "ACTIVE");
      expect(activeInvite).toBeDefined();

      const revoked = await revokeInvite(leader.id, activeInvite?.id ?? "");
      expect(revoked.ok).toBe(true);

      const afterRevoke = await acceptInvite({
        userId: extra.id,
        token: reissued.data.token,
      });
      expect(afterRevoke.ok).toBe(false);
      if (!afterRevoke.ok) expect(afterRevoke.code).toBe("INVITE_REVOKED");
    } finally {
      await prisma.team.deleteMany({ where: { ownerUserId: leader.id } });
      await prisma.aliasTheme.deleteMany({ where: { id: theme.id } });
      await prisma.user.deleteMany({
        where: { id: { in: [leader.id, extra.id, ...members.map((member) => member.id)] } },
      });
    }
  });

  it("не принимает шестнадцатого участника", async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const theme = await createTheme(
      suffix,
      Array.from({ length: 15 }, (_, index) => `Псевдоним-${suffix}-${index}`),
    );
    const leader = await createUser("limit-leader", suffix);
    const extraMembers = await Promise.all(
      Array.from({ length: 14 }, (_, index) => createUser(`limit-member-${index}`, suffix)),
    );
    const sixteenth = await createUser("limit-sixteenth", suffix);

    try {
      const created = await createTeam({
        userId: leader.id,
        name: "Команда на пределе",
        aliasThemeId: theme.id,
        frequency: "WEEK",
      });
      expect(created.ok).toBe(true);
      if (!created.ok) throw new Error(created.message);

      await prisma.membership.createMany({
        data: extraMembers.map((member) => ({
          teamId: created.data.teamId,
          userId: member.id,
          role: "MEMBER" as const,
          status: "ACTIVE" as const,
          joinedAt: new Date(),
        })),
      });

      const issued = await issueInvite(leader.id);
      expect(issued.ok).toBe(true);
      if (!issued.ok) throw new Error(issued.message);

      const rejected = await acceptInvite({
        userId: sixteenth.id,
        token: issued.data.token,
      });

      expect(rejected.ok).toBe(false);
      if (!rejected.ok) expect(rejected.code).toBe("TEAM_FULL");
    } finally {
      await prisma.team.deleteMany({ where: { ownerUserId: leader.id } });
      await prisma.aliasTheme.deleteMany({ where: { id: theme.id } });
      await prisma.user.deleteMany({
        where: {
          id: {
            in: [
              leader.id,
              sixteenth.id,
              ...extraMembers.map((member) => member.id),
            ],
          },
        },
      });
    }
  });

  it("сотрудник видит состав под псевдонимами без диагностики; чужая команда недоступна", async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const theme = await createTheme(suffix, ["Выдра", "Тигр", "Сова", "Лиса", "Кит", "Ёж"]);
    const leader = await createUser("roster-leader", suffix);
    const members = await Promise.all([
      createUser("roster-member-0", suffix),
      createUser("roster-member-1", suffix),
    ]);
    const stranger = await createUser("roster-stranger", suffix);

    try {
      const created = await createTeam({
        userId: leader.id,
        name: "Команда состава",
        aliasThemeId: theme.id,
        frequency: "MONTH",
      });
      expect(created.ok).toBe(true);
      if (!created.ok) throw new Error(created.message);

      const issued = await issueInvite(leader.id);
      if (!issued.ok) throw new Error(issued.message);

      for (const member of members) {
        const accepted = await acceptInvite({ userId: member.id, token: issued.data.token });
        expect(accepted.ok).toBe(true);
      }

      const roster = await getMemberTeamRoster(members[0]?.id ?? "");
      expect(roster).not.toBeNull();
      // Размер и состав с руководителем: 2 сотрудника + руководитель.
      expect(roster?.size).toBe(3);
      expect(roster?.members).toHaveLength(3);
      expect(roster?.members.filter((entry) => entry.role === "LEADER")).toHaveLength(1);
      expect(roster?.members.every((entry) => entry.aliasLabel)).toBe(true);

      const serialized = JSON.stringify(roster);
      for (const user of [leader, ...members, stranger]) {
        expect(serialized).not.toContain(user.email);
      }
      expect(serialized).not.toContain("userId");
      expect(serialized).not.toContain("membershipId");
      // Никакой диагностики: ни цветов, ни баллов, ни светофора, ни ответов.
      expect(serialized).not.toMatch(/color|score|traffic|respondents|answer/i);

      // Посторонний не состоит в команде — состава не получает.
      expect(await getMemberTeamRoster(stranger.id)).toBeNull();
    } finally {
      await prisma.team.deleteMany({ where: { ownerUserId: leader.id } });
      await prisma.aliasTheme.deleteMany({ where: { id: theme.id } });
      await prisma.user.deleteMany({
        where: { id: { in: [leader.id, stranger.id, ...members.map((m) => m.id)] } },
      });
    }
  });

  it("сотрудник покидает команду, освобождает псевдоним и вступает в новую", async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const theme = await createTheme(suffix, ["Выдра", "Тигр", "Сова", "Лиса", "Кит", "Ёж"]);
    const leaderA = await createUser("leave-leader-a", suffix);
    const leaderB = await createUser("leave-leader-b", suffix);
    const member = await createUser("leave-member", suffix);

    try {
      const teamA = await createTeam({
        userId: leaderA.id,
        name: "Команда A",
        aliasThemeId: theme.id,
        frequency: "MONTH",
      });
      if (!teamA.ok) throw new Error(teamA.message);

      const inviteA = await issueInvite(leaderA.id);
      if (!inviteA.ok) throw new Error(inviteA.message);

      const acceptedA = await acceptInvite({ userId: member.id, token: inviteA.data.token });
      expect(acceptedA.ok).toBe(true);

      const membershipA = await prisma.membership.findUnique({
        where: { teamId_userId: { teamId: teamA.data.teamId, userId: member.id } },
        select: { id: true },
      });
      expect(membershipA).not.toBeNull();
      expect(
        await prisma.aliasAssignment.findUnique({ where: { membershipId: membershipA?.id ?? "" } }),
      ).not.toBeNull();

      const left = await leaveTeam(member.id);
      expect(left.ok).toBe(true);

      const membershipAfter = await prisma.membership.findUnique({
        where: { teamId_userId: { teamId: teamA.data.teamId, userId: member.id } },
      });
      expect(membershipAfter?.status).toBe("REVOKED");
      // Псевдоним освобождён и убран из состава/открытых профилей.
      expect(
        await prisma.aliasAssignment.findUnique({ where: { membershipId: membershipA?.id ?? "" } }),
      ).toBeNull();

      const rosterAfter = await getMemberTeamRoster(leaderA.id);
      expect(rosterAfter?.members).toHaveLength(1);
      expect(rosterAfter?.members[0]?.role).toBe("LEADER");

      const overviewAfter = await getTeamOverview(leaderA.id);
      expect(overviewAfter?.acceptedMembers).toBe(0);

      // Теперь можно вступить в новую команду.
      const teamB = await createTeam({
        userId: leaderB.id,
        name: "Команда B",
        aliasThemeId: theme.id,
        frequency: "MONTH",
      });
      if (!teamB.ok) throw new Error(teamB.message);

      const inviteB = await issueInvite(leaderB.id);
      if (!inviteB.ok) throw new Error(inviteB.message);

      const acceptedB = await acceptInvite({ userId: member.id, token: inviteB.data.token });
      expect(acceptedB.ok).toBe(true);
      if (!acceptedB.ok) throw new Error(acceptedB.message);

      const actor = await getActorContext(member.id);
      expect(actor?.teamId).toBe(teamB.data.teamId);
      expect(actor?.role).toBe("MEMBER");
    } finally {
      await prisma.team.deleteMany({ where: { ownerUserId: { in: [leaderA.id, leaderB.id] } } });
      await prisma.aliasTheme.deleteMany({ where: { id: theme.id } });
      await prisma.user.deleteMany({
        where: { id: { in: [leaderA.id, leaderB.id, member.id] } },
      });
    }
  });

  it("нельзя вступить в новую команду, не покинув текущую", async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const theme = await createTheme(suffix, ["Выдра", "Тигр", "Сова", "Лиса", "Кит", "Ёж"]);
    const leaderA = await createUser("block-leader-a", suffix);
    const leaderB = await createUser("block-leader-b", suffix);
    const member = await createUser("block-member", suffix);

    try {
      const teamA = await createTeam({
        userId: leaderA.id,
        name: "Команда A",
        aliasThemeId: theme.id,
        frequency: "MONTH",
      });
      if (!teamA.ok) throw new Error(teamA.message);
      const teamB = await createTeam({
        userId: leaderB.id,
        name: "Команда B",
        aliasThemeId: theme.id,
        frequency: "MONTH",
      });
      if (!teamB.ok) throw new Error(teamB.message);

      const inviteA = await issueInvite(leaderA.id);
      if (!inviteA.ok) throw new Error(inviteA.message);
      const acceptedA = await acceptInvite({ userId: member.id, token: inviteA.data.token });
      expect(acceptedA.ok).toBe(true);

      const inviteB = await issueInvite(leaderB.id);
      if (!inviteB.ok) throw new Error(inviteB.message);

      const blocked = await acceptInvite({ userId: member.id, token: inviteB.data.token });
      expect(blocked.ok).toBe(false);
      if (!blocked.ok) expect(blocked.code).toBe("ALREADY_IN_TEAM");

      // После выхода вступление проходит.
      expect((await leaveTeam(member.id)).ok).toBe(true);
      const acceptedB = await acceptInvite({ userId: member.id, token: inviteB.data.token });
      expect(acceptedB.ok).toBe(true);
    } finally {
      await prisma.team.deleteMany({ where: { ownerUserId: { in: [leaderA.id, leaderB.id] } } });
      await prisma.aliasTheme.deleteMany({ where: { id: theme.id } });
      await prisma.user.deleteMany({
        where: { id: { in: [leaderA.id, leaderB.id, member.id] } },
      });
    }
  });

  it("руководитель не может покинуть команду", async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const theme = await createTheme(suffix, ["Выдра", "Тигр", "Сова", "Лиса", "Кит", "Ёж"]);
    const leader = await createUser("leave-leader", suffix);

    try {
      const created = await createTeam({
        userId: leader.id,
        name: "Команда руководителя",
        aliasThemeId: theme.id,
        frequency: "MONTH",
      });
      if (!created.ok) throw new Error(created.message);

      const result = await leaveTeam(leader.id);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.code).toBe("LEADER_CANNOT_LEAVE");

      const membership = await prisma.membership.findUnique({
        where: { teamId_userId: { teamId: created.data.teamId, userId: leader.id } },
      });
      expect(membership?.status).toBe("ACTIVE");
    } finally {
      await prisma.team.deleteMany({ where: { ownerUserId: leader.id } });
      await prisma.aliasTheme.deleteMany({ where: { id: theme.id } });
      await prisma.user.deleteMany({ where: { id: leader.id } });
    }
  });
});
