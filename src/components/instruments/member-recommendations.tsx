import { RECOMMENDATION_CATEGORIES } from "@/content/instruments/recommendation-categories";
import { MEMBER_RECOMMENDATIONS_TEXTS } from "@/content/instruments/texts";
import { selectRecommendationCategories } from "@/core/instruments/recommendations";

/**
 * Рекомендации сотруднику по категориям. Данные — в контенте; здесь только
 * разметка. Библиотека практик первична, без диагнозов и обещаний.
 */
export function MemberRecommendations() {
  const categories = selectRecommendationCategories(RECOMMENDATION_CATEGORIES, "MEMBER");

  if (categories.length === 0) return null;

  return (
    <section aria-labelledby="member-recommendations" className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <p className="text-sm text-brand-indigo/60">{MEMBER_RECOMMENDATIONS_TEXTS.eyebrow}</p>
        <h2 id="member-recommendations" className="text-2xl">
          {MEMBER_RECOMMENDATIONS_TEXTS.title}
        </h2>
        <p className="text-sm text-brand-indigo/70">{MEMBER_RECOMMENDATIONS_TEXTS.intro}</p>
      </header>

      {categories.map((category) => (
        <article
          key={category.key}
          className="flex flex-col gap-2 rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]"
        >
          <h3 className="text-lg">{category.title}</h3>
          <p className="text-sm text-brand-indigo/70">{category.intro}</p>
          <ul className="flex flex-col gap-3">
            {category.practices.map((practice) => (
              <li
                key={practice.key}
                className="flex flex-col gap-1 rounded-md border border-brand-indigo/10 px-4 py-3"
              >
                <span className="text-base font-medium text-brand-indigo">{practice.title}</span>
                <span className="text-base text-brand-indigo/80">{practice.summary}</span>
              </li>
            ))}
          </ul>
        </article>
      ))}
    </section>
  );
}
