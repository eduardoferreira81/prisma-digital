"""Reconcile new manuscript tables from chapters 15–21, without using workbook formulas."""
from decimal import Decimal, ROUND_HALF_UP
from itertools import accumulate
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1] / "Manuscript"


def prose(chapter):
    return (ROOT / f"ch{chapter:02}.md").read_text(encoding="utf-8")


def table(chapter, start):
    """Find a particular literal first-column header and read its contiguous body."""
    lines = prose(chapter).splitlines()
    at = next(i for i, line in enumerate(lines) if line.startswith(f"| {start} |"))
    rows = []
    for line in lines[at + 2:]:
        if not line.startswith("|"):
            break
        rows.append(tuple(c.strip() for c in line.strip().strip("|").split("|")))
    return rows


def money(value):
    return int(value.replace("$", "").replace(",", ""))


def pct(value, denominator):
    return (Decimal(value) * 100 / denominator).quantize(Decimal(".1"), rounding=ROUND_HALF_UP)


def cols(row):
    return tuple(money(item) for item in row[1:])


def running(start, differences):
    return list(accumulate(differences, initial=start))[1:]


class EditorialFinance(unittest.TestCase):
    def test_distinct_price_cost_and_scope_versions(self):
        old, change, group = [cols(row) for row in table(15, "West Alder scope")]
        for price, budget, incurred, remaining, final, profit in (old, change, group):
            self.assertEqual(incurred + remaining, final)
            self.assertEqual(price - final, profit)
        self.assertEqual(group, tuple(a + b for a, b in zip(old, change)))
        self.assertEqual(group[0] - group[1] - group[5], 7100)
        self.assertEqual(old[4] - old[1], 6900)
        self.assertEqual(change[4] - change[1], 200)

    def test_accrual_invoice_replaces_prior_forecast(self):
        prior = cols(table(15, "West Alder scope")[-1])
        alert, *_ = table(16, "West Alder decision")
        incurred, remaining, *_ = cols(alert[:-1])
        self.assertEqual(incurred, prior[2] + 1750 - 1600)
        self.assertEqual(remaining, prior[3] + 3000)

    def test_negative_margin_scenarios_and_tradeoffs(self):
        scenarios = table(16, "West Alder decision")
        _, signed_revenue, *_ = table(15, "West Alder scope")[-1]
        price = money(signed_revenue)
        rem = []
        for label, incurred, remaining, final, profit, margin in scenarios:
            inc, etc, eac, gross = map(money, (incurred, remaining, final, profit))
            self.assertEqual(inc + etc, eac)
            self.assertEqual(price - eac, gross)
            self.assertEqual(pct(gross, price), Decimal(margin.rstrip("%")))
            rem.append(etc)
        self.assertEqual(rem[0] - rem[1], 2 * 950 - 700)
        self.assertEqual(rem[0] - rem[2], 2600 - 2200)
        self.assertLess(money(scenarios[1][-2]), 0)

    def test_two_jobs_have_positive_economics_and_negative_timing(self):
        source = [cols(row) for row in table(17, "Week | A receipts")]
        a, ac, b, bc, s, observed = map(list, zip(*source))
        self.assertEqual((sum(a) - sum(ac), sum(b) - sum(bc)), (4000, 2000))
        self.assertEqual(running(9000, [r-c+u-v-w for r,c,u,v,w in zip(a,ac,b,bc,s)]), observed)
        self.assertEqual(0 - min(observed), 2500)
        self.assertEqual(1500 - min(observed), 4000)
        net_a = [r-c for r,c in zip(a,ac)] + [0]
        lag_b = [0] + [r-c for r,c in zip(b,bc)]
        self.assertEqual(running(9000, [x + y - 1000 for x,y in zip(net_a,lag_b)]), [5000, -500, 1500, 7000, 10000])
        self.assertIn("$7,000, and $10,000", prose(17))
        self.assertEqual(9000 + 14000 + 4000 - 12000, 15000)

    def test_delayed_milestone_moves_cash_not_gross_profit(self):
        payments, base, delayed, base_out, delay_out = map(list, zip(*(cols(row) for row in table(18, "Kitchen week"))))
        self.assertEqual(running(0, [r-c for r,c in zip(base,payments)]), base_out)
        self.assertEqual(running(0, [r-c for r,c in zip(delayed,payments)]), delay_out)
        self.assertEqual((min(base_out), min(delay_out)), (-6000, -10500))
        self.assertEqual(sum(base), sum(delayed))
        self.assertEqual(sum(base) - sum(payments), 7500)
        self.assertEqual(-min(delay_out) - 8000, 2500)

    def test_unapplied_receipt_reconciles_only_once(self):
        *entries, totals = [cols(row) for row in table(19, "Cedar Run invoice")]
        self.assertEqual(totals, tuple(map(sum, zip(*entries))))
        self.assertEqual(totals, (5500, 200, 3400, 1900))
        for invoice, credit, applied, opened in entries:
            self.assertEqual(invoice-credit-applied, opened)
        bank = 4100
        unmatched = bank-totals[2]
        self.assertEqual(unmatched, 700)
        self.assertEqual(totals[-1]-unmatched, 1200)
        self.assertEqual(entries[-1][-1]-unmatched, 600)

    def test_operating_floor_is_not_vehicle_reserve(self):
        base, stress, paid, base_bal, stress_bal = map(list, zip(*(cols(row) for row in table(20, "Rivet week"))))
        self.assertEqual(running(12000, [r-c for r,c in zip(base,paid)]), base_bal)
        self.assertEqual(running(12000, [r-c for r,c in zip(stress,paid)]), stress_bal)
        self.assertEqual(sum(base)-sum(stress), 4000)
        self.assertEqual(3500-min(stress_bal), 2000)
        self.assertEqual(stress_bal[2]+2400-1200, 2700)

    def test_account_contribution_and_displacement(self):
        old, new, partial = [cols(row) for row in table(21, "Same-volume Bay Street comparison")]
        for r, c, s, cur, hours in (old, new, partial):
            self.assertEqual(r-c-s, cur)
            self.assertEqual(hours, 240)
        self.assertEqual(new[3]-old[3], 900)
        self.assertEqual(partial[3]-old[3], 450)
        self.assertEqual((Decimal(new[3])/new[-1]).quantize(Decimal(".01"), rounding=ROUND_HALF_UP), Decimal("20.42"))
        self.assertGreater(35 * 45, new[3]-old[3])


if __name__ == "__main__":
    unittest.main(verbosity=2)
