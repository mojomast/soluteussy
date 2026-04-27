import { describe, expect, it } from "vitest";
import {
  analyzeBudget,
  analyzeCategory,
  analyzeSavingsGoal,
  applyScenarioDelta,
  calculateBufferCapacity,
  calculateMolality,
  calculateRaoultDilution,
  colligativeDamage,
  effectiveCategoryLimit,
  precipitationProbability,
  sampleScenario,
  saturationState,
  sumExpenses,
  validateScenario,
  type BudgetScenario,
  type CategoryAnalysis,
} from "../src/solute";

describe("Solute domain model", () => {
  it("sums all expenses and category expenses", () => {
    expect(sumExpenses(sampleScenario.expenses)).toBe(3862);
    expect(sumExpenses(sampleScenario.expenses, "food")).toBe(795);
  });

  it("classifies unsaturated ratios", () => {
    expect(saturationState(0.5)).toBe("unsaturated");
  });

  it("classifies saturated warning ratios", () => {
    expect(saturationState(0.85)).toBe("saturated");
    expect(saturationState(1)).toBe("saturated");
  });

  it("classifies supersaturated ratios", () => {
    expect(saturationState(1.01)).toBe("supersaturated");
  });

  it("returns zero precipitation probability below saturation", () => {
    expect(precipitationProbability(0.99)).toBe(0);
  });

  it("increases precipitation probability exponentially above saturation", () => {
    expect(precipitationProbability(1.5)).toBeGreaterThan(0.8);
    expect(precipitationProbability(2)).toBeLessThanOrEqual(0.99);
  });

  it("computes molality relative to income", () => {
    expect(calculateMolality(520, 5200)).toBeCloseTo(0.1);
  });

  it("detects Raoult dilution from large fixed expenses", () => {
    const dilution = calculateRaoultDilution(sampleScenario.income, sampleScenario.expenses);
    expect(dilution).toBeCloseTo(1580 / 5200);
  });

  it("protects essential category limits from half of dilution", () => {
    expect(effectiveCategoryLimit({ id: "food", name: "Food", limit: 1000, essential: true }, 0.2)).toBe(900);
    expect(effectiveCategoryLimit({ id: "fun", name: "Fun", limit: 1000 }, 0.2)).toBe(800);
  });

  it("analyzes supersaturated categories with precipitation", () => {
    const category = analyzeCategory({ id: "x", name: "X", limit: 100 }, [{ id: "e", categoryId: "x", name: "Expense", amount: 140 }], 1000, 0);
    expect(category.state).toBe("supersaturated");
    expect(category.precipitation).toBe(40);
    expect(category.surplusCapacity).toBe(0);
  });

  it("models colligative damage for small recurring charges", () => {
    const damage = colligativeDamage(sampleScenario.income, sampleScenario.expenses);
    expect(damage.smallRecurringCount).toBe(1);
    expect(damage.faceValue).toBe(47);
    expect(damage.freezingPointDepression).toBeCloseTo(97.76);
  });

  it("uses Avrami-style savings growth and finite target time", () => {
    const goal = analyzeSavingsGoal({ id: "g", name: "Goal", target: 1000, current: 250, monthlyContribution: 100 }, 200);
    expect(goal.progressRatio).toBe(0.25);
    expect(goal.monthlyGrowth).toBe(130);
    expect(goal.monthsToTarget).toBe(6);
    expect(goal.crystallizationRate).toBeGreaterThan(0);
  });

  it("marks completed savings as immediate", () => {
    const goal = analyzeSavingsGoal({ id: "g", name: "Done", target: 1000, current: 1000, monthlyContribution: 0 }, 0);
    expect(goal.progressRatio).toBe(1);
    expect(goal.monthsToTarget).toBe(0);
  });

  it("marks non-contributing empty goals as lacking nucleation", () => {
    const goal = analyzeSavingsGoal({ id: "g", name: "Stalled", target: 1000, current: 0, monthlyContribution: 0 }, -50);
    expect(goal.nucleated).toBe(false);
    expect(goal.monthsToTarget).toBe(Infinity);
  });

  it("calculates buffer capacity after freezing point depression", () => {
    const categories: CategoryAnalysis[] = [
      makeCategoryAnalysis(100),
      makeCategoryAnalysis(50),
    ];
    expect(calculateBufferCapacity(1000, categories, 50)).toBe(0.1);
  });

  it("analyzes complete sample budget", () => {
    const analysis = analyzeBudget(sampleScenario);
    expect(analysis.categories).toHaveLength(6);
    expect(analysis.savings).toHaveLength(2);
    expect(analysis.alerts.length).toBeGreaterThan(0);
    expect(analysis.totalExpenses).toBe(3862);
  });

  it("applies scenario deltas immutably", () => {
    const adjusted = applyScenarioDelta(sampleScenario, { dining: 500, subscriptions: 100, carPayment: 700, savingsBoost: 50 });
    expect(sampleScenario.expenses.find((expense) => expense.id === "dining")?.amount).toBe(185);
    expect(adjusted.expenses.find((expense) => expense.id === "dining")?.amount).toBe(500);
    expect(adjusted.savingsGoals[0]?.monthlyContribution).toBe(400);
  });

  it("increases debt risk when dining rises", () => {
    const base = analyzeBudget(sampleScenario).totalPrecipitation;
    const adjusted = analyzeBudget(applyScenarioDelta(sampleScenario, { dining: 700 })).totalPrecipitation;
    expect(adjusted).toBeGreaterThan(base);
  });

  it("throws on negative expense amounts", () => {
    const invalid: BudgetScenario = {
      ...sampleScenario,
      expenses: [{ id: "bad", categoryId: "food", name: "Bad", amount: -1 }],
    };
    expect(() => validateScenario(invalid)).toThrow(/non-negative/);
  });

  it("throws on missing category references", () => {
    const invalid: BudgetScenario = {
      ...sampleScenario,
      expenses: [{ id: "bad", categoryId: "missing", name: "Bad", amount: 1 }],
    };
    expect(() => analyzeBudget(invalid)).toThrow(/missing category/);
  });
});

function makeCategoryAnalysis(surplusCapacity: number): CategoryAnalysis {
  return {
    category: { id: String(surplusCapacity), name: "Mock", limit: 100 },
    spent: 0,
    effectiveLimit: 100,
    saturationRatio: 0,
    state: "unsaturated",
    surplusCapacity,
    precipitation: 0,
    precipitationProbability: 0,
    molality: 0,
  };
}
