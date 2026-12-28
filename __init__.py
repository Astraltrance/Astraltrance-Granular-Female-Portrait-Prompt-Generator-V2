"""ComfyUI entry point: clone this repository into ComfyUI/custom_nodes and restart ComfyUI."""
from server import PromptServer

from .comfyui.node import AuroraPortraitPrompter
from .comfyui.routes import register

NODE_CLASS_MAPPINGS = {"AuroraPortraitPrompter": AuroraPortraitPrompter}
NODE_DISPLAY_NAME_MAPPINGS = {"AuroraPortraitPrompter": "Aurora Portrait Prompter"}
# Only this folder: ComfyUI runs every .js file in it, and the web app's own scripts must not start there.
WEB_DIRECTORY = "./comfyui/web"

register(PromptServer.instance.routes)
