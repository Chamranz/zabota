/**
 * Матрица «Кто что видит» из ТЗ (раздел «Роли и матрица доступа»).
 *
 * Данные отделены от UI, чтобы матрицу можно было рендерить
 * в разных представлениях и проверять тестами.
 */
export type VisibilityRoleKey = "employee" | "leader" | "service" | "hr" | "llm";

export interface VisibilityRole {
  readonly key: VisibilityRoleKey;
  readonly label: string;
}

export interface VisibilityRow {
  readonly key: string;
  readonly data: string;
  readonly employee: string;
  readonly leader: string;
  readonly service: string;
  readonly hr: string;
  readonly llm: string;
}

export const VISIBILITY_ROLES: readonly VisibilityRole[] = [
  { key: "employee", label: "Ты" },
  { key: "leader", label: "Руководитель" },
  { key: "service", label: "Сервис «Забота.»" },
  { key: "hr", label: "HR и бизнес" },
  { key: "llm", label: "LLM-модель" },
];

export const VISIBILITY_MATRIX: readonly VisibilityRow[] = [
  {
    key: "participants",
    data: "Список участников: имя, почта",
    employee: "Свои данные",
    leader: "Да — сам приглашает",
    service: "Для поддержки и оплаты",
    hr: "Нет",
    llm: "Нет",
  },
  {
    key: "identity_link",
    data: "Связка «имя ↔ псевдоним»",
    employee: "Свой псевдоним",
    leader: "Нет",
    service: "Нет: хранится зашифрованной",
    hr: "Нет",
    llm: "Нет",
  },
  {
    key: "answers",
    data: "Ответы на вопросы",
    employee: "Свои",
    leader: "Нет",
    service: "Нет",
    hr: "Нет",
    llm: "Нет",
  },
  {
    key: "scores",
    data: "Личные баллы и интерпретации",
    employee: "Да",
    leader: "Нет",
    service: "Нет",
    hr: "Нет",
    llm: "Да, без имени",
  },
  {
    key: "personal_color",
    data: "Личный цвет светофора",
    employee: "Да",
    leader: "Под псевдонимом, если ответили 2+ человека",
    service: "Нет",
    hr: "Нет",
    llm: "Да, без имени",
  },
  {
    key: "team_color",
    data: "Цвет команды, климат и динамика",
    employee: "Да, общий итог",
    leader: "Да",
    service: "Нет",
    hr: "Только если руководитель сам выгрузил отчёт",
    llm: "Да, средние",
  },
  {
    key: "leader_rating",
    data: "Оценка руководителя",
    employee: "Свои ответы",
    leader: "Только среднее по команде, без псевдонимов",
    service: "Нет",
    hr: "Нет",
    llm: "Да, средние",
  },
  {
    key: "strengths",
    data: "Сильные стороны",
    employee: "Да",
    leader: "С именем, если сотрудник открыл",
    service: "Нет",
    hr: "Нет",
    llm: "Да, без имени",
  },
  {
    key: "help_signal",
    data: "Сигнал «нужна помощь»",
    employee: "Отправляешь сам",
    leader: "Под псевдонимом или с именем — как выбрал сотрудник",
    service: "Нет",
    hr: "Нет",
    llm: "Нет",
  },
  {
    key: "reflection",
    data: "Рефлексия и свободные заметки",
    employee: "Да",
    leader: "Нет",
    service: "Нет",
    hr: "Нет",
    llm: "Нет",
  },
  {
    key: "leader_tests",
    data: "Тесты руководителя",
    employee: "Нет",
    leader: "Свои",
    service: "Нет",
    hr: "Нет",
    llm: "Да, без имени",
  },
  {
    key: "participation",
    data: "Участие в опросе",
    employee: "Своё",
    leader: "Число ответивших, без имён",
    service: "Обезличенная аналитика",
    hr: "Нет",
    llm: "Нет",
  },
];

export function visibilityValue(row: VisibilityRow, role: VisibilityRoleKey): string {
  return row[role];
}
