"""Read actual manuscript figures against separately written Decimal reference arithmetic."""
from decimal import Decimal as D, ROUND_HALF_UP, ROUND_CEILING
from pathlib import Path
import json, re, unittest
base=Path(__file__).resolve().parents[1]
def chap(n): return (base/f'Manuscript/ch{n:02}.md').read_text(encoding="utf-8")
def money(n): return D(n).quantize(D('.01'),rounding=ROUND_HALF_UP)
class CoreFinance(unittest.TestCase):
    def test_ch01_direct_and_owner_labor(self):
        paid=650+360+90+25*40
        self.assertEqual((paid,2400-paid,2400-paid-240),(2100,300,60))
        self.assertEqual(D(2400-paid)/2400,D('.125'))
        for v in ('$2,100','$300','$60','12.5%'): self.assertIn(v,chap(1))
    def test_ch02_statement_and_cash(self):
        self.assertEqual((54000-37800,54000-37800-11500,54000-37800-11500-600-800),(16200,4700,3300))
        self.assertEqual(49000-43000-7000,-1000)
        for v in ('$16,200','$4,700','$3,300','$1,000'): self.assertIn(v,chap(2))
    def test_ch03_overhead(self):
        budget=sum([9600,7200,4800,3600,4800])
        self.assertEqual((budget,D(budget)/12),(30000,2500))
        for v in ('$30,000','$2,500'): self.assertIn(v,chap(3))
    def test_A_markup_and_margin(self):
        p=D(8000)*D('1.25')
        self.assertEqual((p,p-8000,(p-8000)/p),(10000,2000,D('.20')))
        target=(D(8000)/D('.75')).quantize(D('.01'),rounding=ROUND_CEILING)
        self.assertEqual(target,D('10666.67'))
        self.assertGreaterEqual((target-8000)/target,D('.25'))
        self.assertLess((target-D('.01')-8000)/(target-D('.01')),D('.25'))
        for v in ('$8,000','$10,000','$2,000','$10,666.67'): self.assertIn(v,chap(8))
    def test_B_contribution(self):
        r=D(6000)/D('.4')
        self.assertEqual(r,15000)
        self.assertEqual(D(20000)*D('.4')-6000,2000)
        self.assertEqual((D(20000)*D('.4')-6000)/20000,D('.1'))
        for v in ('$15,000','$6,000','$2,000','10%'): self.assertIn(v,chap(7))
    def test_C_variance(self):
        self.assertEqual((20000-14000,20000-17000,17000-14000),(6000,3000,3000))
        self.assertEqual((D(6000)/20000,D(3000)/20000),(D('.30'),D('.15')))
        for v in ('$20,000','$14,000','$17,000','$6,000','$3,000','30%','15%'): self.assertIn(v,chap(15))
    def test_D_cumulative(self):
        a=0; totals=[]
        for f in [4000,-5000,-4000,6000,-5000,10000]: a+=f; totals.append(a)
        self.assertEqual(totals,[4000,-1000,-5000,1000,-4000,6000])
        self.assertEqual((min(totals),a),(-5000,6000))
        for v in ('$4,000','$1,000','$5,000','$6,000'): self.assertIn(v,chap(17))
    def test_E_unbilled(self):
        self.assertEqual((20000+2500,14000+1500,20000+2500-14000-1500,20000-14000-1500),(22500,15500,7000,4500))
        self.assertEqual((2500-0,20000-20000),(2500,0))
        for v in ('$20,000','$14,000','$2,500','$1,500'): self.assertIn(v,chap(12))
    def test_F_recoverable_labor(self):
        self.assertEqual((D(72000)/1800,D(72000)/1500),(40,48))
        self.assertEqual(D(48)/40-1,D('.2'))
        for v in ('$72,000','2,080','1,800','1,500','$40','$48'): self.assertIn(v,chap(5))
    def test_ch09_no_double_count_and_contingency(self):
        direct=40*48+2140+360+580
        model=direct+40*25+400
        self.assertEqual((direct,model,D(model)/D('.8')),(5000,6400,8000))
        self.assertEqual((8000-model,8000-(model-400),8000-(model-400+600)),(1600,2000,1400))
        for v in ('$5,000','$6,400','$8,000','$1,400'): self.assertIn(v,chap(9))
    def test_figures_match_reference_totals(self):
        f={x['id']:x['values'] for x in json.loads((base/'Illustration Briefs/Figure-Register.json').read_text(encoding="utf-8"))}
        self.assertEqual(f['F02'],[54000,16200,4700])
        self.assertEqual(f['F05'],[40,48])
        self.assertEqual(f['F07'],[6000,6000])
        self.assertEqual(f['F08'],[10000,10666.67])
        self.assertEqual(f['F12'],[2500,0,0])
        self.assertEqual(f['F15'],[6000,3000])
        self.assertEqual(f['F17'],[4000,-1000,-5000,1000,-4000,6000])
    def test_markup_appendix_display_rounding(self):
        approx=[10,15,20,25,D(100)/3,40,50,D(200)/3,100]
        targets=['9.09','13.04','16.67','20.00','25.00','28.57','33.33','40.00','50.00']
        self.assertEqual([str(money(D(x)/(100+D(x))*100)) for x in approx], targets)
        doc=(base/'Manuscript/appendices.md').read_text(encoding="utf-8")
        self.assertTrue(all(t+'%' in doc for t in targets))
if __name__=='__main__': unittest.main(verbosity=2)
