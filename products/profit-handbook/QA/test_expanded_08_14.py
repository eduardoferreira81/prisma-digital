"""Independent arithmetic checks against the actual added manuscript tables and prose."""
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
import re
import unittest

M = Path(__file__).resolve().parents[1] / "Manuscript"

def text(chapter):
    return (M / f"ch{chapter:02}.md").read_text(encoding="utf-8")

def table(chapter, first_column):
    """Find the intended table by its exact first header, without assuming table order."""
    blocks = re.findall(r"(?m)(?:^\|[^\n]+\|[ \t]*$\n?)+", text(chapter))
    hits = [
        [tuple(s.strip() for s in line.strip().strip("|").split("|"))
         for line in block.splitlines()]
        for block in blocks
        if block.split("|", 2)[1].strip() == first_column
    ]
    if len(hits) != 1:
        raise AssertionError(f"Expected one table: {chapter}, {first_column!r}; found {len(hits)}")
    return {r[0]: r[1:] for r in hits[0][2:]}

def amount(value):
    return D(value.replace("$", "").replace(",", "").replace("−", "-").replace("%", ""))

def rows(chapter, first_column):
    return {key: tuple(amount(v) for v in cols)
            for key, cols in table(chapter, first_column).items()}

def pct(numerator, denominator):
    return (D(100) * numerator / denominator).quantize(D(".01"), rounding=ROUND_HALF_UP)

