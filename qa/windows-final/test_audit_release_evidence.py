import hashlib
import importlib.util
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location(
    "audit_release_evidence", Path(__file__).with_name("audit-release-evidence.py"))
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)


class SetupEvidenceTests(unittest.TestCase):
    def test_matching_changed_and_missing(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            record = {"product": "fieldops", "setup": "Setup.exe",
                      "setupSha256": hashlib.sha256(b"original").hexdigest()}
            self.assertEqual(audit.check_setup(root, record)["status"], "missing")
            (root / "Setup.exe").write_bytes(b"original")
            self.assertEqual(audit.check_setup(root, record)["status"], "pass")
            (root / "Setup.exe").write_bytes(b"changed")
            self.assertEqual(audit.check_setup(root, record)["status"], "fail")

    def test_rejects_unsafe_paths_and_invalid_hash(self):
        for name in ("../Setup.exe", r"..\Setup.exe", "C:Setup.exe", "a/b.exe"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                audit.check_setup(Path("."), {"setup": name, "setupSha256": "0" * 64})
        with self.assertRaises(ValueError):
            audit.check_setup(Path("."), {"setup": "Setup.exe", "setupSha256": "invalid"})


if __name__ == "__main__":
    unittest.main()
