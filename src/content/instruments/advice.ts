import type { CareerPracticeInput } from "@/core/llm/instrument";

/**
 * Библиотека карьерных практик по осям тестов. Модель выбирает и переписывает
 * из этого списка; фолбэк берёт текст практики как есть. Никакого свободного
 * текста сотрудника здесь нет. Черновик, требует подтверждения психолога.
 */
export const CAREER_PRACTICES: readonly CareerPracticeInput[] = [
  // Большая пятёрка: открытость опыту
  {
    key: "openness_explore",
    axis: "openness",
    title: "Найти новое в задаче",
    summary:
      "Выбери задачу, где можно попробовать непривычный подход, и договорись проверить гипотезу за неделю.",
  },
  {
    key: "openness_share_ideas",
    axis: "openness",
    title: "Принести идею команде",
    summary:
      "На ближайшей встрече предложи одну идею улучшения и обсуди первый шаг к ней.",
  },

  // Добросовестность
  {
    key: "conscientiousness_plan",
    axis: "conscientiousness",
    title: "Разложить работу на шаги",
    summary:
      "Выбери одну цель и распиши её на 3–4 конкретных шага с понятным первым действием.",
  },
  {
    key: "conscientiousness_quality",
    axis: "conscientiousness",
    title: "Навести порядок в процессах",
    summary:
      "Найди место, где регулярно теряется время, и предложи простой чек-лист или договорённость.",
  },

  // Экстраверсия
  {
    key: "extraversion_connect",
    axis: "extraversion",
    title: "Расширить круг контактов",
    summary:
      "Поговори с коллегой из другой части команды о его задачах и найди точку пересечения.",
  },
  {
    key: "extraversion_facilitate",
    axis: "extraversion",
    title: "Провести обсуждение",
    summary:
      "Возьми на себя роль ведущего на одной встрече: собери мнения и зафиксируй договорённости.",
  },

  // Доброжелательность
  {
    key: "agreeableness_support",
    axis: "agreeableness",
    title: "Поддержать коллегу",
    summary:
      "Спроси коллегу, где ему сейчас тяжело, и предложи конкретную помощь на этой неделе.",
  },
  {
    key: "agreeableness_mediate",
    axis: "agreeableness",
    title: "Помочь договориться",
    summary:
      "Заметь разногласие и помоги сторонам сформулировать общие точки, не занимая чью-то сторону.",
  },

  // Эмоциональная устойчивость
  {
    key: "stability_calm",
    axis: "emotionalStability",
    title: "Быть опорой в напряжении",
    summary:
      "В пиковый момент возьми на себя роль, которая стабилизирует команду: план, факты, следующий шаг.",
  },
  {
    key: "stability_pause",
    axis: "emotionalStability",
    title: "Ввести паузу на восстановление",
    summary:
      "Поставь в календаре короткие перерывы и одно время без встреч после напряжённого блока.",
  },

  // Климат: выгорание
  {
    key: "burnout_priorities",
    axis: "burnout",
    title: "Разгрузить неделю",
    summary:
      "Выдели три главные задачи недели и обсуди с руководителем, что можно отложить или разделить.",
  },

  // Климат: справедливость
  {
    key: "justice_voice",
    axis: "justice",
    title: "Проговорить правила",
    summary:
      "Сформулируй один вопрос о правилах или решениях и обсуди его с руководителем по фактам.",
  },

  // Климат: сплочённость
  {
    key: "cohesion_connect",
    axis: "cohesion",
    title: "Договориться о взаимопомощи",
    summary:
      "Выбери одного коллегу и договорись, в каких ситуациях вы подстраховываете друг друга.",
  },

  // Стиль управления: задача
  {
    key: "direction_focus",
    axis: "direction",
    title: "Сфокусировать команду",
    summary:
      "Определи один итог и один срок на неделю для команды и держи его в фокусе встреч.",
  },

  // Стиль управления: люди
  {
    key: "support_feedback",
    axis: "support",
    title: "Дать обратную связь",
    summary:
      "Выбери одного человека и на этой неделе дай ему конкретную обратную связь: что получилось и что улучшить.",
  },

  // Командные роли (Белбин): адаптированные практики
  {
    key: "implementer_deliver",
    axis: "implementer",
    title: "Довести участок до конца",
    summary:
      "Возьми на себя один понятный участок работы и доведи его до результата, не отвлекаясь на остальное.",
  },
  {
    key: "coordinator_align",
    axis: "coordinator",
    title: "Собрать команду вокруг цели",
    summary:
      "На ближайшей встрече помоги договориться о общей цели и зафиксируй, кто что делает.",
  },
  {
    key: "shaper_push",
    axis: "shaper",
    title: "Назвать срок и подтолкнуть",
    summary:
      "Честно скажи, где команда отстаёт, и предложи конкретный срок для ближайшего шага.",
  },
  {
    key: "plant_ideate",
    axis: "plant",
    title: "Принести нестандартную идею",
    summary:
      "Предложи одну новую идею по текущей задаче и договорись проверить её за неделю.",
  },
  {
    key: "resourceInvestigator_explore",
    axis: "resourceInvestigator",
    title: "Посмотреть за пределы команды",
    summary:
      "Узнай, как похожую задачу решают в другой команде, и принеси одну полезную идею.",
  },
  {
    key: "monitorEvaluator_check",
    axis: "monitorEvaluator",
    title: "Проверить решение",
    summary:
      "Прежде чем поддержать решение, задай один уточняющий вопрос и назови главный риск.",
  },
  {
    key: "teamWorker_glue",
    axis: "teamWorker",
    title: "Сгладить трения",
    summary:
      "Заметь напряжение в команде и предложи сторонам спокойно обсудить общие точки.",
  },
  {
    key: "completerFinisher_finish",
    axis: "completerFinisher",
    title: "Проверить детали",
    summary:
      "Перед сдачей работы проверь детали по короткому списку, чтобы ничего не упустить.",
  },

  // Карьерные ориентации (Шейн)
  {
    key: "competence_depth",
    axis: "competence",
    title: "Углубить мастерство",
    summary:
      "Выбери одно умение, важное для твоего дела, и сделай его заметно лучше за месяц.",
  },
  {
    key: "management_delegate",
    axis: "management",
    title: "Попробовать управление",
    summary:
      "Возьми на себя координацию одной небольшой задачи и делегируй часть шагов коллегам.",
  },
  {
    key: "autonomy_freedom",
    axis: "autonomy",
    title: "Договориться о свободе",
    summary:
      "Согласуй с руководителем, где ты сам определяешь способ работы, а где остаются рамки.",
  },
  {
    key: "stability_clarify",
    axis: "stability",
    title: "Прояснить условия",
    summary:
      "Обсуди заранее ожидания и гарантии, чтобы чувствовать себя увереннее в изменениях.",
  },
  {
    key: "service_meaning",
    axis: "service",
    title: "Увидеть пользу",
    summary:
      "Заметь, кому конкретно помогает твоя работа, и расскажи об этом команде.",
  },
  {
    key: "challenge_stretch",
    axis: "challenge",
    title: "Взять сложную задачу",
    summary:
      "Возьми одну задачу чуть сложнее привычной и разбей её на выполнимые шаги.",
  },
  {
    key: "lifestyle_balance",
    axis: "lifestyle",
    title: "Защитить баланс",
    summary:
      "Договорись о границах по времени и загрузке, чтобы работа не вытесняла личную жизнь.",
  },
  {
    key: "entrepreneurship_project",
    axis: "entrepreneurship",
    title: "Запустить своё",
    summary:
      "Выбери идею, которая тебе важна, и доведи её до первого результата внутри команды.",
  },

  // Субъективное благополучие
  {
    key: "emotionalComfort_reset",
    axis: "emotionalComfort",
    title: "Вернуть спокойный фон",
    summary:
      "Настрой сон и короткие паузы в течение дня и поговори с человеком, которому доверяешь.",
  },
  {
    key: "socialWellbeing_connect",
    axis: "socialWellbeing",
    title: "Восстановить контакт",
    summary:
      "Напиши одному близкому человеку и просто поговори — без повода и задачи.",
  },
  {
    key: "healthAndActivity_restore",
    axis: "healthAndActivity",
    title: "Позаботиться о тонусе",
    summary:
      "Проверь сон и движение, поставь в календарь регулярные короткие перерывы.",
  },

  // Профессиональное выгорание (MBI)
  {
    key: "exhaustion_unload",
    axis: "exhaustion",
    title: "Разгрузить нагрузку",
    summary:
      "Выдели три главные задачи недели и обсуди с руководителем, что можно отложить или разделить.",
  },
  {
    key: "depersonalization_reconnect",
    axis: "depersonalization",
    title: "Вернуть живой контакт",
    summary:
      "Выбери одного коллегу и поговори с ним не только о задачах, но и о том, как у него дела.",
  },
  {
    key: "accomplishment_notice",
    axis: "accomplishment",
    title: "Заметить вклад",
    summary:
      "Вспомни задачу, которую ты довёл до результата, и отметь, что именно получилось.",
  },

  // Стиль управления по самооценке
  {
    key: "authoritarian_soften",
    axis: "authoritarian",
    title: "Спросить до решения",
    summary:
      "Прежде чем принять решение, спроси мнение команды и объясни, что учтёшь.",
  },
  {
    key: "liberal_anchor",
    axis: "liberal",
    title: "Обозначить рамку",
    summary:
      "Яснее назови ожидания и сроки, чтобы свобода не превращалась в неопределённость.",
  },
  {
    key: "democratic_involve",
    axis: "democratic",
    title: "Вовлечь команду",
    summary:
      "На одной встрече собери мнения команды и вместе зафиксируйте договорённости.",
  },

  // Свои ограничения
  {
    key: "selfManagement_priorities",
    axis: "selfManagement",
    title: "Разобрать приоритеты",
    summary:
      "Выдели три главные задачи недели и защити под них время в календаре.",
  },
  {
    key: "values_clarify",
    axis: "values",
    title: "Проговорить ценности",
    summary:
      "Сформулируй одну ценность, которая для тебя важна, и проверь, отражается ли она в решениях.",
  },
  {
    key: "goals_define",
    axis: "goals",
    title: "Определить цель",
    summary:
      "Запиши одну конкретную цель на месяц и первый шаг к ней.",
  },
  {
    key: "selfDevelopment_learn",
    axis: "selfDevelopment",
    title: "Вернуть любопытство",
    summary:
      "Выбери одно небольшое умение и попробуй освоить его за месяц.",
  },
  {
    key: "influence_argue",
    axis: "influence",
    title: "Готовить аргументы",
    summary:
      "Перед важной встречей сформулируй свою позицию и два аргумента к ней.",
  },
  {
    key: "teamBuilding_recognize",
    axis: "teamBuilding",
    title: "Замечать вклад",
    summary:
      "На ближайшей встрече отметь вклад каждого и помоги людям договориться.",
  },
];

export function findCareerPracticesByAxes(axes: readonly string[]): CareerPracticeInput[] {
  const allowed = new Set(axes);

  return CAREER_PRACTICES.filter((practice) => allowed.has(practice.axis));
}
