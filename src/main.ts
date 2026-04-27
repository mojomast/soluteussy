import "./style.css";
import {
  analyzeBudget,
  applyScenarioDelta,
  formatMoney,
  sampleScenario,
  type BudgetAnalysis,
  type BudgetScenario,
  type CategoryAnalysis,
  type SavingsAnalysis,
} from "./solute";

const appElement = document.querySelector<HTMLDivElement>("#app");

if (!appElement) {
  throw new Error("#app root element not found");
}

const app: HTMLDivElement = appElement;

interface ControlConfig {
  key: "income" | "dining" | "subscriptions" | "carPayment" | "savingsBoost";
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  suffix?: string;
}

const initialControls: ControlConfig[] = [
  { key: "income", label: "Monthly solvent income", min: 3500, max: 8000, step: 100, value: sampleScenario.income },
  { key: "dining", label: "Dining solute", min: 0, max: 700, step: 25, value: 185 },
  { key: "subscriptions", label: "Tiny subscription ions", min: 0, max: 180, step: 5, value: 47 },
  { key: "carPayment", label: "Car payment diluter", min: 0, max: 950, step: 25, value: 360 },
  { key: "savingsBoost", label: "Savings nucleation boost", min: 0, max: 400, step: 25, value: 0, suffix: "/goal" },
];

let controlValues = Object.fromEntries(initialControls.map((control) => [control.key, control.value])) as Record<ControlConfig["key"], number>;

function currentScenario(): BudgetScenario {
  return applyScenarioDelta(sampleScenario, controlValues);
}

function render(): void {
  const analysis = analyzeBudget(currentScenario());
  app.innerHTML = `
    <header class="hero">
      <div>
        <p class="eyebrow">Solution chemistry budget lab</p>
        <h1>Solute</h1>
        <p class="lede">Income is the solvent. Expenses dissolve until each category beaker saturates. Excess precipitates as debt while surplus crystallizes into savings.</p>
      </div>
      <div class="hero-card">
        <span>Buffer capacity</span>
        <strong>${Math.round(analysis.bufferCapacity * 100)}%</strong>
        <small>${analysis.bufferCapacity < 0.08 ? "critical" : analysis.bufferCapacity < 0.18 ? "thin" : "stable"} reserve chemistry</small>
      </div>
    </header>
    <main>
      ${renderControls()}
      ${renderSummary(analysis)}
      <section class="panel">
        <div class="section-title"><h2>Beaker dashboard</h2><p>Color tracks saturation: blue unsaturated, amber saturated, red supersaturated.</p></div>
        <div class="beaker-grid">${analysis.categories.map(renderBeaker).join("")}</div>
      </section>
      <section class="two-column">
        ${renderCrystals(analysis.savings)}
        ${renderChemistry(analysis)}
      </section>
      <section class="panel">
        <div class="section-title"><h2>Supersaturation alerts</h2><p>Predictive warnings from the solubility engine.</p></div>
        <ul class="alerts">${analysis.alerts.map((alert) => `<li>${escapeHtml(alert)}</li>`).join("")}</ul>
      </section>
    </main>
  `;
  bindControls();
}

function renderControls(): string {
  return `
    <section class="panel controls">
      <div class="section-title"><h2>Scenario controls</h2><p>Adjust the chemistry and watch precipitation, dilution, and crystals respond.</p></div>
      <div class="control-grid">
        ${initialControls
          .map((control) => {
            const value = controlValues[control.key];
            return `<label class="control"><span>${control.label}</span><input data-key="${control.key}" type="range" min="${control.min}" max="${control.max}" step="${control.step}" value="${value}"><b>${formatMoney(value)}${control.suffix ?? ""}</b></label>`;
          })
          .join("")}
      </div>
    </section>
  `;
}

