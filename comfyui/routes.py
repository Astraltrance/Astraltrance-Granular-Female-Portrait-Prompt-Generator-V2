"""Serves the web app's prompt engine to the node, so there is only one copy of it."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# Types are set here because Windows can report .js as text/plain, which browsers refuse to run as a module.
_FILES = {name: (ROOT / name, "text/javascript") for name in ("generator.js", "data-loader.js", "js/preferences.js")}
_FILES.update({f"data/{path.name}": (path, "application/json") for path in (ROOT / "data").glob("*.json")})


def engine_file(path):
    """The file and its type for a path under /aurora-prompter/, or None if it is not part of the engine."""
    return _FILES.get(path)


def register(routes):
    from aiohttp import web

    @routes.get("/aurora-prompter/{path:.+}")
    async def serve(request):
        found = engine_file(request.match_info["path"])
        if found is None:
            return web.Response(status=404)
        path, mime = found
        return web.Response(body=path.read_bytes(), content_type=mime, charset="utf-8",
                            headers={"Cache-Control": "no-cache"})
