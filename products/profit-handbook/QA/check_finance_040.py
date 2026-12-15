"""Audit the displayed tables, independently of ebook and XLSX generation."""
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]

def chapter(n):
    return (ROOT / f"Manuscript/ch{n:02}.md").read_text(encoding="utf-8")

def tables(n):
    result = []
    for paragraph in chapter(n).split("\n\n"):
        rows = [s.split("|")[1:-1] for s in paragraph.splitlines()
                if s.lstrip().startswith("|")]
        if rows:
            result.append([[c.strip().strip("*") for c in row] for row in rows[2:]])
    return result

def val(s):
    return D(s.replace("$", "").replace(",", "").replace("−", "-").replace("–", "-").replace("%", ""))

def pct(n, d, arity):
    return (100*n/d).quantize(D(arity), rounding=ROUND_HALF_UP)

def check_ledger(tc, rows, start=0):
    now, receipts, payouts, low = D(start), D(0), D(0), D(start)
    for row in rows:
        ins, outs, ending = map(val, row[1:4])
        now += ins - outs
        receipts += ins
        payouts += outs
        low = min(low, now)
        tc.assertEqual(now, ending, row)
    return receipts, payouts, now, low

class DisplayFinance040(unittest.TestCase):
    def test_ch02_operating_statement(self):
        revenue, cost, gross, margin, overhead, op, interest, pretax, tax, net = (val(r[1]) for r in tables(2)[0])
        self.assertEqual((gross, margin, op, pretax, net), (
            revenue-cost, pct(revenue-cost,revenue,".1"), gross-overhead, op-interest, pretax-tax
        ))
    def test_ch06_equipment_cost_threshold(self):
        storage_and_upkeep = 1200
        fixed = D(9000-3000)/3+storage_and_upkeep
        self.assertEqual(fixed/(270-70),16)
        for row in tables(6)[0]:
            days = val(row[0].split()[0])
            own, rent = map(val,row[1:])
            self.assertEqual((own,rent),(fixed+70*days,270*days))

    def test_ch07_break_even_and_mix(self):
        for row in tables(7)[0]:
            sale, var, contrib, fix, result = map(val,row)
            self.assertEqual((var,contrib,result),(sale*D(".60"),sale-var,contrib-fix),row)
        for row, repeat in zip(tables(7)[1],(D(".60"),D(".40"))):
            ratio, money, result = map(val,row[1:])
            self.assertEqual(ratio,100*(repeat*D(".55")+(1-repeat)*D(".25")),row)
            self.assertEqual((money,result),(ratio*15000/100,money-6000),row)
    def test_ch08_price_discount_and_margin(self):
        for row in tables(8)[2]:
            price, base, result, margin = map(val,row[1:])
            self.assertEqual((result,margin),(price-base,pct(price-base,price,".01")),row)
        self.assertEqual((D(12000)*D(".92"),D(11040)*D(".75")), (11040,8280))
    def test_ch09_resource_sums_and_price(self):
        for col in (1,2):
            vals = [val(r[col]) for r in tables(9)[1]]
            labor,materials,equip,sub,direct,over,cont,base,price,result=vals
            self.assertEqual((direct,base,price,result),(labor+materials+equip+sub,direct+over+cont,base/D(".80"),price-base))
    def test_ch10_probability_and_tail(self):
        ordinary, moderate, major, expected = [[val(x) for x in row[1:]] for row in tables(10)[1]]
        self.assertEqual(sum(r[0] for r in [ordinary,moderate,major]),100)
        for weight, cost, result in [ordinary,moderate,major,expected]:
            self.assertEqual(12500-cost,result)
        self.assertEqual(sum(r[0]*r[1]/100 for r in [ordinary,moderate,major]),expected[1])
        self.assertLess(major[2],0)
    def test_ch12_approved_unbilled_and_unapproved(self):
        signed = [val(r[1]) for r in tables(12)[0]]
        base, agreed, revised, cost, gross, invoiced, cash, unbilled, owing = signed
        self.assertEqual((revised,gross,unbilled,owing),(base+agreed,revised-cost,revised-invoiced,invoiced-cash))
        unapproved = [tuple(map(val,r[1:])) for r in tables(12)[1]]
        self.assertTrue(all(a+b==c for a,b,c in unapproved))
        self.assertEqual(tuple(r[1] for r in unapproved),(0,780,0,0,0,1500))
        self.assertEqual((unapproved[2][2]-unapproved[3][2],unapproved[0][2]-unapproved[1][2]),(6000,6420))
    def test_ch13_ch14_cost_normalization(self):
        rows=[tuple(map(val,r[1:])) for r in tables(13)[0]]
        self.assertEqual(list(map(sum,zip(*rows[:-1]))),list(rows[-1]))
        for planned, actual, diff in rows:
            self.assertEqual(actual-planned,diff)
        self.assertEqual(rows[1],(60*46,67*46,7*46))
        normalized=[tuple(map(val,r[1:])) for r in tables(14)[0]]
        self.assertEqual(list(map(sum,zip(*normalized[:-1]))),list(normalized[-1]))
        self.assertEqual(normalized[-1][0]-normalized[-1][1],300)

    def test_ch15_ch16_west_alder(self):
        rows15 = [[val(x) for x in r[1:]] for r in tables(15)[1]]
        self.assertEqual([a+b for a,b in zip(*rows15[:2])],rows15[-1])
        for signed,budget,incurred,remaining,final,result in rows15:
            self.assertEqual((final,result),(incurred+remaining,signed-final))
        signed,_,incurred,remaining,_,_=rows15[-1]
        for row, delta in zip(tables(16)[0],(3000,1800,2600)):
            inc,left,final,result,margin = map(val,row[1:])
            self.assertEqual((inc,left,final,result,margin), (
                incurred+150, remaining+delta,inc+left,signed-final,pct(signed-final,signed,".1")
            ),row)
    def test_ch17_single_and_parallel(self):
        self.assertEqual(check_ledger(self,tables(17)[0]),(20000,14000,6000,-5000))
        balance,start,floor = 9000,9000,1500
        balances = [start]
        for row in tables(17)[1]:
            a_i,a_o,b_i,b_o,shared,reported=map(val,row[1:])
            balance += a_i-a_o+b_i-b_o-shared
            balances.append(balance)
            self.assertEqual(balance,reported,row)
        self.assertEqual((min(balances),floor-min(balances)),(-2500,4000))
    def test_ch18_delayed_receipts_cost_same(self):
        variants=[[(r[0],r[2],r[1],r[4]) for r in tables(18)[0]],[(r[0],r[3],r[1],r[5]) for r in tables(18)[0]]]
        self.assertEqual([check_ledger(self,r) for r in variants],
                         [(26000,18500,7500,-6000),(26000,18500,7500,-10500)])
    def test_ch19_unallocated_cash_not_counted_twice(self):
        rows=[[val(x) for x in r[1:]] for r in tables(19)[0]]
        self.assertEqual(list(map(sum,zip(*rows[:-1]))),rows[-1])
        for billed,credit,applied,open_amt in rows:
            self.assertEqual(open_amt,billed-credit-applied)
        self.assertEqual((4100-rows[-1][2],rows[-1][3]-(4100-rows[-1][2])),(700,1200))
    def test_ch20_reserve_segregation(self):
        base=stress=D(12000)
        for r in tables(20)[0]:
            received,slow,shared,expected1,expected2=map(val,r[1:])
            base+=received-shared
            stress+=slow-shared
            self.assertEqual((base,stress),(expected1,expected2))
        self.assertEqual((base,stress),(10500,6500))
    def test_ch21_attributable_cost_customer(self):
        for row in tables(21)[0]:
            rev,direct,handling,contrib,ratio,hours=map(val,row[1:])
            self.assertEqual((contrib,ratio),(rev-direct-handling,pct(contrib,rev,".1")))
            self.assertGreater(hours,0)
        old,expected,partial = [list(map(val,r[1:])) for r in tables(21)[1]]
        for ret,cost,handling,contrib,hours in [old,expected,partial]:
            self.assertEqual(contrib,ret-cost-handling)
        self.assertEqual((old[2]-expected[2],old[2]-partial[2]),(900,450))
    def test_ch22_bottleneck_and_cash_floor(self):
        first = tables(22)[0]
        for r in first:
            price,cost,contrib,hours,per_hour,draw = map(val,r[1:])
            self.assertEqual((contrib,per_hour),(price-cost,(contrib/hours).quantize(D(".01"),rounding=ROUND_HALF_UP)))
        upgrade,visits = [list(map(val,r[1:])) for r in first]
        for r,scenario in zip(tables(22)[1],(upgrade,visits,visits)):
            unused,draw,headroom,contrib = map(val,r[1:])
            add_on = r[0].startswith("Three visits plus")
            self.assertEqual((unused,draw,headroom,contrib), (
                96-12-scenario[3]-(28 if add_on else 0), scenario[5]+(1000 if add_on else 0),
                9000-draw-3000,scenario[2]+(2000 if add_on else 0)
            ))

    def test_ch23_volume_price_and_cohort(self):
        for r in tables(23)[0]:
            qty,price,revenue,contrib,result=map(val,r[1:])
            self.assertEqual((revenue,contrib,result),(qty*price,qty*(price-300),contrib-3000))
        for r in tables(23)[1]:
            quotes,completed,share,per_job,per_quote=map(val,r[1:])
            self.assertEqual((share,per_quote),(pct(completed,quotes,".1"),per_job*completed/quotes))
    def test_ch24_helper_and_staffing(self):
        for r in tables(24)[0]:
            revenue,var_cost,contrib,fixed,result=map(val,r[1:])
            self.assertEqual((contrib,result),(revenue-var_cost,contrib-fixed))
        for r in tables(24)[1]:
            hours=val(r[0].split()[0]); rev,cost,contrib,recur,first=map(val,r[1:])
            self.assertEqual((rev,cost,contrib,recur,first),(110*hours,25*hours,rev-cost,contrib-2500,contrib-2740))
    def test_ch25_four_independent_tables(self):
        ts = tables(25)
        ledgers = [(1400,980,420,-240),(34000,29550,4450,-7550),
                   (24000,20600,3400,-5000),(24000,25700,-1700,-10000)]
        for idx, ref in enumerate(ledgers):
            self.assertEqual(check_ledger(self,ts[idx*2+1]),ref)
        for est, actual in [tuple(map(val,r[1:3])) for r in ts[2][:-1]+ts[6][:-1]]:
            self.assertGreater(est,0)
            self.assertGreater(actual,0)
        for idx in [2,4,6]:
            rows = [tuple(map(val,r[1:])) for r in ts[idx]]
            self.assertEqual(tuple(map(sum,zip(*rows[:-1]))),rows[-1])
            if idx in (2,6):
                for est,actual,variance in rows: self.assertEqual(actual-est,variance)
        for row in ts[0]:
            labor,materials,transport,direct=map(val,row[1:])
            self.assertEqual(direct,labor+materials+transport)
        earned,estimated,actual,billed = map(val,ts[4][-1][1:])
        self.assertEqual((earned-actual,earned-estimated,earned-billed,billed-ledgers[2][0]),(9400,10400,1800,4200))
    def test_ch26_liquidity_and_ch27_cohort(self):
        for row in tables(26)[0]:
            incoming,outgoing,balance,spare=map(val,row[1:])
            self.assertEqual((balance,spare),(8200+incoming-outgoing,balance-1000))
        for row in tables(27)[0]:
            count,contrib,hours,rework,net=map(val,row[1:])
            self.assertEqual((rework,net),(hours*50,contrib-rework))
            self.assertGreater(count,0)
    def test_validity_zero_negative_and_extreme(self):
        def projected(signed, cost):
            return (signed-cost)/signed if signed>0 else None
        self.assertIsNone(projected(D(0),D(300)))
        self.assertIsNone(projected(D(-1),D(300)))
        self.assertEqual(projected(D(100),D(220)),D("-1.20"))
        self.assertEqual(projected(D("0.01"),D(5)),D(-499))
        self.assertEqual(projected(D("1000000000"),D("0.01")),D("0.99999999999"))
    def test_narrative_and_fiction_markers(self):
        self.assertIn("Maya Ortiz",chapter(2))
        self.assertIn("Alder Line Remodeling",chapter(2))
        self.assertIn("Ben Carter",chapter(11))
        self.assertIn("Cedar Run Home Repair",chapter(11))
        self.assertIn("Denise Shaw",chapter(5))
        self.assertIn("Rivet Electric",chapter(5))
        for n in (15,16):
            self.assertIn("West Alder",chapter(n))
            self.assertIn("vanity",chapter(n))
        self.assertIn("fictional",(ROOT/"Manuscript/front.md").read_text(encoding="utf-8").lower())
        for identity in ("Cedar Run Home Repair","Rivet Electric","Alder Line"):
            self.assertIn(identity,chapter(25))

if __name__ == "__main__":
    unittest.main(verbosity=2)
