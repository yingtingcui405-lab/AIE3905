import sys
import threading
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'autoparts_erp_project' / 'catalog'))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from real_gallery import RealGallery


class RealGalleryTests(unittest.TestCase):
    def test_refresh_checks_manifests_without_scanning_every_watched_asset(self):
        gallery = RealGallery.__new__(RealGallery)
        gallery.manifests = [Path('manifest-' + str(i)) for i in range(6)]
        unchanged = (1, 2, 3)
        gallery.revision = (unchanged,) * len(gallery.manifests)
        gallery.generation = 1
        gallery.base = object()
        gallery.watched = {Path('many-assets-on-slow-drive.jpg'): unchanged}
        gallery.next_check = 0
        gallery._load = Mock()

        with patch('real_gallery.signature', return_value=unchanged) as signature:
            gallery._refresh()

        self.assertEqual(signature.call_count, len(gallery.manifests))
        gallery._load.assert_not_called()
        self.assertEqual(gallery.generation, 1)

    def test_asset_is_not_served_if_photo_or_rights_evidence_changed(self):
        photo = Path('photo.jpg')
        evidence = Path('rights.json')
        photo_signature = (1, 2, 3)
        evidence_signature = (4, 5, 6)
        gallery = RealGallery.__new__(RealGallery)
        gallery.lock = threading.RLock()
        gallery._refresh = lambda: None
        gallery.public_files = {
            '/assets/catalog/gallery/photo.jpg': (
                photo, photo_signature, evidence, evidence_signature
            )
        }

        with patch('real_gallery.signature', side_effect=[photo_signature, (7, 8, 9)]):
            self.assertIsNone(gallery.asset_path('/assets/catalog/gallery/photo.jpg'))


if __name__ == '__main__':
    unittest.main()
