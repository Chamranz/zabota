import { PrismaClient, Direction } from "@prisma/client";
import { seedInstruments } from "../src/db/instrument/seed";

const prisma = new PrismaClient();

const aliasThemes = [
  {
    key: "animals",
    title: "Животные",
    labels: [
      "Выдра",
      "Тигр",
      "Зебра",
      "Сова",
      "Барсук",
      "Лиса",
      "Енот",
      "Дельфин",
      "Ёж",
      "Кит",
      "Лось",
      "Панда",
      "Рысь",
      "Сокол",
      "Черепаха",
    ],
  },
  {
    key: "nature",
    title: "Природа",
    labels: [
      "Кедр",
      "Ромашка",
      "Ольха",
      "Клён",
      "Ива",
      "Вереск",
      "Папоротник",
      "Лиственница",
      "Мох",
      "Тростник",
      "Рябина",
      "Лаванда",
      "Полынь",
      "Ясень",
      "Боярышник",
    ],
  },
  {
    key: "space",
    title: "Космос",
    labels: [
      "Комета",
      "Орбита",
      "Пульсар",
      "Туманность",
      "Квазар",
      "Спутник",
      "Метеор",
      "Галактика",
      "Зенит",
      "Астероид",
      "Радиант",
      "Эклиптика",
      "Перигей",
      "Созвездие",
      "Апогей",
    ],
  },
];

const questions = [
  { direction: Direction.TASKS, text: "Мне хватало сил на мои задачи" },
  { direction: Direction.TASKS, text: "Объём работы был мне по силам" },
  { direction: Direction.TASKS, text: "Я понимал(а), что от меня ждут и зачем" },
  { direction: Direction.TASKS, text: "После работы у меня оставались силы на себя" },
  { direction: Direction.TEAM, text: "Я мог(ла) рассчитывать на помощь коллег" },
  { direction: Direction.TEAM, text: "В команде можно признать ошибку без страха" },
  { direction: Direction.TEAM, text: "Разногласия в команде решались, а не копились" },
  { direction: Direction.TEAM, text: "Мне было комфортно в команде" },
  { direction: Direction.LEADER, text: "Я мог(ла) прийти к руководителю с проблемой" },
  { direction: Direction.LEADER, text: "Руководитель замечал мой вклад" },
  { direction: Direction.LEADER, text: "Я получал(а) понятную обратную связь" },
  { direction: Direction.LEADER, text: "Решения руководителя по задачам были мне понятны" },
];

const interpretations: Array<{
  direction: Direction;
  minScore: number;
  maxScore: number;
  text: string;
}> = [
  {
    direction: Direction.TASKS,
    minScore: 1,
    maxScore: 2.49,
    text: "По твоим ответам сейчас многое в задачах даётся тяжело: не хватает сил, ясности или времени на восстановление. Это не оценка тебя, а сигнал, что условия стоит пересмотреть. Начни с одного шага: обсуди с руководителем объём и приоритеты на неделю и выбери, что можно отложить.",
  },
  {
    direction: Direction.TASKS,
    minScore: 2.5,
    maxScore: 3.49,
    text: "По твоим ответам задачи в целом выполнимы, но напряжение чувствуется. Возможно, не хватает ясности в ожиданиях или времени на передышку. Попробуй выделить один пункт, который забирает больше всего сил, и обсуди его отдельно.",
  },
  {
    direction: Direction.TASKS,
    minScore: 3.5,
    maxScore: 5,
    text: "По твоим ответам задачи тебе по силам, и после работы остаётся ресурс на себя. Это хорошая опора. Сохрани то, что помогает держать баланс, и заметь, какие условия стоит поддерживать.",
  },
  {
    direction: Direction.TEAM,
    minScore: 1,
    maxScore: 2.49,
    text: "По твоим ответам в команде сейчас не хватает опоры: сложно рассчитывать на помощь или признавать ошибку без страха. Это важный сигнал. Начни с малого: найди одного человека, с которым можно честно обсудить рабочую ситуацию.",
  },
  {
    direction: Direction.TEAM,
    minScore: 2.5,
    maxScore: 3.49,
    text: "По твоим ответам в команде есть поддержка, но не во всём. Возможно, часть разногласий остаётся нерешённой. Попробуй на ближайшей встрече поднять один вопрос, который давно копится.",
  },
  {
    direction: Direction.TEAM,
    minScore: 3.5,
    maxScore: 5,
    text: "По твоим ответам в команде тебе комфортно и можно рассчитывать на коллег. Это ценный ресурс. Поддерживай его: замечай, что именно помогает команде оставаться такой.",
  },
  {
    direction: Direction.LEADER,
    minScore: 1,
    maxScore: 2.49,
    text: "По твоим ответам контакт с руководителем сейчас непростой: не хватает понятной обратной связи или возможности прийти с проблемой. Это не значит, что ситуация безнадёжна. Выбери один вопрос и попроси короткую встречу, чтобы обсудить ожидания.",
  },
  {
    direction: Direction.LEADER,
    minScore: 2.5,
    maxScore: 3.49,
    text: "По твоим ответам контакт с руководителем есть, но не всегда хватает ясности. Попробуй сформулировать, какой обратной связи тебе не хватает, и попроси её на ближайшей встрече.",
  },
  {
    direction: Direction.LEADER,
    minScore: 3.5,
    maxScore: 5,
    text: "По твоим ответам с руководителем можно обсуждать проблемы и получать понятную обратную связь. Это хорошая основа. Скажи ему, что помогает тебе работать лучше — так проще это сохранить.",
  },
];

