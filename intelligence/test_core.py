import unittest
from pipeline import IDS,load,parse
from engine import simulate,run,RULES

class Tests(unittest.TestCase):
    def test_reference(self):
        rows=list(zip('abcde',[1,1,2,3,4]))
        r=simulate(rows,lambda w:w[-1]==1,2,.01,'a','z',1)
        self.assertAlmostEqual(r['net'],3*.99/(2*1.01)-1)
        self.assertEqual(r['fills'],2)

    def test_data(self):
        for symbol in IDS:
            self.assertGreater(len(load(symbol)[0]),6000)
        for bad in ['nan','-1','0','inf']:
            with self.assertRaisesRegex(ValueError,'Invalid price'):
                parse('observation_date,DEXUSEU\n2000-01-01,'+bad,'DEXUSEU')

    def test_repeat(self):
        self.assertEqual(run(IDS[0],'trend'),run(IDS[0],'trend'))

