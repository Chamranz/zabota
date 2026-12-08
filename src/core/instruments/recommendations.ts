/**
 * Категории рекомендаций. Чистый домен: типы и отбор категорий по роли.
 *
 * Категории — данные в контенте, а не хардкод в JSX. Наполняются библиотекой
 * практик (первично) и LLM (как источник с фолбэком на уровне карьерных советов
 * методики). Никаких диагнозов, обещаний и попыток выявить авторов.
 */

export type RecommendationAudience = "LEADER" | "MEMBER";

export interface RecommendationPractice {
  key: string;
  title: string;
  summary: string;
}

/** Категория рекомендаций для конкретной роли. */
export interface RecommendationCategory {
  key: string;
  audience: RecommendationAudience;
  title: string;
  intro: string;
  practices: readonly RecommendationPractice[];
}

/** Готовая к показу категория с наполнением. */
export interface RecommendationCategoryView {
  key: string;
  title: string;
  intro: string;
  practices: RecommendationPractice[];
}

/**
 * Отбирает категории для роли: только нужной аудитории, с непустым наполнением.
 * Порядок сохраняется как в контенте.
 */
export function selectRecommendationCategories(
  categories: readonly RecommendationCategory[],
  audience: RecommendationAudience,
): RecommendationCategoryView[] {
  return categories
    .filter((category) => category.audience === audience && category.practices.length > 0)
    .map((category) => ({
      key: category.key,
      title: category.title,
      intro: category.intro,
      practices: category.practices.map((practice) => ({
        key: practice.key,
        title: practice.title,
        summary: practice.summary,
      })),
    }));
}

/** Ключи категорий для роли — для проверок полноты набора. */
export function recommendationCategoryKeys(
  categories: readonly RecommendationCategory[],
  audience: RecommendationAudience,
): string[] {
  return selectRecommendationCategories(categories, audience).map((category) => category.key);
}
