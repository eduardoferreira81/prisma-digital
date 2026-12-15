"""Require explicit, portable UTF-8 for text files used by Handbook tooling."""
import ast
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]


class PortableTextEncoding(unittest.TestCase):
    def test_pathlib_text_io_is_explicit_utf8(self):
        for folder in ("Artwork", "Layout", "QA", "Research", "Worksheets"):
            for path in (ROOT / folder).rglob("*.py"):
                for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
                    if (
                        isinstance(node, ast.Call)
                        and isinstance(node.func, ast.Attribute)
                        and node.func.attr in ("read_text", "write_text")
                    ):
                        with self.subTest(file=path.relative_to(ROOT), line=node.lineno):
                            self.assertTrue(
                                any(
                                    item.arg == "encoding"
                                    and isinstance(item.value, ast.Constant)
                                    and item.value.value == "utf-8"
                                    for item in node.keywords
                                ),
                                "Path text I/O must not inherit the system locale",
                            )
