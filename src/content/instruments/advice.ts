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
];

export function findCareerPracticesByAxes(axes: readonly string[]): CareerPracticeInput[] {
  const allowed = new Set(axes);

  return CAREER_PRACTICES.filter((practice) => allowed.has(practice.axis));
}
