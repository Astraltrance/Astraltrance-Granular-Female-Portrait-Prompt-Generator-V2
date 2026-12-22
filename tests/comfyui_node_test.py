"""Tests for the ComfyUI node that need neither ComfyUI nor aiohttp: python3 -m unittest tests/comfyui_node_test.py"""
import importlib.util
import inspect
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load(name):
    spec = importlib.util.spec_from_file_location(f"aurora_{name}", ROOT / "comfyui" / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class NodeTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.Node = load("node").AuroraPortraitPrompter

    def test_returns_text_unchanged(self):
        text = "  {red|blue} portrait,\nsoft light "
        self.assertEqual(self.Node().run(prompt=text, art_style="Random"), (text,))

    def test_empty_prompt_stops(self):
        for text in ("", " \n"):
            with self.assertRaisesRegex(ValueError, r"^No prompt\. Press Generate first\.$"):
                self.Node().run(prompt=text)

    def test_prompt_field(self):
        kind, opts = self.Node.INPUT_TYPES()["required"]["prompt"]
        self.assertEqual(kind, "STRING")
        self.assertTrue(opts["multiline"])
        self.assertIs(opts["dynamicPrompts"], False)

    def test_node_definition(self):
        self.assertEqual(self.Node.RETURN_TYPES, ("STRING",))
        self.assertEqual(self.Node.RETURN_NAMES, ("text",))
        self.assertEqual(self.Node.CATEGORY, "Aurora")
        self.assertTrue(callable(getattr(self.Node, self.Node.FUNCTION)))

    def test_unknown_control_value_does_not_block_the_job(self):
        # Taking **kwargs makes ComfyUI skip its own list check; the browser falls back to the default.
        kinds = {p.kind for p in inspect.signature(self.Node.VALIDATE_INPUTS).parameters.values()}
        self.assertIn(inspect.Parameter.VAR_KEYWORD, kinds)
        self.assertIs(self.Node.VALIDATE_INPUTS(pose="Gone", new_prompt="Keep", prompt="text"), True)


class RoutesTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.engine_file = staticmethod(load("routes").engine_file)

    def test_engine_files(self):
        for name in ("generator.js", "data-loader.js", "js/preferences.js"):
            path, mime = self.engine_file(name)
            self.assertEqual(path, ROOT / name)
            self.assertTrue(path.is_file())
            self.assertEqual(mime, "text/javascript")
        self.assertEqual(self.engine_file("data/poses.json")[1], "application/json")

    def test_every_data_file_is_served(self):
        for path in (ROOT / "data").glob("*.json"):
            self.assertEqual(self.engine_file(f"data/{path.name}")[0], path)

    def test_other_files_refused(self):
        for name in ("js/app.js", "README.md", "../server.py", "data/../README.md", "data/none.json", ""):
            self.assertIsNone(self.engine_file(name), name)


if __name__ == "__main__":
    unittest.main()
