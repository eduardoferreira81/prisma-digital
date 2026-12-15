from decimal import Decimal as D,ROUND_HALF_UP
from pathlib import Path
import unittest
R=Path(__file__).resolve().parents[1]
def ch(n):return (R/f'Manuscript/ch{n:02}.md').read_text(encoding="utf-8")
def amount(n):return f'${n:,}'
def close(n):return n.quantize(D('.01'),rounding=ROUND_HALF_UP)
class OpeningCases(unittest.TestCase):
    def test_callback_vs_displaced_slot(self):
        values=[3*40+28,360-110]
        self.assertEqual(values,[148,250])
        self.assertTrue(all(amount(v) in ch(1) for v in values))
    def test_advance_and_order(self):
        self.assertEqual(8000-5600,2400)
        self.assertIn('none of that work',ch(2))
        self.assertIn('$2,400',ch(2))
    def test_owner_compensation(self):
        values=[48000/1200,12000/1200,48000/1000,12000/1000]
        self.assertEqual(values,[40,10,48,12])
        self.assertTrue(all(amount(int(v)) in ch(3) for v in values))
    def test_omitted_overhead(self):
        pool=4800+7200/12+600
        self.assertEqual((pool,pool/240,36*(pool-4800)/240),(6000,25,180))
        self.assertTrue(all(amount(v) in ch(4) for v in [6000,25,180]))
    def test_technician_time(self):
        self.assertEqual(26+6+4+4,40)
        self.assertEqual((1560//26,1560//40,1560-26*(1560//40)),(60,39,546))
        self.assertEqual(close(D(1560)/28),D('55.71'))
        self.assertTrue(all(v in ch(5) for v in ('$546','$55.71','$60')))
    def test_rent_buy_threshold_and_table(self):
        fixed=(9000-3000)//3+1200
        self.assertEqual(fixed/(270-70),16)
        for days in [10,16,24]:
            ideal=f'| {days} days | {amount(fixed+70*days)} | {amount(270*days)} |'
            self.assertIn(ideal,ch(6))
    def test_mix_shift(self):
        m1=D('.6')*D('.55')+D('.4')*D('.25')
        m2=D('.4')*D('.55')+D('.6')*D('.25')
        self.assertEqual((m1,m2),(D('.43'),D('.37')))
        self.assertEqual((15000*m1-6000,15000*m2-6000),(450,-450))
        self.assertEqual((close(6000/m1),close(6000/m2)),(D('13953.49'),D('16216.22')))
        self.assertTrue(all(t in ch(7) for t in ['$13,953.49','$16,216.22','$6,450','$5,550']))
if __name__=='__main__': unittest.main(verbosity=2)
