"""Read packaged art metadata and check its quantitative payload against the tested ledger."""
import json
from pathlib import Path
import unittest
from PIL import Image

BASE = Path(__file__).resolve().parents[1]
REGISTER = BASE / 'Illustration Briefs/Part-V-VI-Figure-Register.json'
CASES = json.loads((BASE / 'QA/case-fixtures.json').read_text(encoding="utf-8"))['cases']


class CaseArtTest(unittest.TestCase):
    def setUp(self):
        rows = json.loads(REGISTER.read_text(encoding="utf-8"))
        self.figures = {row['id']: row for row in rows}
        self.assertEqual(len(rows), len(self.figures))

    def test_rendered_artwork_metadata_and_resolution(self):
        self.assertEqual(len(self.figures), 9)
        for code, row in self.figures.items():
            with self.subTest(code=code):
                self.assertEqual(int(code[1:3]), row['ch'])
                self.assertTrue(row['title'] and row['caption'] and row['alt'])
                self.assertEqual(len(row['labels']), len(row['values']))
                image = BASE / 'Artwork/Figures' / f'{code}.png'
                with Image.open(image) as im:
                    self.assertEqual(im.size, (1620, 610))
                    self.assertTrue(all(abs(x-300) < 0.1 for x in im.info['dpi']))
                    im.verify()

    def test_graph_aligns_to_cash_ledger_and_cutoff(self):
        self.assertEqual(self.figures['F25-02']['values'], [0] + [r[-1] for r in CASES[1]['cash']])
        rec = CASES[2]['expected']
        self.assertEqual(self.figures['F25-03']['values'], [rec[k] for k in ['received', 'receivable', 'unbilled']])
        midjob = CASES[3]['midjob']
        self.assertEqual(self.figures['F25-04']['values'],
                         [midjob[k] for k in ['incurred', 'original_to_complete', 'actual_to_complete']] +
                         [CASES[3]['expected'][k] for k in ['earned', 'estimated_cost']])

    def test_weekly_figure_scenarios(self):
        start, payment, base, receipt, expected = self.figures['F26-01']['values']
        self.assertEqual(start+payment, base)
        self.assertEqual(base+receipt, expected)


if __name__ == '__main__':
    unittest.main(verbosity=2)
