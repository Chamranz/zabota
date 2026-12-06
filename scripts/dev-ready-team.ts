import { readFileSync } from "node:fs";

/**
 * Dev-утилита: довести команду до состояния, когда можно запустить опрос,
 * не набирая реальных людей. Добавляет фиктивных принятых участников
 * (demo-member-N@zabota.local) и, по флагу --submit, сам проходит опросы,
 * чтобы появились LeaderRating и три шага руководителю.
 *
 * Запуск:
 *   npx tsx scripts/dev-ready-team.ts --owner you@example.ru --members 4 --submit
 *
 * Безопасно для локальной разработки: пишет только в текущую БД из DATABASE_URL.
 * Реальные данные пользователей не затрагивает, кроме выбранной команды.
 */

function loadEnv(): Record<string, string> {
  const env: Record<string, string> = {};

  try {
    for (const line of readFileSync(".env", "utf8").split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!match) continue;

      let value = (match[2] ?? "").trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }

      env[match[1] ?? ""] = value;
    }
  } catch {
    // .env может отсутствовать — тогда полагаемся на переменные окружения.
  }

  return env;
}

// Загружаем .env до динамического импорта Prisma, чтобы DATABASE_URL был доступен.
Object.assign(process.env, loadEnv());

interface Args {
  owner?: string;
  members: number;
  submit: boolean;
  value: number;
}

function parseArgs(argv: string[]): Args {
  const args: Args = { members: 4, submit: false, value: 3 };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--owner") {
      args.owner = argv[index + 1];
      index += 1;
    } else if (arg === "--members") {
      args.members = Number(argv[index + 1] ?? 4);
      index += 1;
    } else if (arg === "--value") {
      args.value = Number(argv[index + 1] ?? 3);
      index += 1;
    } else if (arg === "--submit") {
      args.submit = true;
    }
  }

  return args;
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));

  const { prisma } = await import("../src/db/prisma");
  const { issueInvite, acceptInvite } = await import("../src/server/team/service");
  const { grantConsent } = await import("../src/server/consent/service");
  const { getSurveyState, saveAnswer, startCycle, submitSurvey } = await import(
    "../src/server/survey/service"
  );

  const team = args.owner
    ? await prisma.team.findFirst({
        where: { owner: { email: args.owner } },
        select: { id: true, name: true, ownerUserId: true },
      })
    : await prisma.team.findFirst({
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true, ownerUserId: true },
      });

  if (!team) {
    throw new Error(
      "Команда не найдена. Создай её на /team/new (или укажи --owner email) и запусти скрипт снова.",
    );
  }

  console.log(`Команда: ${team.name} (${team.id})`);

  const issued = await issueInvite(team.ownerUserId);

  if (!issued.ok) {
    throw new Error(`Не удалось выпустить приглашение: ${issued.message}`);
  }

  const memberIds: string[] = [];

  for (let index = 1; index <= args.members; index += 1) {
    const email = `demo-member-${index}@zabota.local`;
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: { email },
      select: { id: true },
    });

    const membership = await prisma.membership.findUnique({
      where: { teamId_userId: { teamId: team.id, userId: user.id } },
      select: { status: true },
    });

    if (membership?.status !== "ACTIVE") {
      const accepted = await acceptInvite({ userId: user.id, token: issued.data.token });

      if (!accepted.ok) {
        throw new Error(`Не удалось принять приглашение ${email}: ${accepted.message}`);
      }
    }

    await grantConsent(user.id);
    memberIds.push(user.id);
  }

  const acceptedMembers = await prisma.membership.count({
    where: { teamId: team.id, status: "ACTIVE", role: "MEMBER" },
  });

  console.log(`Принятых участников: ${acceptedMembers} (для запуска нужно 4)`);

  if (!args.submit) {
    console.log("Готово. Зайди руководителем на /team и нажми «Запустить опрос».");
    return;
  }

  const started = await startCycle(team.ownerUserId);

  if (!started.ok) {
    throw new Error(`Не удалось запустить цикл: ${started.message}`);
  }

  const cycleId = started.data.cycleId;
  console.log(`Цикл запущен: ${cycleId}`);

  let submitted = 0;

  for (const userId of memberIds) {
    const state = await getSurveyState(userId, cycleId);

    if (!state.ok || !state.data) continue;

    if (state.data.status !== "SUBMITTED") {
      for (const question of state.data.questions) {
        await saveAnswer(userId, { cycleId, questionId: question.id, value: args.value });
      }

      const done = await submitSurvey(userId, { cycleId });
      if (done.ok) submitted += 1;
    } else {
      submitted += 1;
    }
  }

  console.log(`Фиктивные анкеты отправлены: ${submitted}`);

  const steps = await prisma.leaderStep.count({ where: { cycleId } });
  console.log(`Шагов руководителю сгенерировано: ${steps} (ожидается 3 при 4+ ответивших)`);

  console.log(
    "Дальше: зайди как руководитель, пройди опрос на /survey и открой /result — увидишь советы от LLM.",
  );
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    const { prisma } = await import("../src/db/prisma");
    await prisma.$disconnect();
  });
