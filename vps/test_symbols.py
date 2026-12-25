"""Broker symbol sinonimlari testlari. Ishga tushirish: python3 vps/test_symbols.py"""
import unittest

from liderfx_symbols import canonical_symbol, normalize_symbol, strip_market_suffix


class SymbolAliasTest(unittest.TestCase):
    def test_suffix_oziladi(self):
        self.assertEqual(strip_market_suffix('US30.cash'), 'US30')
        self.assertEqual(strip_market_suffix('NAS100_SPOT'), 'NAS100')
        self.assertEqual(strip_market_suffix('EURUSDm'), 'EURUSDM')

    def test_indeks_sinonimlari(self):
        self.assertEqual(canonical_symbol('US30'), canonical_symbol('DJ30'))
        self.assertEqual(canonical_symbol('US30.cash'), canonical_symbol('WS30'))
        self.assertEqual(canonical_symbol('NAS100'), canonical_symbol('USTEC'))
        self.assertEqual(canonical_symbol('US100.cash'), canonical_symbol('NASDAQ100'))
        self.assertEqual(canonical_symbol('GER40'), canonical_symbol('DE40'))
        self.assertEqual(canonical_symbol('DAX40.cash'), canonical_symbol('GER30'))
        self.assertEqual(canonical_symbol('SPX500'), canonical_symbol('US500'))
        self.assertEqual(canonical_symbol('JP225'), canonical_symbol('JPN225'))

    def test_forex_va_metallar(self):
        self.assertIsNone(canonical_symbol('AAPL'))
        self.assertEqual(canonical_symbol('GOLD'), canonical_symbol('XAUUSD'))
        self.assertEqual(canonical_symbol('SILVER.cash'), canonical_symbol('XAGUSD'))

    def test_broker_qoshimchalari(self):
        # Exness "m" qo'shadi, XM qo'shmaydi — bir xil juftlik deb topilishi kerak.
        self.assertEqual(canonical_symbol('BTCUSDm'), canonical_symbol('BTCUSD'))
        self.assertEqual(canonical_symbol('EURUSDm'), canonical_symbol('EURUSD'))
        self.assertEqual(canonical_symbol('GBPJPYc'), canonical_symbol('GBPJPY#'))
        self.assertEqual(canonical_symbol('EURUSDmicro'), 'EURUSD')
        self.assertEqual(canonical_symbol('XAUUSDm'), canonical_symbol('GOLD'))

    def test_boshqa_juftlik_aralashmaydi(self):
        self.assertNotEqual(canonical_symbol('XAUEURm'), canonical_symbol('GOLD'))
        self.assertNotEqual(canonical_symbol('BTCUSDT'), canonical_symbol('BTCUSD'))
        self.assertNotEqual(canonical_symbol('EURUSDm'), canonical_symbol('EURGBP'))

    def test_normalize(self):
        self.assertEqual(normalize_symbol('US 30.cash'), 'US30CASH')


if __name__ == '__main__':
    unittest.main()
