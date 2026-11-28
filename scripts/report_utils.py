"""Encode model metadata for its actual HTML/script context."""
import html
import json


def html_text(value):
    return html.escape(str(value), quote=True)


def json_script(value):
    # A literal </script> in DAX, descriptions or names must stay inside JSON.
    return (json.dumps(value, ensure_ascii=False).replace("<", "\\u003c")
            .replace(">", "\\u003e").replace("&", "\\u0026")
            .replace("\u2028", "\\u2028").replace("\u2029", "\\u2029"))
