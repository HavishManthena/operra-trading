import unittest
from agent import call,read
from store import connect
from lab import ACTIVE


class Tools(unittest.TestCase):
    def test_commands(self):
        db=connect(':memory:')
        self.addCleanup(db.close)
        self.assertEqual(len(call(db,'compare',{})),19)
        for k in range(1,41):
            row=call(db,'report',{'strategy':k})
            self.assertEqual(len(row['results']),4 if k in ACTIVE else 0)
        rows=call(db,'data',dict(symbol='DEXUSEU',start='2010',end='2011'))['rows']
        self.assertGreater(len(rows),240)
        self.assertTrue(all(d.startswith('2010') for d,p in rows))
        call(db,'finding',dict(text='uniqueclaim',source='review'))
        self.assertEqual(call(db,'search',dict(query='uniqueclaim'))[0]['status'],'hypothesis')
        self.assertEqual(len(call(db,'history',dict(kind='finding'))),1)
        key=call(db,'backtest',dict(strategy=1))['id']
        self.assertEqual(call(db,'history',{})[0]['id'],key)
        with self.assertRaises(ValueError):
            call(db,'backtest',dict(strategy=1,end=2026))