const practices = [
  {
    key: "tasks_priorities",
    direction: Direction.TASKS,
    title: "Разобрать приоритеты на неделю",
    summary:
      "Выдели три главные задачи недели и обсуди с руководителем, что можно отложить или разделить.",
  },
  {
    key: "tasks_clarity",
    direction: Direction.TASKS,
    title: "Согласовать ожидания",
    summary:
      "Сформулируй, что именно от тебя ждут в ближайшей задаче, и уточни критерии готовности.",
  },
  {
    key: "tasks_energy",
    direction: Direction.TASKS,
    title: "Защитить время на восстановление",
    summary:
      "Поставь в календаре короткие паузы и одно время без встреч после напряжённого блока.",
  },
  {
    key: "team_help",
    direction: Direction.TEAM,
    title: "Договориться о взаимопомощи",
    summary:
      "Выбери одного коллегу и договорись, в каких ситуациях вы подстраховываете друг друга.",
  },
  {
    key: "team_safety",
    direction: Direction.TEAM,
    title: "Обсудить ошибку без поиска виноватых",
    summary:
      "На ближайшей встрече разбери одну ошибку по схеме «что случилось — что учтём — что меняем».",
  },
  {
    key: "team_conflicts",
    direction: Direction.TEAM,
    title: "Разобрать затянувшееся разногласие",
    summary:
      "Назови один вопрос, который копится, и предложи обсудить его с командой в спокойном формате.",
  },
  {
    key: "leader_dialogue",
    direction: Direction.LEADER,
    title: "Запланировать короткую личную встречу",
    summary:
      "Попроси 15 минут, чтобы обсудить нагрузку, ожидания и то, что мешает в работе.",
  },
  {
    key: "leader_feedback",
    direction: Direction.LEADER,
    title: "Попросить конкретную обратную связь",
    summary:
      "Спроси, что в последней работе было сделано хорошо и что стоит изменить в следующий раз.",
  },
  {
    key: "leader_transparency",
    direction: Direction.LEADER,
    title: "Обсудить логику решений",
    summary:
      "Попроси объяснить, как принималось одно важное решение, чтобы лучше понимать приоритеты.",
  },
];

async function main() {
  for (const theme of aliasThemes) {
    await prisma.aliasTheme.upsert({
      where: { key: theme.key },
      update: { title: theme.title, labels: theme.labels },
      create: theme,
    });
  }

  const template = await prisma.surveyTemplate.upsert({
    where: { version: "pulse-v1" },
    update: { title: "Пульс-анкета светофора", isActive: true },
    create: { version: "pulse-v1", title: "Пульс-анкета светофора" },
  });

  for (const [index, question] of questions.entries()) {
    await prisma.question.upsert({
      where: {
        templateId_sortOrder: {
          templateId: template.id,
          sortOrder: index + 1,
        },
      },
      update: {
        direction: question.direction,
        text: question.text,
        reverseScored: false,
      },
      create: {
        templateId: template.id,
        direction: question.direction,
        sortOrder: index + 1,
        text: question.text,
        reverseScored: false,
      },
    });
  }

  for (const interpretation of interpretations) {
    await prisma.interpretation.upsert({
      where: {
        direction_version_minScore: {
          direction: interpretation.direction,
          version: "v1",
          minScore: interpretation.minScore,
        },
      },
      update: {
        maxScore: interpretation.maxScore,
        text: interpretation.text,
      },
      create: { ...interpretation, version: "v1" },
    });
  }

  for (const practice of practices) {
    await prisma.practice.upsert({
      where: { key: practice.key },
      update: {
        direction: practice.direction,
        title: practice.title,
        summary: practice.summary,
        isActive: true,
      },
      create: practice,
    });
  }

  const instruments = await seedInstruments(prisma);

  console.log(
    `Seed готов: ${aliasThemes.length} наборов псевдонимов, ${questions.length} вопросов, ${interpretations.length} интерпретаций, ${practices.length} практик, ${instruments.instruments} методик (${instruments.questions} вопросов, ${instruments.interpretations} интерпретаций).`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
