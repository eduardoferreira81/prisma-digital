"""Check numerical examples in manuscript chapters 11 through 20.

Run: python3 QA/test_parts_iii_iv.py
These checks are independent of the worksheets/visual generation. They check
published text/table fixtures plus secondary standalone illustrative examples.
"""
from decimal import Decimal
from itertools import accumulate
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1] / "Manuscript"


def chapter(n):
    return (ROOT / f"ch{n:02}.md").read_text(encoding="utf-8")


def money(value):
    return int(value.strip().replace("$", "").replace(",", ""))


def money_table(n, header):
    """Only collect rows of the original fixture, not new adjacent cases."""
    lines = chapter(n).splitlines()
    start = next(i for i, line in enumerate(lines) if line.startswith(f"| {header} |"))
    rows = []
    for line in lines[start + 2:]:
        if not line.startswith("|"):
            break
        rows.append([money(cell) for cell in line.split("|")[2:-1]])
    return rows


class Cases(unittest.TestCase):
    def test_ch11_courtesy_cost_and_margin(self):
        cost = 8 + Decimal("0.75") * 48
        self.assertEqual(cost, 44)
        self.assertEqual((320 - 200) / 320, 0.375)
        self.assertEqual((Decimal(320) - 200 - cost) / 320, Decimal("0.2375"))
        self.assertIn("13.75 percentage-point", chapter(11))

    def test_ch12_cost_and_billing_stages(self):
        (base, change, revised, cost, gross, billed, cash, unbilled, open_balance) = (
            row[0] for row in money_table(12, "At cutoff")
        )
        self.assertEqual((base, change, cost, billed, cash), (20000, 2500, 15500, 20000, 20000))
        self.assertEqual(revised, base + change)
        self.assertEqual(cost, 14000 + 1500)
        self.assertEqual(gross, revised - cost)
        self.assertEqual(unbilled, revised - billed)
        self.assertEqual(open_balance, billed - cash)
        self.assertIn("$4,500", chapter(12))
        self.assertEqual(base - cost, 4500)

    def test_ch13_rework_and_small_sample(self):
        self.assertEqual(240 + 6 * 48 + 35, 563)
        self.assertEqual(sum([50, 0, 45]) - sum([0, 25, 0]), 70)
        self.assertEqual(70 - 8 * 3, 46)

    def test_ch14_scope_normalization_and_handoff(self):
        self.assertEqual(4000 + 10 * 48 + 270, 4750)
        self.assertEqual(7800 - 4000, 3800)
        self.assertEqual(600 + 4 * 48, 792)

    def test_ch15_actual_variance(self):
        *details, (estimated, actual, variance) = money_table(15, "Direct cost")
        for planned, spent, change in details:
            self.assertEqual(change, spent - planned)
        self.assertEqual(tuple(map(sum, zip(*details))), (estimated, actual, variance))
        self.assertEqual((estimated, actual, variance), (14000, 17000, 3000))
        self.assertEqual(((20000 - estimated) / 20000, (20000 - actual) / 20000), (.30, .15))
        self.assertEqual((150 - 120) * 50 + 150 * (52 - 50), 1800)

    def test_ch16_forecast_and_sensitivity(self):
        final = 13200 + 8 * 1000 + 1800 + 2800
        self.assertEqual(final, 25800)
        self.assertEqual((24000 - final) / 24000, -.075)
        self.assertEqual(24000 - (final - 2000), 200)
        self.assertEqual(24000 - (final + 2000), -3800)
        self.assertEqual(round(13200 / 17000 * 100, 1), 77.6)

    def test_ch17_direct_cash_trace(self):
        rows = money_table(17, "Week")
        receipts, paid, manuscript_balances = zip(*rows)
        self.assertEqual(tuple(accumulate(a - b for a, b in zip(receipts, paid))), manuscript_balances)
        self.assertEqual((sum(receipts), sum(paid), min(manuscript_balances)), (20000, 14000, -5000))
        self.assertEqual(sum(receipts) - sum(paid), 6000)
        shifted = (4000, 0, 0, 0, 0, 16000)
        self.assertEqual(min(accumulate(a - b for a, b in zip(shifted, paid))), -10000)

    def test_ch18_milestone_timing(self):
        self.assertEqual(sum([3000, 9000, 12000, 6000]), 30000)
        self.assertEqual(3000 - 14000, -11000)
        self.assertEqual(3000 + 9000 - 14000, -2000)
        self.assertEqual(3000 - 7000, -4000)

    def test_ch19_credits_and_partials(self):
        open_balance = 6500 - 2500 - 300
        self.assertEqual(open_balance, 3700)
        self.assertEqual(open_balance - 500, 3200)

    def test_ch20_reserve_low_point(self):
        self.assertEqual((1200 - 300) / 6, 150)
        self.assertEqual(1200 - (300 + 150 * 5), 150)
        cash = list(accumulate([-6000, -2500, 4000, 2500]))
        self.assertEqual((cash[-1], min(cash)), (-2000, -8500))
        self.assertEqual(-min(cash) + 3000, 11500)


if __name__ == "__main__":
    unittest.main(verbosity=2)
