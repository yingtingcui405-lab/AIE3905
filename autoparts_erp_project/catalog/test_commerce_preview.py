import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock

sys.path.insert(0, str(Path(__file__).parent))
from commerce import CommerceService


class CommercePreviewTests(unittest.TestCase):
    def test_preview_uses_the_freshness_window_instead_of_forcing_an_erp_sync(self):
        with tempfile.TemporaryDirectory() as directory:
            service = CommerceService(Path(directory) / 'commerce.sqlite', object())
            service.evaluate = Mock(return_value={'items': []})

            service.quote('owner', [])

            service.evaluate.assert_called_once_with([], 'cart', force=False)


if __name__ == '__main__':
    unittest.main()
