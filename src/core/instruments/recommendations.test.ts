import { describe, expect, it } from "vitest";
import { RECOMMENDATION_CATEGORIES } from "@/content/instruments/recommendation-categories";
import {
  recommendationCategoryKeys,
  selectRecommendationCategories,
} from "./recommendations";

describe("категории рекомендаций", () => {
  it("руководителю доступно ровно 5 фиксированных категорий", () => {
    const keys = recommendationCategoryKeys(RECOMMENDATION_CATEGORIES, "LEADER");

    expect(keys).toHaveLength(5);
    expect(keys).toEqual([
      "leader-traffic",
      "leader-style-profile",
      "leader-burnout",
      "leader-career",
      "leader-team-building",
    ]);
  });

  it("сотруднику доступны категории выгорания, благополучия и карьеры", () => {
    const keys = recommendationCategoryKeys(RECOMMENDATION_CATEGORIES, "MEMBER");

    expect(keys.length).toBeGreaterThanOrEqual(3);
    expect(keys).toContain("member-burnout");
    expect(keys).toContain("member-wellbeing");
    expect(keys).toContain("member-career");
  });

  it("у каждой категории есть наполнение практиками", () => {
    for (const audience of ["LEADER", "MEMBER"] as const) {
      const categories = selectRecommendationCategories(RECOMMENDATION_CATEGORIES, audience);

      expect(categories.length).toBeGreaterThan(0);

      for (const category of categories) {
        expect(category.title.trim().length).toBeGreaterThan(0);
        expect(category.intro.trim().length).toBeGreaterThan(0);
        expect(category.practices.length).toBeGreaterThan(0);

        for (const practice of category.practices) {
          expect(practice.title.trim().length).toBeGreaterThan(0);
          expect(practice.summary.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("не смешивает аудитории и не содержит запрещённых формулировок", () => {
    const leader = selectRecommendationCategories(RECOMMENDATION_CATEGORIES, "LEADER");
    const member = selectRecommendationCategories(RECOMMENDATION_CATEGORIES, "MEMBER");

    expect(leader.every((category) => category.key.startsWith("leader-"))).toBe(true);
    expect(member.every((category) => category.key.startsWith("member-"))).toBe(true);

    const serialized = JSON.stringify(RECOMMENDATION_CATEGORIES).toLowerCase();
    expect(serialized).not.toContain("диагноз");
    expect(serialized).not.toContain("лекарств");
    expect(serialized).not.toContain("гарантиру");
  });
});
