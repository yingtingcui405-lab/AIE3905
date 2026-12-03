import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from service import CatalogService


class VehicleOptionsTests(unittest.TestCase):
    def setUp(self):
        self.service = object.__new__(CatalogService)
        snapshot = {
            'vehicles': [{
                'vehicle_id': 'vehicle-1',
                'make': 'BMW',
                'model': '3 Series',
                'year_from': 2018,
                'year_to': 2020,
                'engine': 'B48',
            }]
        }
        self.service.ensure = lambda: snapshot
        self.service.meta = lambda _: {'source_system': 'test'}

    def test_options_only_omits_vehicle_rows_but_keeps_select_options(self):
        complete, _ = self.service.vehicles({})
        options, _ = self.service.vehicles({}, include_vehicles=False)

        self.assertEqual(options['vehicles'], [])
        self.assertEqual(options['makes'], complete['makes'])
        self.assertEqual(options['models'], [])
        self.assertEqual(options['years'], [])
        self.assertEqual(options['engines'], [])

    def test_options_only_returns_the_next_cascade_level(self):
        options, _ = self.service.vehicles({'make': 'BMW'}, include_vehicles=False)

        self.assertEqual(options['makes'], ['BMW'])
        self.assertEqual(options['models'], ['3 Series'])
        self.assertEqual(options['years'], [])
        self.assertEqual(options['engines'], [])


if __name__ == '__main__':
    unittest.main()
