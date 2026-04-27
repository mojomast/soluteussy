export type SaturationState = "unsaturated" | "saturated" | "supersaturated";
export type ExpenseKind = "fixed" | "variable" | "subscription" | "debt";

export interface Category {
  id: string;
  name: string;
  limit: number;
  essential?: boolean;
}

export interface Expense {
  id: string;
  categoryId: string;
  name: string;
  amount: number;
  recurring?: boolean;
  kind?: ExpenseKind;
}

export interface SavingsGoal {
  id: string;
  name: string;
  target: number;
  current: number;
  monthlyContribution: number;
  nucleationBonus?: number;
}

export interface DebtEvent {
  categoryId: string;
  amount: number;
  description: string;
}

export interface BudgetScenario {
  income: number;
  categories: Category[];
  expenses: Expense[];
  savingsGoals: SavingsGoal[];
  debtHistory?: DebtEvent[];
}

export interface CategoryAnalysis {
  category: Category;
  spent: number;
  effectiveLimit: number;
  saturationRatio: number;
  state: SaturationState;
  surplusCapacity: number;
  precipitation: number;
  precipitationProbability: number;
  molality: number;
}

export interface SavingsAnalysis {
  goal: SavingsGoal;
  progressRatio: number;
  monthlyGrowth: number;
  crystallizationRate: number;
  monthsToTarget: number;
  nucleated: boolean;
}

export interface ColligativeDamage {
  smallRecurringCount: number;
  faceValue: number;
  multiplier: number;
  freezingPointDepression: number;
  effectiveIncome: number;
}

