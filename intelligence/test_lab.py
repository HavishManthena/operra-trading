import unittest
from lab import evaluate,panel,trade
from rules import ACTIVE,EW,ZERO,target,parity,variance,dot


class Rules(unittest.TestCase):
    def test_each(self):
        xs=tuple(tuple(range(1,61)) for _ in range(3))
        for k in ACTIVE:
            with self.subTest(strategy=k):
                w=target(k,xs,20,ZERO)
                self.assertGreaterEqual(min(w),0)
                self.assertLessEqual(sum(w),1.0000001)
                if k in (1,2,4,7,17,18,19,40):
                    self.assertAlmostEqual(sum(w),1)
                if k in (9,10,11,12):
                    self.assertEqual(w,ZERO)
                self.assertEqual(w,target(k,xs,20,ZERO))

    def test_delayed_information(self):
        dates,x=panel()
        i=dates.index(next(d for d in dates if d>='2010'))
        # Prices inside the delay change P&L but must not affect the first target.
        altered=tuple(p[:i-9]+tuple(3*v for v in p[i-9:]) for p in x)
        for k in ACTIVE:
            with self.subTest(strategy=k):
                first=lambda px:evaluate(k,20,2010,2011,5,(dates,px))[2][0]
                self.assertEqual(first(x),first(altered))

    def test_parity(self):
        w=parity([[1,0,0],[0,4,0],[0,0,16]])
        for a,b in zip(w,[4/7,2/7,1/7]):
            self.assertAlmostEqual(a,b)

    def test_cost(self):
        self.assertAlmostEqual(trade(ZERO,EW,.01)[1],1/1.01)
        self.assertAlmostEqual(trade(EW,ZERO,.01)[1],.99)
        with self.assertRaises(ValueError):
            trade(ZERO,(2,0,0),.01)

    def test_buy_hold(self):
        d,x=panel()
        idx=[i for i,v in enumerate(d) if '2010'<=v<'2011']
        actual=evaluate('hold',20,2010,2011,0)[0]['net']
        self.assertAlmostEqual(actual,sum(p[idx[-1]]/p[idx[0]] for p in x)/3-1)

