# Solute

Solute is an interactive Vite + TypeScript web app that explains personal budgeting through solution chemistry. Income is the solvent, expenses are solutes, category limits are solubility limits, overspending becomes precipitation/debt, and savings goals crystallize out of surplus.

## Features

- **Beaker dashboard**: each spending category is drawn as a chemistry beaker with saturation colors.
- **Supersaturation alerts**: categories over their effective limits show debt precipitation risk.
- **Savings crystallization tracker**: goals grow as crystals using a simplified Avrami-style growth model.
- **Colligative damage model**: small recurring expenses depress effective savings capacity by an opportunity-cost multiplier.
- **Raoult dilution model**: large fixed expenses reduce effective category limits across the budget.
- **Scenario controls**: adjust income, dining, subscriptions, car payment, and savings nucleation boost to see the budget chemistry update instantly.

## Install

```bash
npm install
```

## Usage

Start a local development server:

```bash
npm run dev
```

Open the Vite URL printed in the terminal. The demo uses built-in sample data so it is useful within 30 seconds: move the scenario sliders and observe beaker saturation, precipitation risk, buffer capacity, and savings crystal growth.

## Architecture

```text
src/solute.ts        Pure TypeScript domain model and sample scenario
src/main.ts          Browser UI rendering and interactive controls
src/style.css        Responsive chemistry-lab visual design
tests/solute.test.ts Vitest coverage for domain behavior
```

### Domain model highlights

- `analyzeBudget(scenario)` is the main pure computation entry point.
- `analyzeCategory(...)` computes spent amount, effective limit, saturation ratio, molality, and precipitation risk.
- `calculateRaoultDilution(...)` models large fixed expenses reducing all other category capacity.
- `colligativeDamage(...)` models small recurring subscriptions depressing savings potential by 2x+ face value.
- `analyzeSavingsGoal(...)` models savings growth with a simplified Avrami crystallization equation.
- `applyScenarioDelta(...)` immutably derives interactive what-if scenarios from the sample budget.

All business logic is framework-free and deterministic so it can be tested independently from the DOM.

## Test and build commands

```bash
npm run check   # TypeScript strict-mode verification
npm test        # Vitest domain test suite
npm run build   # Production Vite build
```

## Data model

A budget scenario contains:

- monthly after-tax `income`
- `categories` with spending limits and optional essential protection
- individual `expenses` with category, amount, recurrence, and kind
- `savingsGoals` with target, current balance, contribution, and optional nucleation bonus
- optional debt history annotations

The app currently uses local sample JSON-like TypeScript data and does not require bank APIs, servers, Python, or persistence.