export interface BudgetAnalysis {
  income: number;
  totalExpenses: number;
  totalPrecipitation: number;
  surplus: number;
  solventUtilization: number;
  raoultDilution: number;
  bufferCapacity: number;
  categories: CategoryAnalysis[];
  savings: SavingsAnalysis[];
  colligativeDamage: ColligativeDamage;
  alerts: string[];
}

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export function assertNonNegative(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be a finite non-negative number`);
  }
}

export function sumExpenses(expenses: Expense[], categoryId?: string): number {
  return expenses
    .filter((expense) => categoryId === undefined || expense.categoryId === categoryId)
    .reduce((total, expense) => total + expense.amount, 0);
}

export function saturationState(ratio: number): SaturationState {
  if (ratio > 1) return "supersaturated";
  if (ratio >= 0.85) return "saturated";
  return "unsaturated";
}

export function precipitationProbability(ratio: number): number {
  if (ratio <= 1) return 0;
  return clamp(1 - Math.exp(-4 * (ratio - 1)), 0, 0.99);
}

export function calculateMolality(spent: number, income: number): number {
  assertNonNegative(spent, "spent");
  if (income <= 0 || !Number.isFinite(income)) throw new Error("income must be positive");
  return spent / income;
}

export function calculateRaoultDilution(income: number, expenses: Expense[], largeFixedThreshold = 0.12): number {
  if (income <= 0 || !Number.isFinite(income)) throw new Error("income must be positive");
  const largeFixed = expenses
    .filter((expense) => (expense.kind === "fixed" || expense.kind === "debt") && expense.amount / income >= largeFixedThreshold)
    .reduce((total, expense) => total + expense.amount, 0);
  return clamp(largeFixed / income, 0, 0.55);
}

export function effectiveCategoryLimit(category: Category, raoultDilution: number): number {
  assertNonNegative(category.limit, "category limit");
  const protection = category.essential ? 0.5 : 1;
  return Math.max(0, category.limit * (1 - raoultDilution * protection));
}

export function analyzeCategory(category: Category, expenses: Expense[], income: number, raoultDilution: number): CategoryAnalysis {
  const spent = sumExpenses(expenses, category.id);
  const effectiveLimit = effectiveCategoryLimit(category, raoultDilution);
  const saturationRatio = effectiveLimit === 0 ? (spent > 0 ? Infinity : 0) : spent / effectiveLimit;
  const precipitation = Math.max(0, spent - effectiveLimit);
  return {
    category,
    spent,
    effectiveLimit,
    saturationRatio,
    state: saturationState(saturationRatio),
    surplusCapacity: Math.max(0, effectiveLimit - spent),
    precipitation,
    precipitationProbability: precipitationProbability(saturationRatio),
    molality: calculateMolality(spent, income),
  };
}

export function colligativeDamage(income: number, expenses: Expense[], smallExpenseThreshold = 60): ColligativeDamage {
  if (income <= 0 || !Number.isFinite(income)) throw new Error("income must be positive");
  const smallRecurring = expenses.filter((expense) => expense.recurring && expense.amount > 0 && expense.amount <= smallExpenseThreshold);
  const faceValue = smallRecurring.reduce((total, expense) => total + expense.amount, 0);
  const countPressure = Math.min(smallRecurring.length * 0.08, 0.8);
  const multiplier = roundTo(2 + countPressure, 2);
  const freezingPointDepression = roundTo(faceValue * multiplier, 2);
  return {
    smallRecurringCount: smallRecurring.length,
    faceValue,
    multiplier,
    freezingPointDepression,
    effectiveIncome: Math.max(0, income - freezingPointDepression),
  };
}

export function avramiCrystallizationRate(goal: SavingsGoal, monthlySurplus: number): number {
  assertNonNegative(goal.target, "goal target");
  if (goal.target === 0) return 1;
  const currentRatio = clamp(goal.current / goal.target, 0, 1);
  const contribution = Math.max(0, goal.monthlyContribution + Math.max(0, monthlySurplus) * 0.15 + (goal.nucleationBonus ?? 0));
  const k = contribution / goal.target;
  const n = 1.7;
  return clamp(1 - Math.exp(-k * Math.pow(1 + currentRatio, n)), 0, 1);
}

export function analyzeSavingsGoal(goal: SavingsGoal, monthlySurplus: number): SavingsAnalysis {
  [goal.target, goal.current, goal.monthlyContribution, goal.nucleationBonus ?? 0].forEach((value, index) => assertNonNegative(value, `savings value ${index}`));
  const remaining = Math.max(0, goal.target - goal.current);
  const monthlyGrowth = Math.max(0, goal.monthlyContribution + Math.max(0, monthlySurplus) * 0.15 + (goal.nucleationBonus ?? 0));
  return {
    goal,
    progressRatio: goal.target === 0 ? 1 : clamp(goal.current / goal.target, 0, 1),
    monthlyGrowth,
    crystallizationRate: avramiCrystallizationRate(goal, monthlySurplus),
    monthsToTarget: remaining === 0 ? 0 : monthlyGrowth === 0 ? Infinity : Math.ceil(remaining / monthlyGrowth),
    nucleated: monthlyGrowth > 0 || goal.current > 0,
  };
}

export function analyzeBudget(scenario: BudgetScenario): BudgetAnalysis {
  validateScenario(scenario);
  const totalExpenses = sumExpenses(scenario.expenses);
  const raoultDilution = calculateRaoultDilution(scenario.income, scenario.expenses);
  const categories = scenario.categories.map((category) => analyzeCategory(category, scenario.expenses, scenario.income, raoultDilution));
  const totalPrecipitation = categories.reduce((total, category) => total + category.precipitation, 0);
  const colligative = colligativeDamage(scenario.income, scenario.expenses);
  const surplus = scenario.income - totalExpenses;
  const bufferCapacity = calculateBufferCapacity(scenario.income, categories, colligative.freezingPointDepression);
  const savings = scenario.savingsGoals.map((goal) => analyzeSavingsGoal(goal, surplus));
  return {
    income: scenario.income,
    totalExpenses,
    totalPrecipitation,
    surplus,
    solventUtilization: totalExpenses / scenario.income,
    raoultDilution,
    bufferCapacity,
    categories,
    savings,
    colligativeDamage: colligative,
    alerts: buildAlerts(categories, savings, colligative, bufferCapacity),
  };
}

export function calculateBufferCapacity(income: number, categories: CategoryAnalysis[], freezingPointDepression: number): number {
  if (income <= 0 || !Number.isFinite(income)) throw new Error("income must be positive");
  const capacity = categories.reduce((total, category) => total + category.surplusCapacity, 0) - freezingPointDepression;
  return clamp(capacity / income, 0, 1);
}

export function applyScenarioDelta(scenario: BudgetScenario, delta: Partial<{ income: number; dining: number; subscriptions: number; carPayment: number; savingsBoost: number }>): BudgetScenario {
  const expenses = scenario.expenses.map((expense) => ({ ...expense }));
  const categories = scenario.categories.map((category) => ({ ...category }));
  const savingsGoals = scenario.savingsGoals.map((goal) => ({ ...goal }));
  setExpenseAmount(expenses, "dining", delta.dining);
  setExpenseAmount(expenses, "subscriptions", delta.subscriptions);
  setExpenseAmount(expenses, "car", delta.carPayment);
  if (delta.savingsBoost !== undefined) {
    savingsGoals.forEach((goal) => {
      goal.monthlyContribution = Math.max(0, goal.monthlyContribution + delta.savingsBoost!);
    });
  }
  return {
    ...scenario,
    income: delta.income ?? scenario.income,
    categories,
    expenses,
    savingsGoals,
    debtHistory: scenario.debtHistory?.map((event) => ({ ...event })),
  };
}

export function formatMoney(value: number): string {
  if (!Number.isFinite(value)) return "∞";
  return currency.format(value);
}

export function buildAlerts(categories: CategoryAnalysis[], savings: SavingsAnalysis[], damage: ColligativeDamage, bufferCapacity: number): string[] {
  const alerts: string[] = [];
  categories
    .filter((category) => category.state === "supersaturated")
    .forEach((category) => alerts.push(`${category.category.name} beaker is ${Math.round(category.saturationRatio * 100)}% saturated; ${formatMoney(category.precipitation)} may precipitate as debt.`));
  categories
    .filter((category) => category.state === "saturated")
    .forEach((category) => alerts.push(`${category.category.name} is nearing saturation at ${Math.round(category.saturationRatio * 100)}%.`));
  if (damage.smallRecurringCount > 0) {
    alerts.push(`${damage.smallRecurringCount} small recurring solutes (${formatMoney(damage.faceValue)}) depress savings by ${formatMoney(damage.freezingPointDepression)}/month.`);
  }
  if (bufferCapacity < 0.08) alerts.push("Budget buffer capacity is critically low; one new expense can trigger precipitation.");
  const stalled = savings.find((goal) => goal.monthsToTarget === Infinity);
  if (stalled) alerts.push(`${stalled.goal.name} crystal lacks nucleation; assign a contribution to start growth.`);
  return alerts;
}

export function validateScenario(scenario: BudgetScenario): void {
  if (scenario.income <= 0 || !Number.isFinite(scenario.income)) throw new Error("income must be positive");
  const categoryIds = new Set<string>();
  scenario.categories.forEach((category) => {
    if (!category.id.trim()) throw new Error("category id is required");
    if (categoryIds.has(category.id)) throw new Error(`duplicate category id ${category.id}`);
    categoryIds.add(category.id);
    assertNonNegative(category.limit, `${category.name} limit`);
  });
  scenario.expenses.forEach((expense) => {
    if (!categoryIds.has(expense.categoryId)) throw new Error(`expense ${expense.name} references missing category ${expense.categoryId}`);
    assertNonNegative(expense.amount, `${expense.name} amount`);
  });
  scenario.savingsGoals.forEach((goal) => {
    assertNonNegative(goal.target, `${goal.name} target`);
    assertNonNegative(goal.current, `${goal.name} current`);
    assertNonNegative(goal.monthlyContribution, `${goal.name} contribution`);
  });
}

function setExpenseAmount(expenses: Expense[], id: string, amount: number | undefined): void {
  if (amount === undefined) return;
  const expense = expenses.find((candidate) => candidate.id === id);
  if (expense) expense.amount = Math.max(0, amount);
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export const sampleScenario: BudgetScenario = {
  income: 5200,
  categories: [
    { id: "housing", name: "Housing", limit: 1700, essential: true },
    { id: "food", name: "Food", limit: 760, essential: true },
    { id: "transport", name: "Transport", limit: 520, essential: true },
    { id: "fun", name: "Entertainment", limit: 360 },
    { id: "health", name: "Health", limit: 300, essential: true },
    { id: "savings", name: "Savings Solvent", limit: 900 },
  ],
  expenses: [
    { id: "rent", categoryId: "housing", name: "Rent", amount: 1580, recurring: true, kind: "fixed" },
    { id: "groceries", categoryId: "food", name: "Groceries", amount: 610, recurring: true, kind: "variable" },
    { id: "dining", categoryId: "food", name: "Dining out", amount: 185, recurring: false, kind: "variable" },
    { id: "car", categoryId: "transport", name: "Car payment", amount: 360, recurring: true, kind: "fixed" },
    { id: "fuel", categoryId: "transport", name: "Fuel + transit", amount: 210, recurring: true, kind: "variable" },
    { id: "movies", categoryId: "fun", name: "Events + games", amount: 310, recurring: false, kind: "variable" },
    { id: "subscriptions", categoryId: "fun", name: "Small subscriptions", amount: 47, recurring: true, kind: "subscription" },
    { id: "doctor", categoryId: "health", name: "Medication", amount: 110, recurring: true, kind: "fixed" },
    { id: "autoSave", categoryId: "savings", name: "Automatic savings", amount: 450, recurring: true, kind: "fixed" },
  ],
  savingsGoals: [
    { id: "emergency", name: "Emergency fund", target: 12000, current: 4800, monthlyContribution: 350, nucleationBonus: 50 },
    { id: "vacation", name: "Vacation crystal", target: 2400, current: 900, monthlyContribution: 100 },
  ],
  debtHistory: [
    { categoryId: "fun", amount: 140, description: "Concert weekend spilled onto card" },
    { categoryId: "food", amount: 85, description: "Holiday grocery surge" },
  ],
};
