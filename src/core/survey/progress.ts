export interface SurveyProgress {
  answered: number;
  total: number;
  percent: number;
  complete: boolean;
}

interface QuestionLike {
  id: string;
}

interface AnswerLike {
  questionId: string;
}

/** Индекс первого вопроса без ответа; null — все вопросы отвечены. */
export function firstUnansweredIndex(
  questions: readonly QuestionLike[],
  answers: readonly AnswerLike[],
): number | null {
  const answered = new Set(answers.map((answer) => answer.questionId));

  for (const [index, question] of questions.entries()) {
    if (!answered.has(question.id)) return index;
  }

  return null;
}

/** Прогресс по вопросам, доступным этому участнику. */
export function progress(
  questions: readonly QuestionLike[],
  answers: readonly AnswerLike[],
): SurveyProgress {
  const total = questions.length;
  const questionIds = new Set(questions.map((question) => question.id));
  const answered = answers.filter((answer) => questionIds.has(answer.questionId)).length;
  const percent = total === 0 ? 0 : Math.round((answered / total) * 100);

  return {
    answered,
    total,
    percent,
    complete: total > 0 && answered >= total,
  };
}
