import unittest
from store import connect
from agent import call
from paper import risk


class Paper(unittest.TestCase):
    def setUp(self):
        self.db=connect(':memory:')
        self.addCleanup(self.db.close)
        self.op('create')

    def op(self,action,**kw):
        return call(self.db,'paper',dict(action=action,name='a',**kw),True)

    def test_fill(self):
        order=dict(id='1',qty=100,symbol='DEXUSEU')
        self.op('order',**order)
        self.op('cancel',id='1')
        with self.assertRaises(ValueError):
            self.op('order',**order)
        self.op('order',**dict(order,id='2'))
        b=self.op('advance')['book']
        o=b['orders']['2']
        self.assertEqual(b['cash'],1000000000-100*o['price']-o['fee'])
        self.assertEqual(self.op('advance')['book']['units'][0],100)
        self.op('order',**dict(order,id='3',qty=-100))
        self.assertEqual(self.op('advance')['book']['units'][0],0)

    def test_policy(self):
        with self.assertRaises(PermissionError):
            call(self.db,'paper',dict(action='stop',name='a'))
        for qty in [5001,0,-1,1.5,True]:
            with self.assertRaises(ValueError):
                self.op('order',id='x',qty=qty,symbol='DEXUSEU')
        self.op('stop')
        with self.assertRaises(ValueError):
            self.op('advance')
        for marks in ([21,0,0],[18,18,18]):
            self.assertTrue(risk(100,marks,100,100))
        self.assertTrue(risk(98,[0]*3,100,100))
        self.assertTrue(risk(92,[0]*3,93,100))