function renderSummary(analysis: BudgetAnalysis): string {
  return `
    <section class="stats">
      <article><span>Solvent income</span><strong>${formatMoney(analysis.income)}</strong></article>
      <article><span>Total solutes</span><strong>${formatMoney(analysis.totalExpenses)}</strong></article>
      <article><span>Precipitated debt risk</span><strong>${formatMoney(analysis.totalPrecipitation)}</strong></article>
      <article><span>Raoult dilution</span><strong>${Math.round(analysis.raoultDilution * 100)}%</strong></article>
      <article><span>Solvent utilization</span><strong>${Math.round(analysis.solventUtilization * 100)}%</strong></article>
    </section>
  `;
}

function renderBeaker(category: CategoryAnalysis): string {
  const fill = Math.min(122, Math.max(4, category.saturationRatio * 110));
  const y = 132 - fill;
  const colorClass = category.state;
  const crystals = category.precipitation > 0 ? `<g class="debt-crystals"><polygon points="40,138 52,118 64,138"/><polygon points="76,140 88,116 102,140"/></g>` : "";
  return `
    <article class="beaker ${colorClass}">
      <svg viewBox="0 0 140 160" role="img" aria-label="${escapeHtml(category.category.name)} beaker">
        <path class="glass" d="M35 15h70M45 15v110c0 17 11 25 25 25s25-8 25-25V15"/>
        <rect class="liquid" x="46" y="${y}" width="48" height="${fill}" rx="8"/>
        <line class="limit" x1="42" x2="98" y1="22" y2="22"/>
        ${crystals}
      </svg>
      <h3>${escapeHtml(category.category.name)}</h3>
      <p>${formatMoney(category.spent)} / ${formatMoney(category.effectiveLimit)}</p>
      <strong>${Math.round(category.saturationRatio * 100)}%</strong>
      <small>Molality ${category.molality.toFixed(2)} · ${Math.round(category.precipitationProbability * 100)}% precipitation</small>
    </article>
  `;
}

function renderCrystals(savings: SavingsAnalysis[]): string {
  return `
    <section class="panel">
      <div class="section-title"><h2>Crystallization tracker</h2><p>Simplified Avrami growth turns surplus into solid goals.</p></div>
      <div class="crystal-list">
        ${savings
          .map((item) => {
            const height = Math.max(12, item.progressRatio * 100);
            return `<article class="crystal-card"><div class="crystal" style="--height:${height}%"><span></span></div><div><h3>${escapeHtml(item.goal.name)}</h3><p>${Math.round(item.progressRatio * 100)}% formed · ${formatMoney(item.monthlyGrowth)}/mo</p><small>${item.monthsToTarget === Infinity ? "Needs nucleation" : `${item.monthsToTarget} months to target`} · rate ${(item.crystallizationRate * 100).toFixed(1)}%</small></div></article>`;
          })
          .join("")}
      </div>
    </section>
  `;
}

function renderChemistry(analysis: BudgetAnalysis): string {
  return `
    <section class="panel chemistry">
      <div class="section-title"><h2>Colligative damage</h2><p>Small recurring charges lower the savings freezing point by opportunity cost.</p></div>
      <div class="damage-meter"><div style="width:${Math.min(100, analysis.colligativeDamage.freezingPointDepression / 8)}%"></div></div>
      <p><strong>${analysis.colligativeDamage.smallRecurringCount}</strong> small subscriptions total ${formatMoney(analysis.colligativeDamage.faceValue)} and depress savings by <strong>${formatMoney(analysis.colligativeDamage.freezingPointDepression)}</strong>.</p>
      <p>Effective solvent after damage: <strong>${formatMoney(analysis.colligativeDamage.effectiveIncome)}</strong></p>
      <div class="buffer"><span>Buffer capacity</span><b>${Math.round(analysis.bufferCapacity * 100)}%</b></div>
    </section>
  `;
}

function bindControls(): void {
  document.querySelectorAll<HTMLInputElement>("input[type='range']").forEach((input) => {
    input.addEventListener("input", () => {
      const key = input.dataset.key as ControlConfig["key"];
      controlValues = { ...controlValues, [key]: Number(input.value) };
      render();
    });
  });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[char] ?? char);
}

render();
