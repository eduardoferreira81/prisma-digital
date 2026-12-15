from pathlib import Path
from decimal import Decimal as D
import json
import unittest
from PIL import Image
r=Path(__file__).resolve().parents[1]
doc={f['id']:f for f in json.loads((r/'Illustration Briefs/Revision-Figure-Register.json').read_text(encoding="utf-8"))}
class RevisionArtwork(unittest.TestCase):
    def test_discount_art(self):
        self.assertEqual(doc['F08-R2']['values'],[12000-9000,11040-9000,11040-8190])
        s=(r/'Manuscript/ch08.md').read_text(encoding="utf-8")
        self.assertTrue(all(f'${x:,}' in s for x in doc['F08-R2']['values']))
    def test_shared_cash_art(self):
        s=(r/'Manuscript/ch17.md').read_text(encoding="utf-8")
        # First route (same week) and staggered route on a common clock.
        flows=[(-5500,-6000,5500,8000),(-4000,-5500,2000,5500,3000)]
        for j,route in enumerate(flows):
            bal=[9000]
            for n in route: bal.append(bal[-1]+n)
            self.assertEqual(doc['F17-R2']['values'][j],bal)
            self.assertTrue(all(f'${abs(x):,}' in s for x in bal))
    def test_demand_art(self):
        data=[D(25)*(480-300)/40,D(20)*(540-300)/40]
        self.assertEqual([D(str(n)) for n in doc['F23-R2']['values']],data)
        s=(r/'Manuscript/ch23.md').read_text(encoding="utf-8")
        self.assertTrue(all(f'${x:,.2f}' in s for x in data))
    def test_art_dimensions_and_descriptions(self):
        ids=[]
        for f in (r/'Illustration Briefs').glob('*Register*.json'):
            ids.extend(x['id'] for x in json.loads(f.read_text(encoding="utf-8")))
        self.assertEqual((len(ids),len(set(ids))),(44,44))
        for item in doc.values():
            self.assertTrue(item['alt'] and item['placement'])
            with Image.open(r/'Artwork/Figures'/f"{item['id']}.png") as im:
                self.assertEqual(im.size,(1620,650))
                self.assertGreater(im.info['dpi'][0],299)
if __name__=='__main__': unittest.main(verbosity=2)