class ExpandedExecutionExamples(unittest.TestCase):
    def test_discount_decisions(self):
        r = rows(8, "Alternative for the same booking window")
        self.assertEqual(len(r), 3)
        for price, cost, profit, margin in r.values():
            self.assertEqual(profit, price-cost)
            self.assertEqual(margin, pct(profit, price))
        p1, c1, m1, _ = r["Full scope as quoted"]
        p2, c2, m2, _ = r["Full scope at requested price"]
        p3, c3, _, _ = r["Narrower offer at requested price"]
        self.assertEqual((p1-p2,c1,c2,p2,p3,c1-c3), (960,9000,9000,11040,11040,810))
        self.assertEqual(pct(m1-m2,m1), D(32))
        target_cap = p2*D(".75")
        self.assertEqual((target_cap,c1-target_cap), (8280,720))
        self.assertIn("32%",text(8))
        self.assertIn("$720",text(8))

    def test_service_mix_uses_weighted_margin_and_owner_hours(self):
        a,b=D(1500)-1050,D(5000)-4000
        merged=pct(a+b,6500)
        self.assertEqual((a,b,merged), (450,1000,D("22.31")))
        self.assertIn("$56.25", text(8))
        self.assertIn("$66.67", text(8))
        self.assertEqual((a/8).quantize(D(".01")), D("56.25"))
        self.assertEqual((b/15).quantize(D(".01")), D("66.67"))
        self.assertIn("22.31%",text(8))

    def test_two_estimate_paths_reconcile(self):
        r=rows(9,"Line")
        for i,hours in enumerate((40,46)):
            self.assertEqual(r["Direct labor"][i], hours*48)
            self.assertEqual(r["Overhead recovery"][i], hours*25)
            self.assertEqual(r["Total direct costs"][i],sum(r[key][i] for key in
                ("Direct labor","Materials and delivery","Equipment and disposal","Subcontract finish work")))
            self.assertEqual(r["Pricing cost base"][i],sum(r[key][i] for key in
                ("Total direct costs","Overhead recovery","Contingency")))
            self.assertEqual(r["Selling price"][i],r["Pricing cost base"][i]/D(".80"))
            self.assertEqual(r["Planned result after all estimated costs"][i],
                r["Selling price"][i]-r["Pricing cost base"][i])
        self.assertEqual(r["Pricing cost base"][1]-r["Pricing cost base"][0],688)
        self.assertEqual(r["Selling price"][1]-r["Selling price"][0],860)
        self.assertEqual(pct(8000-r["Pricing cost base"][1],8000),D("11.40"))
        self.assertIn("11.40%",text(9))

    def test_uncertainty_modeled_separately_from_price_and_inspection(self):
        r=rows(10,"Concealed condition scenario")
        w=[v for k,v in r.items() if k!="Weighted model, not a promise"]
        self.assertEqual(len(w),3)
        self.assertEqual(sum(v[0] for v in w),100)
        self.assertTrue(all(price_result==12500-cost for _,cost,price_result in w))
        expected_cost=sum(weight*cost/100 for weight,cost,_ in w)
        expected_result=sum(weight*result/100 for weight,_,result in w)
        self.assertEqual((D(100),expected_cost,expected_result),r["Weighted model, not a promise"])
        self.assertEqual((expected_cost,expected_result,min(v[2] for v in w)-280),(10610,1890,-1180))
        stressed=sum(D(x)*v[1]/100 for x,v in zip((50,30,20),w))
        self.assertEqual((stressed,12500-stressed,12500*D(".85")-expected_cost),(10970,1530,15))
        for v in ("$10,625","$10,970","$1,530"):
            self.assertIn(v,text(10))

    def test_disruption_keeps_foregone_contribution_out_of_job_ledger(self):
        r=rows(11,"Implication of accepting the extra onsite")
        self.assertEqual(r["Labor and parts charged to the job ledger"],(D(90)/60*42+24,)*2)
        self.assertEqual(r["Foregone contribution from paid slot"],(160-70,0))
        self.assertEqual(r["Additional travel cost of rescheduling"],(0,18))
        self.assertEqual(r["Incremental economic comparison"],
            tuple(sum(v[i] for k,v in r.items() if k!="Incremental economic comparison")
                  for i in (0,1)))
        self.assertEqual(r["Incremental economic comparison"],(177,105))

    def test_unauthorized_change_cost_without_invented_receivable(self):
        r=rows(12,"Control view at cutoff")
        for base,extra,total in r.values():
            self.assertEqual(total,base+extra)
        self.assertEqual(r["Actual direct cost"][1],480+300)
        self.assertEqual(r["Approved price"][1],0)
        self.assertEqual(r["Invoiced"][1],0)
        self.assertEqual(r["Collected"][1],0)
        self.assertGreater(r["Internal estimate, not sent or approved"][1],0)
        billed,paid,cost=(r[k][2] for k in ("Invoiced","Collected","Actual direct cost"))
        self.assertEqual(r["Open invoiced balance"][2],billed-paid)
        self.assertEqual((billed-cost,pct(billed-cost,billed),paid-cost),(6420,D("26.75"),420))
        self.assertIn("$6,420",text(12))
        self.assertIn("$420",text(12))

    def test_rework_material_and_hours_with_separate_prevention_hypothesis(self):
        r=rows(13,"Direct cost view")
        materials=r["Material consumed"]; labor=r["Direct labor"]
        total=r["Total in tracked cost categories"]
        self.assertEqual(labor,(60*46,67*46,(5+2)*46))
        self.assertEqual(total,tuple(materials[i]+labor[i] for i in range(3)))
        for estimate,actual,variance in r.values():
            self.assertEqual(actual-estimate,variance)
        self.assertEqual(tuple(pct(9000-v,9000) for v in total[:2]),
                         (D("38.22"),D("31.98")))
        self.assertEqual((2*46+32-46,46-D(".5")*46),(78,23))
        self.assertIn("net reduction is $78",text(13))

    def test_subcontract_bids_normalized_before_payment_schedule(self):
        r=rows(14,"Comparable direct cost for the required sequence")
        self.assertEqual(r["Contractor labor and coordination"],(3*48,D(".5")*48))
        self.assertEqual(r["Normalized direct total"],
                         tuple(sum(v[i] for k,v in r.items() if k!="Normalized direct total") for i in (0,1)))
        a,b=r["Normalized direct total"]
        self.assertEqual(a-b,300)
        self.assertEqual((2700+3150,1200+4650), (r["Quoted base"][1],r["Quoted base"][0]+650))
        self.assertEqual(2700-1200,1500)
        self.assertIn("$1,500 more cash upfront",text(14))

if __name__ == "__main__":
    unittest.main()
