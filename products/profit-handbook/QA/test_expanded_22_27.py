"""Independent model checks against the new 0.2.0 chapter values."""
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
import unittest

MANUSCRIPT = Path(__file__).resolve().parents[1] / "Manuscript"


def chapter(n):
    return (MANUSCRIPT / f"ch{n}.md").read_text(encoding="utf-8")


def table(n, label, count):
    """Extract the actual data rows from the uniquely identified new table."""
    lines = chapter(n).splitlines()
    start, = [i for i, line in enumerate(lines) if line.startswith("|") and label in line]
    return [[x.strip() for x in line.strip("|").split("|")]
            for line in lines[start+2:start+2+count]]


def value(v):
    return D(v.replace("−", "-").replace(",", "").replace("$", "").replace("%", "").replace(" hours", ""))


def q(n, precision=".01"):
    return D(n).quantize(D(precision), rounding=ROUND_HALF_UP)


class ExpandedDecisions(unittest.TestCase):
    def test_ch22_fit_table(self):
        values = [(80, 7_000, 5_800), (44, 2_000, 4_300), (44+28, 2_000+1_000, 4_300+2_000)]
        expected = [(96-12-hours, draw, 9_000-draw-3_000, contribution) for hours, draw, contribution in values]
        rows = table(22, "Additional cash drain at low point", 3)
        self.assertEqual([tuple(map(value, row[1:])) for row in rows], expected)

    def test_ch23_repricing_cohorts(self):
        rows = table(23, "Contribution per eligible quote", 2)
        for row, (sold, price) in zip(rows, [(25,480),(20,540)], strict=True):
            self.assertEqual(tuple(map(value, row[1:])), (40,sold,q(D(sold)/40*100),price-300,q(D(sold*(price-300))/40)))
        loss_of_conversion = (D(25)-20)/40*100
        improvement_per_quote = D((540-300)*20-(480-300)*25)/40
        self.assertEqual((loss_of_conversion,improvement_per_quote), (D("12.5"),D("7.5")))
        wider_contribution = 20*(540-300-20)
        self.assertEqual((wider_contribution,wider_contribution-3000),(4400,1400))
        for fragment in ("12.5 percentage points", "$7.50", "$4,400", "$1,400"):
            self.assertIn(fragment, chapter(23))

    def test_ch24_helper_commitments(self):
        recurring = 80*22+440+300
        first = recurring+240
        rows = table(24, "Incremental first-month result",3)
        expected = [(hours,110*hours,25*hours,85*hours,85*hours-recurring,85*hours-first) for hours in (24,30,36)]
        self.assertEqual([tuple(map(value,row)) for row in rows], expected)
        self.assertEqual((recurring,first,q(D(recurring)/85),q(D(first)/85),first+900),
                         (2500,2740,D("29.41"),D("32.24"),3640))
        for fragment in ("29.41 hours", "32.24 hours", "$3,640"):
            self.assertIn(fragment, chapter(24))

    def test_ch25_case_1_fit_and_cash_counterfactuals(self):
        new_cost = 900+30
        new_gp = 1400-new_cost
        self.assertEqual((new_cost,new_gp,new_gp-(1400-980),400-640,600-640),(930,470,50,-240,-40))
        for fragment in ("$930 and gross profit $470", "$50 better than actual", "from $240 to $40"):
            self.assertIn(fragment, chapter(25))

    def test_ch25_case_2_staging_and_timing(self):
        revised = 29550+300-900-200
        gp = 38000-revised
        first_cash = 8000-(13000-2000)
        later_cash = first_cash+14000-(16550+2000)
        self.assertEqual((revised,gp,gp-(38000-29550),first_cash,later_cash),(28750,9250,800,-3000,-7550))
        for fragment in ("$28,750 and gross profit $9,250", "$800 improvement", "negative $3,000"):
            self.assertIn(fragment, chapter(25))

    def test_ch25_case_3_contribution_and_ledger_stages(self):
        changes = 3200+1800
        planned_gp = changes-(1800+800)
        actual_gp = changes-(2000+900)
        base_variance = 17700-17000
        self.assertEqual((changes,planned_gp,actual_gp,planned_gp-actual_gp+base_variance),
                         (5000,2400,2100,1000))
        billed = 28200+1800
        billed_balance = billed-24000
        receipts_if_paid = 24000+1800
        self.assertEqual((billed,billed_balance,receipts_if_paid,receipts_if_paid-20600,billed-receipts_if_paid),
                         (30000,6000,25800,5200,4200))
        for fragment in ("$2,100 instead of the planned $2,400", "$25,800 and direct project cash $5,200"):
            self.assertIn(fragment, chapter(25))

    def test_ch25_case_4_sunk_vs_remaining(self):
        forecast = 16000+10600
        gp = 24000-forecast
        self.assertEqual((forecast,q(D(gp)/24000*100,".1"),24000-16000,10600-9700), (26600,D("-10.8"),8000,900))
        for fragment in ("negative 10.8%", "only $8,000", "saved $900"):
            self.assertIn(fragment, chapter(25))

    def test_ch26_floor_and_forecast(self):
        rows = table(26, "Distance above or below floor",4)
        cases = [(0,11400),(4000,11400),(0,11400-2500),(4000,11400-2500)]
        self.assertEqual([tuple(map(value,row[1:])) for row in rows],
                         [(cash,pay,8200+cash-pay,8200+cash-pay-1000) for cash,pay in cases])
        gp = 18800-(10200+6400)
        revised = gp-1300
        self.assertEqual((gp,q(D(gp)/18800*100,".1"),revised,q(D(revised)/18800*100,".1")),
                         (2200,D("11.7"),900,D("4.8")))
        for fragment in ("$2,200, about 11.7%", "$900, about 4.8%"):
            self.assertIn(fragment, chapter(26))

    def test_ch27_callback_accounting(self):
        rows = table(27, "Contribution after callback labor",2)
        inputs = [(22,4400,10),(19,4180,6)]
        self.assertEqual([tuple(map(value,row[1:])) for row in rows],
                         [(jobs,total,h,h*50,total-h*50) for jobs,total,h in inputs])
        self.assertEqual((q(D(3900)/22),q(D(3880)/19),3900-3880,10-6),
                         (D("177.27"),D("204.21"),20,4))
        for fragment in ("fell $20", "$177.27 to $204.21"):
            self.assertIn(fragment, chapter(27))


if __name__ == "__main__":
    unittest.main(verbosity=2)
