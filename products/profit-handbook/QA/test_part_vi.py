"""Independent project/period arithmetic assertions for manuscript chapters 21–27."""
import json
import re
import unittest
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

QA = Path(__file__).resolve().parent
MS = QA.parent / 'Manuscript'
CASES = json.loads((QA / 'case-fixtures.json').read_text(encoding='utf-8'))['cases']


def ratio(numerator, denominator, places='0.1', multiplier=1):
    """Display convention: round half up, keep exact integer dollar operands."""
    return (Decimal(numerator) * multiplier / denominator).quantize(
        Decimal(places), rounding=ROUND_HALF_UP)


def tables(section):
    return [
        [[cell.strip() for cell in line.strip('|').split('|')]
         for line in block.splitlines()][2:]
        for block in re.findall(r'(?m)(?:^\|.*\|\n){3,}', section)
    ]


def dollars(value):
    return int(value.replace('−', '-').replace('$', '').replace(',', ''))


class CaseLedgerTests(unittest.TestCase):
    def test_generate_case_balances(self):
        for row in CASES:
            with self.subTest(case=row['short_name']):
                expected = row['expected']
                est = sum(row['components_estimated'])
                actual = sum(row['components_actual'])
                earned = sum(row['earned_breakdown'])
                billed = sum(row['invoice_breakdown'])
                received = sum(x[0] for x in row['cash'])
                paid = sum(x[1] for x in row['cash'])
                self.assertEqual(paid, actual, 'all four cases pay all direct costs by cutoff')
                balance = 0
                for payment, expense, cash_stated in row['cash']:
                    balance += payment - expense
                    self.assertEqual(balance, cash_stated)
                low = min(0, *[x[2] for x in row['cash']])
                egp, agp = earned - est, earned - actual
                overhead = row['assigned_overhead']
                calculated = dict(estimated_cost=est, actual_cost=actual, variance=actual-est,
                                  earned=earned, billed=billed, received=received,
                                  receivable=billed-received, unbilled=earned-billed,
                                  estimated_gross=egp, actual_gross=agp,
                                  estimated_margin_pct=float(ratio(egp, earned, multiplier=100)),
                                  actual_margin_pct=float(ratio(agp, earned, multiplier=100)),
                                  estimated_allocated_operating=egp-overhead,
                                  actual_allocated_operating=agp-overhead,
                                  cash_low=low, cash_end=balance)
                self.assertEqual(calculated, expected)
                self.assertEqual(agp-balance, earned-received,
                                 'cash excludes overhead and all direct costs were paid')
                self.assertEqual(calculated['receivable'] + calculated['unbilled'], earned-received)

    def test_midjob_intervention(self):
        case = CASES[3]
        mid = case['midjob']
        self.assertEqual(mid['incurred'] + mid['original_to_complete'], mid['original_forecast_total'])
        self.assertEqual(mid['incurred'] + mid['actual_to_complete'], case['expected']['actual_cost'])
        self.assertEqual(case['expected']['earned'] - mid['original_forecast_total'],
                         mid['original_forecast_gross_result'])
        self.assertEqual(case['expected']['actual_gross'] - mid['original_forecast_gross_result'],
                         mid['reduction_in_projected_loss'])

    def test_case_fixtures_match_manuscript_tables(self):
        manuscript = (MS / 'ch25.md').read_text(encoding='utf-8')
        sections = re.split(r'(?m)^## Case [1-4]: ', manuscript)[1:]
        self.assertEqual(len(sections), 4)
        for case, section in zip(CASES, sections):
            with self.subTest(case=case['id']):
                cost, cash = tables(section)
                self.assertEqual([[dollars(x) for x in row[1:]] for row in cash], case['cash'])
                if case['id'] == 1:
                    for table_row, component_key in zip(cost, ['components_estimated', 'components_actual']):
                        self.assertEqual(list(map(dollars, table_row[1:-1])), case[component_key])
                        self.assertEqual(sum(case[component_key]), dollars(table_row[-1]))
                elif case['id'] == 3:
                    body = [[dollars(x) for x in row[1:]] for row in cost]
                    expected_columns = [case[key] for key in ('earned_breakdown', 'components_estimated',
                                                               'components_actual', 'invoice_breakdown')]
                    self.assertEqual(body[:-1], [list(row) for row in zip(*expected_columns)])
                    self.assertEqual(body[-1], [sum(column) for column in expected_columns])
                else:
                    for est, actual, cost_row in zip(case['components_estimated'], case['components_actual'], cost):
                        self.assertEqual(list(map(dollars, cost_row[1:])), [est, actual, actual-est])
                    if case['id'] == 2:
                        expected = case['expected']
                        self.assertEqual(list(map(dollars, cost[-1][1:])),
                                         [expected['estimated_cost'], expected['actual_cost'], expected['variance']])


class DecisionFiguresTests(unittest.TestCase):
    def test_customer_comparison(self):
        book = (MS / 'ch21.md').read_text(encoding='utf-8')
        for _, revenue, direct, service, contribution, rate, hours in tables(book)[0]:
            base = dollars(revenue) - dollars(direct) - dollars(service)
            self.assertEqual(base, dollars(contribution))
            self.assertEqual(ratio(base, dollars(revenue), multiplier=100), Decimal(rate.strip('%')))
            per_hour = ratio(base, dollars(hours), '0.01')
            self.assertIn(f'${per_hour}', book)

    def test_choice_bottleneck(self):
        book = (MS / 'ch22.md').read_text(encoding='utf-8')
        for _, price, cost, contribution, hours, per_hour, _ in tables(book)[0]:
            base = dollars(price) - dollars(cost)
            self.assertEqual(base, dollars(contribution))
            self.assertEqual(ratio(base, dollars(hours), '0.01'), Decimal(per_hour.lstrip('$')))

    def test_repricing_thresholds(self):
        book = (MS / 'ch23.md').read_text(encoding='utf-8')
        for _, jobs, price, revenue, contribution, result in tables(book)[0]:
            n, p = dollars(jobs), dollars(price)
            self.assertEqual(dollars(revenue), n*p)
            self.assertEqual(dollars(contribution), n*(p-300))
            self.assertEqual(dollars(result), n*(p-300)-3000)
        self.assertEqual(Decimal(4500) / 240, Decimal('18.75'))
        self.assertEqual(Decimal(3000) / 240, Decimal('12.5'))

    def test_growth_thresholds(self):
        book = (MS / 'ch24.md').read_text(encoding='utf-8')
        for _, revenue, variable, contribution, fixed, result in tables(book)[0]:
            base = dollars(revenue) - dollars(variable)
            self.assertEqual(base, dollars(contribution))
            self.assertEqual(base - dollars(fixed), dollars(result))
        self.assertEqual(Decimal(23500)/Decimal('0.32'), Decimal('73437.50'))
        self.assertEqual(Decimal(29500)/Decimal('0.32'), Decimal('92187.50'))

    def test_weekly_and_monthly_examples(self):
        self.assertEqual(8200 - 11400, -3200)
        self.assertEqual(8200 + 4000 - 11400, 800)
        self.assertEqual(9200 + 1000 + 6400, 16600)
        self.assertEqual(Decimal(2700) / Decimal('0.75'), Decimal(3600))
        self.assertEqual(3200-2700, 500)
        self.assertEqual(ratio(500, 3200, multiplier=100), Decimal('15.6'))


if __name__ == '__main__':
    unittest.main(verbosity=2)
