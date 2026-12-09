# Batch 13 — Money & budgeting for students: cluster notes

## Built tools (10 of 10 planned — all honestly differentiated)

All in `js/tools-b13-money.js`, all category **utilities** (they are everyday money calculators; the catalogue's "Utilities & Calculators" category already holds `emi-calculator`, `split-bill-calculator` and `savings-goal-calculator`, so the student tools belong beside them — no tool in this cluster belonged in another category).

| # | id | What it does that is new |
|---|----|--------------------------|
| 1 | `pocket-money-budget-planner` | Splits a month's pocket money by the student's own needs/wants/savings % and converts the spendable part into a per-day limit for the days the money must last. No existing tool does percentage allocation + daily limit. |
| 2 | `monthly-expense-splitter` | Rows of Name / Amount paid / share **weight** → weighted shares, net positions, and a greedy **who-pays-whom settlement list** + CSV. |
| 3 | `part-time-income-tax-estimator` | Tax estimator with a **fully user-editable slab table** (see "Tax estimator" below). No slab/cess law is hard-coded. |
| 4 | `scholarship-amount-planner` | Whole-course plan: total fee over all years − scholarship (% of fee) − other yearly aid − savings = gap, expressed per year and as a monthly saving target. |
| 5 | `education-loan-emi-planner` | EMI **with education-loan moratorium** (see overlap notes). |
| 6 | `hostel-fee-split-calculator` | Rent split by **days stayed**; one-time charges (deposit/admission) split **equally**. Two-part allocation. |
| 7 | `mess-bill-splitter` | Food cost split by **meals eaten** (cost per meal derived); fixed mess costs (cook/gas/utensils) split **equally**. Two-part allocation. |
| 8 | `book-cost-sharing-calculator` | Shared textbook: real cost = price − expected resale, split by **days each student kept the book**; price share and resale credit shown separately. |
| 9 | `student-savings-goal-calculator` | **Inverse** of the existing savings tool (see overlap notes): goal + deadline → required monthly saving. |
| 10 | `daily-spending-tracker-sheet-maker` | Generates a dated CSV tracker sheet for a YYYY-MM month: one row per date, per-day limit = budget ÷ days in month, one column per user-named category. |

Every calculator's UI shows the formula, the substitution with the user's own numbers, and the result, plus an assumptions line. All amounts use ₹ with Indian (`en-IN`) digit grouping.

## Overlap review (inspected actual implementations, not just names)

- **`emi-calculator`** (`js/tools-calc.js`, logic `F.emi`): plain EMI/total interest/total payment, repayment starts immediately, no moratorium. → `education-loan-emi-planner` is differentiated **only** by its education-specific structure, which it genuinely has: course period + extra moratorium months, interest either paid monthly or **capitalised** (`balance = P × (1 + r/1200)^M`), EMI computed on the grown balance, total interest across both phases. **Built.**
- **`split-bill-calculator`** (`js/tools-batch2.js`): one bill + tip %, divided **equally**; registered with `null` logic (not even testable). No who-paid tracking, no weights, no settlement. → `monthly-expense-splitter` (weights + paid amounts + settlement), `hostel-fee-split-calculator` (days stayed + equal one-time charges) and `mess-bill-splitter` (meals eaten + equal fixed charges) each have materially specific allocation logic, not a renamed equal split. **All built.**
- **`savings-goal-calculator`** (`js/tools-batch2.js`, `null` logic): inputs goal + monthly saving + return % → outputs **months to reach the goal**. → `student-savings-goal-calculator` runs the **inverse problem**: goal + already saved + return % + a fixed **deadline in months** → outputs the **monthly saving required**. Different inputs, different unknown, different formula (annuity payment vs. log solve). **Built**, and the difference is stated in the tool's UI and catalogue description. Recommendation if the parent prefers zero adjacency: this is the one tool in the cluster that could be dropped with least loss — but functionally it is not a duplicate.
- **`expense-report`** (`js/tools-b3-data.js`): an employee expense **document** generator (report number, department, per-category totals) for claims. → `daily-spending-tracker-sheet-maker` is a forward-looking personal daily-limit sheet generator. Different purpose and output. **Built.**
- **`ratio-split-calculator`** (Maths Lab, `js/tools-b7-fractions.js`): splits a number in a bare ratio a:b — no people, payments, days or meals. Not a substitute for any splitter above.
- **`salary-converter` / `sip-calculator` / `fd-calculator` etc.**: checked; none performs scholarship-gap planning, pocket-money allocation, or tax estimation. No existing income-tax tool exists in the catalogue.

**Flagged overlaps: none requiring a tool to be withheld.** Every planned tool survived the same-function test. No tool was built as a duplicate.

## Unbuildable items

None. All 10 planned tools were buildable to spec, including the tax estimator (below).

## Tax estimator — how the spec was met

- **No hard-coded slabs, rates, cess, rebates or law claims anywhere.** The slab table is a user-editable textarea of `From, To (blank = no limit), Rate %` rows; cess is a user-entered %.
- UI defaults (`0–250000 @ 0%`, `250000–500000 @ 5%`, `500000+ @ 20%`, cess 4%) are labelled in the UI, in the result area's disclaimer line, and here as **"EXAMPLE ONLY — enter the slab table for your financial year/regime; defaults are not a claim about current law."**
- Validation: first slab must start at 0; slabs must join with no gap/overlap; only the last slab may be open-ended; rates 0–100; To > From. Taxable income = max(0, income − deductions); tax is computed slab-by-slab and shown per slab.

## Hard-coded rates / assumptions vs user inputs

Hard-coded (all are structural defaults the user can change in the UI, none is presented as fact about the world):
- Pocket planner default split 50/30/20 % and ₹6,000 / 30 days — labelled in the UI as "only a starting point".
- Tax example slab table + 4% cess default — EXAMPLE ONLY (above).
- Education loan defaults: ₹4,00,000 at 10%, 48-month course, 12-month extra moratorium, 84-month repayment — sample values only; the UI tells the user the sanction letter governs.
- Scholarship defaults: ₹1,00,000/yr, 4 years, 25%, ₹10,000 aid, ₹20,000 saved — sample values.
- Sample rows in every splitter (names/amounts) are worked examples, replaced by the user's own rows.

Assumptions stated in each UI: scholarship % and fee constant across years with yearly renewal; education loan fixed rate, monthly compounding, no processing fee/insurance; hostel deposit refunded in the same equal shares it was split; mess guest meals counted in the host's meal count; book wear spread evenly over days of use; student savings deposited at month-end with a steady return.

User inputs (never assumed): every amount, percentage, period, weight, days-stayed, meals-eaten, days-used, resale value, slab table, cess %, categories, and month.

## Judgement calls

- **Category "utilities" for all 10**, per instructions and catalogue precedent (existing money calculators live there).
- **IDs**: existing-style slugs; the student savings tool is `student-savings-goal-calculator` (prefix, distinct from `savings-goal-calculator`) and the tax tool keeps the plan name as `part-time-income-tax-estimator`.
- **Monthly splitter settlement** is greedy in input order — deterministic, so tests can assert exact transfers; it is not guaranteed to be the mathematically minimum number of transfers in exotic cases, though it is optimal for the common one-creditor/many-debtor shapes.
- **Hostel/mess two-part splits**: the "fixed part split equally" rule is the differentiating logic; both tools let the fixed amount be 0, degrading gracefully to a pure days/meals split.
- **Tracker sheet** leaves "Total spent" / "Left for the day" blank for the user to total in their spreadsheet, rather than emitting spreadsheet formulas (formulas would make the CSV non-portable and untestable as plain values).
- Rounding: all money rounded to 2 decimals (`round2`, EPSILON-corrected, matching Batch 12 style); shares are rounded per person, so a split's rounded shares can differ from the total by a few paise — same convention as existing tools.

## Tests

- `plan-1000/b13-tests-money.txt`: **57 `check(...)` assertions** across 10 blocks (one per built tool), in `tests/smoke.mjs` style (`await logicOf("id")`, `check(...)`, `close()`), covering hand-computed exact cases (verified independently in the harness below), callable-with-defaults behaviour, CSV output strings, and validation errors. Not inserted into `tests/smoke.mjs` (shared file, per instructions).

## Verification run

- `node --check js/tools-b13-money.js` — passes.
- Standalone harness (stubbed `TK`/`window`/`document`, no DOM): exercised all 10 logics; every output matched the hand-computed values used in the tests (e.g. capitalised education-loan balance ₹1,02,010 on ₹1,00,000 @ 12% over 2 months; tax ₹22,500 + ₹900 cess = ₹23,400 on taxable ₹5,50,000 with the example slabs).
- The full test file was also executed against the stub harness with a `check`/`logicOf` shim: **57 passed, 0 failed**.

## Files created (only these)

- `js/tools-b13-money.js`
- `plan-1000/frag-b13-money.json` (10 entries, built tools only)
- `plan-1000/b13-tests-money.txt`
- `plan-1000/b13-notes-money.md` (this file)

No shared files (`tools.json`, `build.mjs`, `tests/smoke.mjs`, `README.md`, `PROGRESS.md`) were edited.
