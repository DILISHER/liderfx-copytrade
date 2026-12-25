"""Server nomidan qidiruv so'zlari. Ishga tushirish: python3 vps/test_find_broker.py"""
import unittest

from find_broker import queries


class QueriesTest(unittest.TestCase):
    def test_server_nomidan_broker(self):
        self.assertEqual(queries('ForexClub-MT5 Demo Server'), ['ForexClub', 'Forex Club', 'Forex'])
        self.assertEqual(queries('Exness-MT5Trial15'), ['Exness'])
        self.assertEqual(queries('XMGlobal-MT5 10'), ['XMGlobal', 'XM Global'])
        self.assertEqual(queries('ICMarketsSC-Demo'), ['ICMarketsSC', 'IC Markets SC'])
        self.assertEqual(queries('FBS-Real'), ['FBS'])

    def test_bosh_nom(self):
        self.assertEqual(queries(''), [])


if __name__ == '__main__':
    unittest.main()
