#!/usr/bin/env python3
"""Board YAML generator for the esphome-wmbus-bridge-rawonly component.

The add-on keeps no option list of its own. Everything offered here - boards,
allowed values, defaults - comes from the component's `examples/manifest.json`,
vendored under /usr/share/wmbus-webui/esp-component/ together with the release
tag it was taken from (`tag.txt`). The generated YAML pins the component to that
same tag, so the options offered and the component that compiles them always
come from one release. .github/workflows/esp-component-pin-bump.yml replaces
both files when the component publishes a new tag.

Generation edits the preset text line by line instead of parsing and dumping
YAML: a round trip through a YAML library would drop the comments, reorder keys
and break ESPHome tags such as !secret.

No secret value is ever filled in: Wi-Fi and MQTT stay `!secret` references,
listed in the response so the user knows which entries their ESPHome
secrets.yaml needs.

generate() writes nothing. save() is the one function that does, behind the
add-on option esp_yaml_save_enabled: it creates a NEW file in the ESPHome folder
of Home Assistant and refuses when a file of that name is there.
Of secrets.yaml it reads the entry names only, never returning a value.
"""
from __future__ import annotations

import json
import os
import re
from pathlib import Path

COMPONENT_DIR = Path(os.environ.get(
    "WMBUS_ESP_COMPONENT_DIR", "/usr/share/wmbus-webui/esp-component"))

# Options the generator lets a user choose. Allowed values and defaults come
# from the manifest; this only says which options are worth a question.
OFFERED_OPTIONS = ("listen_mode", "diagnostic_mode", "log_language")

# diagnostic_mode accepts more than a beginner should see: `dev` is the bench
# instrument set, and medium/full/raw are legacy spellings the schema maps to
# normal/dev. Offered: whatever of these the manifest still allows.
DIAGNOSTIC_OFFERED = ("off", "low", "normal", "debug")

# Options with a value instead of a list of choices. Empty = the line is left
# as the preset has it (no `frequency:` = the mode's default frequency: 868.950
# for t1/c1/both, 868.300 for s1). The type and range come from the manifest.
# A chip list limits an option to the radios whose schema documents it.
VALUE_OPTIONS = {
    "frequency": None,
    "long_gfsk_packets": ("SX1262",),
}

NAME_RE = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,29}[a-z0-9])?$")
SECRET_RE = re.compile(r"!secret\s+([A-Za-z0-9_]+)")
TOP_KEY_RE = re.compile(r"^([A-Za-z_][A-Za-z0-9_]*):")

# Health entities every board should have, so a restart can be explained from
# Home Assistant: why it restarted, how long it had run, how much memory was
# left. ESPHome `debug` and `uptime` platforms.
HEALTH_TEXT_SENSOR = [
    "  - platform: debug",
    "    reset_reason:",
    '      name: "Reset reason"',
]
HEALTH_SENSOR_DEBUG = [
    "  - platform: debug",
    "    free:",
    '      name: "Heap free"',
    "    block:",
    '      name: "Heap max block"',
]
HEALTH_SENSOR_UPTIME = [
    "  - platform: uptime",
    '    name: "Uptime"',
]


class GeneratorError(ValueError):
    """A choice the manifest does not allow; the message is shown to the user."""


def _load(component_dir: Path | None = None) -> tuple[dict, str]:
    base = component_dir or COMPONENT_DIR
    manifest = json.loads((base / "manifest.json").read_text(encoding="utf-8"))
    tag = (base / "tag.txt").read_text(encoding="utf-8").strip()
    if manifest.get("format") != 1:
        raise GeneratorError(f"unsupported manifest format {manifest.get('format')!r}")
    return manifest, tag


def _options_by_name(manifest: dict) -> dict[str, dict]:
    return {o["name"]: o for o in manifest.get("options", [])}


def _offered_choices(option: dict) -> list:
    choices = list(option.get("choices") or [])
    if option["name"] == "diagnostic_mode":
        choices = [c for c in DIAGNOSTIC_OFFERED if c in choices]
    return choices


def _value_offered(name: str, radio_type: str | None) -> bool:
    chips = VALUE_OPTIONS.get(name)
    return chips is None or (radio_type or "").upper() in chips


def _format_value(name: str, raw, meta: dict) -> str:
    """The YAML text of a value option, checked against the manifest."""
    kind = meta.get("type")
    text = str(raw).strip()
    if kind == "float":
        try:
            value = float(text.replace(",", "."))
        except ValueError:
            raise GeneratorError(f"{name}: {text!r} is not a number") from None
        lo, hi = meta.get("min"), meta.get("max")
        if (lo is not None and value < lo) or (hi is not None and value > hi):
            raise GeneratorError(f"{name}: {text} is outside {lo}-{hi}")
        # MHz with up to three decimals (1 kHz), written as YAML reads it.
        out = f"{round(value, 3):.3f}".rstrip("0")
        return out + "0" if out.endswith(".") else out
    if kind == "boolean":
        low = text.lower()
        if low in ("true", "1", "yes", "on"):
            return "true"
        if low in ("false", "0", "no", "off"):
            return "false"
        raise GeneratorError(f"{name}: {text!r} is not true or false")
    raise GeneratorError(f"{name}: unsupported option type {kind!r}")


def _preset_label(preset: dict) -> str:
    """Folder name of the example, e.g. 'SX1262 · Heltec V4-R8'."""
    # examples/<CHIP>/<Board folder>/<file>; CC1101 has no board folder.
    parts = preset.get("path", "").split("/")
    board = parts[2] if len(parts) > 3 else ""
    radio = preset.get("radio_type") or ""
    if radio and board:
        return f"{radio} · {board}"
    return radio or board or preset.get("id", "")


def _preset_value(text: str, option: str):
    m = re.search(rf"^  {re.escape(option)}:\s*([^#\n]*?)\s*(?:#.*)?$", _block(text, "wmbus_radio"), re.M)
    return m.group(1).strip().strip("\"'") if m else None


def catalog(component_dir: Path | None = None) -> dict:
    """What the form needs: boards, the questions, their allowed values."""
    manifest, tag = _load(component_dir)
    options = _options_by_name(manifest)
    presets = []
    for p in manifest.get("presets", []):
        defaults = {}
        for name in OFFERED_OPTIONS:
            value = _preset_value(p["yaml"], name)
            if value is None:
                value = options.get(name, {}).get("default")
            defaults[name] = value
        for name in VALUE_OPTIONS:
            if name in options and _value_offered(name, p.get("radio_type")):
                value = _preset_value(p["yaml"], name)
                defaults[name] = value if value is not None else ""
        devicename = re.search(r"^  devicename:\s*(\S+)", p["yaml"], re.M)
        friendly = re.search(r'^  friendly_name:\s*"?([^"\n]*)"?\s*$', p["yaml"], re.M)
        presets.append({
            "id": p["id"],
            "label": _preset_label(p),
            "radio_type": p.get("radio_type"),
            "variant": p.get("variant"),
            "path": p.get("path"),
            "devicename": devicename.group(1) if devicename else "",
            "friendly_name": friendly.group(1) if friendly else "",
            "defaults": defaults,
        })
    questions = {}
    for name in OFFERED_OPTIONS:
        if name in options:
            questions[name] = {
                "choices": _offered_choices(options[name]),
                "default": options[name].get("default"),
            }
    for name in VALUE_OPTIONS:
        meta = options.get(name)
        if meta is None:
            continue
        q = {"type": meta.get("type"), "default": meta.get("default"),
             "chips": list(VALUE_OPTIONS[name] or [])}
        if meta.get("type") == "float":
            q.update(min=meta.get("min"), max=meta.get("max"))
        questions[name] = q
    return {"ok": True, "tag": tag, "source": manifest.get("source"),
            "presets": presets, "options": questions,
            "custom": custom_catalog(manifest),
            "esp_boards": [b[:3] for b in esp_boards()],
            "esp_types": [{"id": k, "name": v["name"]} for k, v in ESP_TYPES.items()]}


# ── text editing helpers ────────────────────────────────────────────────────

def _block(text: str, key: str) -> str:
    """The lines of one top-level block, key line included."""
    lines = text.splitlines()
    start = _top_key_index(lines, key)
    if start is None:
        return ""
    end = _block_end(lines, start)
    return "\n".join(lines[start:end])


def _top_key_index(lines: list[str], key: str) -> int | None:
    for i, line in enumerate(lines):
        m = TOP_KEY_RE.match(line)
        if m and m.group(1) == key:
            return i
    return None


def _block_end(lines: list[str], start: int) -> int:
    """Index after the last line belonging to the block that starts at `start`."""
    end = start + 1
    last = start
    while end < len(lines):
        line = lines[end]
        if line and not line[0].isspace() and not line.startswith("#"):
            break
        if line.strip() and not line.lstrip().startswith("#"):
            last = end
        end += 1
    return last + 1


def _set_in_block(lines: list[str], block: str, key: str, value: str) -> None:
    start = _top_key_index(lines, block)
    if start is None:
        raise GeneratorError(f"the preset has no {block}: block")
    end = _block_end(lines, start)
    pattern = re.compile(rf"^  {re.escape(key)}:(\s*)([^#\n]*?)(\s*#.*)?$")
    for i in range(start + 1, end):
        m = pattern.match(lines[i])
        if m:
            lines[i] = f"  {key}: {value}{m.group(3) or ''}"
            return
    lines.insert(end, f"  {key}: {value}")


def _append_list_items(lines: list[str], block: str, items: list[str]) -> None:
    """Add list entries to a top-level list block, creating the block if needed."""
    start = _top_key_index(lines, block)
    if start is None:
        if lines and lines[-1].strip():
            lines.append("")
        lines.append(f"{block}:")
        lines.extend(items)
        return
    end = _block_end(lines, start)
    lines[end:end] = items


def _yaml_string(value: str) -> str:
    return '"' + value.replace("\\", "\\\\").replace('"', '\\"') + '"'


# ── generation ──────────────────────────────────────────────────────────────

def _apply_offered_options(lines: list[str], choices: dict, options: dict[str, dict]) -> None:
    for option in OFFERED_OPTIONS:
        if option not in choices or choices[option] in (None, ""):
            continue
        value = str(choices[option]).strip().lower()
        meta = options.get(option)
        if meta is None:
            raise GeneratorError(f"{option} is not an option of this component release")
        allowed = [str(c) for c in _offered_choices(meta)]
        if value not in allowed:
            raise GeneratorError(f"{option}: {value!r} is not one of {', '.join(allowed)}")
        _set_in_block(lines, "wmbus_radio", option, value)


def _apply_value_options(lines: list[str], choices: dict, options: dict[str, dict],
                         radio_type: str | None) -> None:
    for option in VALUE_OPTIONS:
        if option not in choices or choices[option] in (None, ""):
            continue
        meta = options.get(option)
        if meta is None:
            raise GeneratorError(f"{option} is not an option of this component release")
        if not _value_offered(option, radio_type):
            raise GeneratorError(f"{option} is only for {', '.join(VALUE_OPTIONS[option])}")
        _set_in_block(lines, "wmbus_radio", option, _format_value(option, choices[option], meta))


def _pin_component(lines: list[str], tag: str) -> None:
    """Point external_components at the release the manifest came from."""
    pinned = False
    for i, line in enumerate(lines):
        new = re.sub(r"(github://Kustonium/esphome-wmbus-bridge-rawonly)@[A-Za-z0-9._/-]+",
                     rf"\1@{tag}", line)
        if new != line:
            lines[i] = new
            pinned = True
    if not pinned:
        raise GeneratorError("the preset does not reference the component source")


def _wants_health(choices: dict) -> bool:
    return choices.get("health", True) not in (False, "false", "0", 0, "off", "no")


def _add_health(lines: list[str]) -> None:
    text = "\n".join(lines)
    if _top_key_index(lines, "debug") is None:
        insert_at = _top_key_index(lines, "wmbus_radio")
        block = ["debug:", "  update_interval: 60s", ""]
        if insert_at is None:
            lines.extend([""] + block)
        else:
            lines[insert_at:insert_at] = block
    if "platform: debug" not in _block(text, "text_sensor"):
        _append_list_items(lines, "text_sensor", HEALTH_TEXT_SENSOR)
    sensor_items = []
    if "platform: debug" not in _block(text, "sensor"):
        sensor_items += HEALTH_SENSOR_DEBUG
    if "platform: uptime" not in _block(text, "sensor"):
        sensor_items += HEALTH_SENSOR_UPTIME
    if sensor_items:
        _append_list_items(lines, "sensor", sensor_items)


def _secrets(lines: list[str]) -> list[str]:
    # From the YAML lines only: comments may mention "!secret" in prose.
    return list(dict.fromkeys(
        m for line in lines if not line.lstrip().startswith("#")
        for m in SECRET_RE.findall(line)))


def _apply_names(lines: list[str], choices: dict) -> None:
    name = str(choices.get("devicename") or "").strip()
    if name:
        if not NAME_RE.match(name):
            raise GeneratorError(
                "device name: lowercase letters, digits and '-', 1-31 characters, "
                "not starting or ending with '-'")
        _set_in_block(lines, "substitutions", "devicename", name)
    friendly = str(choices.get("friendly_name") or "").strip()
    if friendly:
        if len(friendly) > 120 or any(c in friendly for c in "\r\n"):
            raise GeneratorError("friendly name: one line, at most 120 characters")
        _set_in_block(lines, "substitutions", "friendly_name", _yaml_string(friendly))


def generate(choices: dict, component_dir: Path | None = None) -> dict:
    manifest, tag = _load(component_dir)
    options = _options_by_name(manifest)
    preset_id = str(choices.get("preset") or "").strip()
    if preset_id == CUSTOM_PRESET:
        return _generate_snippet(choices, manifest, tag)
    preset = next((p for p in manifest.get("presets", []) if p["id"] == preset_id), None)
    if preset is None:
        raise GeneratorError(f"unknown board preset {preset_id!r}")

    lines = preset["yaml"].splitlines()
    _apply_names(lines, choices)

    _apply_offered_options(lines, choices, options)
    _apply_value_options(lines, choices, options, preset.get("radio_type"))
    _pin_component(lines, tag)
    if _wants_health(choices):
        _add_health(lines)

    header = [
        f"# Generated by the wMBus MQTT Bridge add-on from board preset {preset['path']}",
        f"# of esphome-wmbus-bridge-rawonly {tag}. Wi-Fi and MQTT come from your",
        "# ESPHome secrets.yaml (the !secret names are listed in the add-on).",
        "",
    ]
    text = "\n".join(header + lines).rstrip("\n") + "\n"
    devicename = re.search(r"^  devicename:\s*(\S+)", text, re.M)
    filename = f"{devicename.group(1) if devicename else preset_id}.yaml"
    return {"ok": True, "tag": tag, "yaml": text, "secrets": _secrets(lines),
            "filename": filename, "preset": preset_id}


# ── own board (DIY): a snippet to add under an ESPHome-wizard config ─────────
#
# Nobody but the builder knows where a hand-wired radio is connected, so there
# is no board to copy. ESPHome's own "New device" wizard writes the board half
# (esphome, esp32, wifi, api, ota); this writes the radio half to paste under
# it. The template is the preset of the same chip with the fewest pins - the
# plainest wiring of that chip - and every pin the user enters replaces the
# template's. Which pins a chip needs is read from the presets too: a pin that
# every preset of the chip sets is required, one that only some set is optional.
# With a board from ESPHome's list (esp_boards) the board half is written here as
# well and the result is a whole configuration, no wizard needed.
# With the ESP32 type known, check_pins() says which pins cannot work or need
# care; ESPHome's "Validate" has the last word.

CUSTOM_PRESET = "custom"
SPI_PINS = ("clk_pin", "mosi_pin", "miso_pin")
SNIPPET_BLOCKS = ("external_components", "mqtt", "time", "spi", "wmbus_radio")
# The board half taken from the template as it is. Everything else there (GPIO
# switches, flash size, logger port) belongs to the template's own board.
BASE_BLOCKS = ("wifi", "api", "ota")
RESTART_BUTTON = ["button:", "  - platform: restart", '    name: "Restart"']
GPIO_RE = re.compile(r"^(?:GPIO)?0*([0-9]{1,2})$", re.I)

# Module options of a hand-wired radio: they depend on the module, not on the
# ESP32 board. Allowed values come from the manifest; the names only say which
# ones a builder has to answer for that chip.
MODULE_OPTIONS = {
    "SX1262": ("has_tcxo", "dio2_rf_switch", "tcxo_voltage"),
    "LR1121": ("tcxo_voltage",),
}

# ESPHome's list of ESP32 boards, cut down by .github/scripts/update_esp_boards.py
# (weekly bump PR): id, name, variant, board. It names the board half of an own
# board; which pins the radio is wired to is never in it.
BOARDS_DIR = Path(os.environ.get("WMBUS_ESP_BOARDS_DIR",
                                 "/usr/share/wmbus-webui/esp-boards"))
BOARD_TOKEN_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.+-]{0,79}$")


def esp_boards() -> list[list[str]]:
    """The list, or nothing: without it an own board still gets the radio part."""
    try:
        rows = json.loads((BOARDS_DIR / "boards.json").read_text(encoding="utf-8"))["boards"]
    except (OSError, ValueError, KeyError, TypeError):
        return []
    return [r for r in rows if len(r) == 4 and r[2] in ESP_TYPES
            and BOARD_TOKEN_RE.match(r[0]) and BOARD_TOKEN_RE.match(r[3])]


# What an ESP32 can do with a pin, per chip (Espressif datasheets; ESPHome's own
# Validate uses the same facts). The chips with Wi-Fi people wire a radio module
# to. Two kinds of result, see PIN_BAD: a pin that cannot work, and one that
# often does but may surprise (our own presets use a few of those).
#   missing  no such pin          input   input only, asked to be an output
#   flash    wired to the flash   boot    read at power-on (strapping)
#   usb      USB data lines       uart    programming and log (UART0)
#   psram    taken on modules with (octal) PSRAM
ESP_TYPES = {
    "esp32": {"name": "ESP32", "max": 39, "missing": {24, 28, 29, 30, 31},
              "flash": set(range(6, 12)), "input": set(range(34, 40)),
              "boot": {0, 2, 5, 12, 15}, "uart": {1, 3}, "psram": {16, 17}},
    "esp32s3": {"name": "ESP32-S3", "max": 48, "missing": set(range(22, 26)),
                "flash": set(range(26, 33)), "boot": {0, 3, 45, 46},
                "usb": {19, 20}, "psram": set(range(33, 38))},
    "esp32c3": {"name": "ESP32-C3", "max": 21, "flash": set(range(11, 18)),
                "boot": {2, 8, 9}, "usb": {18, 19}},
    "esp32c5": {"name": "ESP32-C5", "max": 28, "flash": set(range(16, 23)),
                "boot": {2, 7, 27, 28}, "usb": {13, 14}},
    "esp32c6": {"name": "ESP32-C6", "max": 30, "flash": set(range(24, 31)),
                "boot": {4, 5, 8, 9, 15}, "usb": {12, 13}},
    "esp32s2": {"name": "ESP32-S2", "max": 46, "missing": set(range(22, 26)),
                "flash": set(range(26, 33)), "input": {46},
                "boot": {0, 45, 46}, "usb": {19, 20}},
}
PIN_BAD = ("missing", "flash", "input")
# Pins the radio drives; the ESP32 only reads them. All others are outputs.
INPUT_PIN_KEYS = {"miso_pin", "busy_pin", "irq_pin", "gdo0_pin", "gdo2_pin"}


def check_pins(esp_type: str, pins: dict[str, str]) -> list[dict]:
    """Remarks on the pins of a hand-wired radio, the ones that cannot work
    first. Advice only: the builder may know better, so nothing is refused."""
    esp = ESP_TYPES[esp_type]
    out = []
    for key, value in pins.items():
        gpio = int(value.removeprefix("GPIO"))
        if gpio > esp["max"] or gpio in esp.get("missing", ()):
            code = "missing"
        elif gpio in esp["flash"]:
            code = "flash"
        elif gpio in esp.get("input", ()) and key not in INPUT_PIN_KEYS:
            code = "input"
        else:
            code = next((c for c in ("boot", "usb", "uart", "psram") if gpio in esp.get(c, ())), "")
        if code:
            out.append({"key": key, "gpio": gpio, "code": code, "bad": code in PIN_BAD})
    return sorted(out, key=lambda w: not w["bad"])


PIN_KEY_RE = re.compile(r"^  ([a-z0-9_]+_pin):(.*)$")


def _pin_keys(text: str, block: str) -> list[str]:
    return [m.group(1) for m in (PIN_KEY_RE.match(l) for l in _block(text, block).splitlines()) if m]


def _pin_value(text: str, block: str, key: str) -> str:
    lines = _block(text, block).splitlines()
    for i, line in enumerate(lines):
        m = PIN_KEY_RE.match(line)
        if m and m.group(1) == key:
            value = m.group(2).split("#", 1)[0].strip()
            if value:
                return value
            for nested in lines[i + 1:]:
                if not nested.startswith("    "):
                    break
                n = re.match(r"^    number:\s*(\S+)", nested)
                if n:
                    return n.group(1)
    return ""


def _custom_chips(manifest: dict) -> dict[str, dict]:
    chips: dict[str, list[dict]] = {}
    for p in manifest.get("presets", []):
        if p.get("radio_type"):
            chips.setdefault(p["radio_type"], []).append(p)
    out = {}
    for chip, presets in sorted(chips.items()):
        template = min(presets, key=lambda p: len(_pin_keys(p["yaml"], "wmbus_radio")))
        keysets = [_pin_keys(p["yaml"], "wmbus_radio") for p in presets]
        ordered = list(dict.fromkeys(k for ks in [keysets[presets.index(template)]] + keysets for k in ks))
        pins = [{"name": k, "required": all(k in ks for ks in keysets),
                 "example": _pin_value(template["yaml"], "wmbus_radio", k)
                 or next((_pin_value(p["yaml"], "wmbus_radio", k) for p in presets
                          if _pin_value(p["yaml"], "wmbus_radio", k)), "")}
                for k in ordered]
        spi = [{"name": k, "required": True, "example": _pin_value(template["yaml"], "spi", k)}
               for k in SPI_PINS]
        out[chip] = {"template": template["id"], "spi_pins": spi, "pins": pins}
    return out


def _module_option_meta(manifest: dict, chip: str, template_text: str) -> dict:
    options = _options_by_name(manifest)
    out = {}
    for name in MODULE_OPTIONS.get(chip, ()):
        meta = options.get(name)
        if not meta:
            continue
        if meta.get("type") == "boolean":
            choices = [True, False]
        else:
            choices = list(meta.get("choices") or [])
        current = _preset_value(template_text, name)
        default = meta.get("default") if current is None else current
        if isinstance(default, str) and default.lower() in ("true", "false"):
            default = default.lower() == "true"
        out[name] = {"choices": choices, "default": default}
    return out


def custom_catalog(manifest: dict) -> dict:
    chips = _custom_chips(manifest)
    presets = {p["id"]: p for p in manifest.get("presets", [])}
    for chip, info in chips.items():
        info["module_options"] = _module_option_meta(manifest, chip, presets[info["template"]]["yaml"])
    return chips


def _normalize_gpio(key: str, raw) -> str:
    m = GPIO_RE.match(str(raw or "").strip())
    if not m or int(m.group(1)) > 48:
        raise GeneratorError(f"{key}: {raw!r} is not a GPIO (e.g. GPIO8 or 8)")
    return f"GPIO{int(m.group(1))}"


def _replace_pin(lines: list[str], block: str, key: str, value: str | None) -> None:
    """Set a pin (plain or `number:` under it), add it, or drop it when value is None."""
    start = _top_key_index(lines, block)
    if start is None:
        raise GeneratorError(f"the template has no {block}: block")
    end = _block_end(lines, start)
    for i in range(start + 1, end):
        m = PIN_KEY_RE.match(lines[i])
        if not (m and m.group(1) == key):
            continue
        j = i + 1
        while j < end and (lines[j].startswith("    ") or not lines[j].strip()):
            if not lines[j].strip():
                break
            j += 1
        if value is None:
            del lines[i:j]
            return
        if m.group(2).split("#", 1)[0].strip():
            lines[i] = f"  {key}: {value}"
            return
        for k in range(i + 1, j):
            if re.match(r"^    number:", lines[k]):
                lines[k] = f"    number: {value}"
                return
        lines[i] = f"  {key}: {value}"
        del lines[i + 1:j]
        return
    if value is not None:
        lines.insert(end, f"  {key}: {value}")


def _board_half(text: str, chip: str, board: list[str]) -> list[str]:
    """The top of a configuration for a board from ESPHome's list."""
    slug = chip.lower()
    logger = [line for line in _block(text, "logger").splitlines()
              if not line.lstrip().startswith("#") and not line.startswith("  hardware_uart:")]
    lines = ["substitutions:", f"  devicename: esphome-wmbus-{slug}",
             f'  friendly_name: "wMBus Bridge {chip}"', ""]
    lines += _block(text, "esphome").splitlines() + [""]
    lines += ["esp32:", f"  board: {board[3]}", f"  variant: {board[2]}",
              "  framework:", "    type: esp-idf", ""]
    lines += logger + [""]
    for block in BASE_BLOCKS:
        lines += _block(text, block).splitlines() + [""]
    # Written here, not copied: only a whole configuration gets it. The radio-only
    # part is pasted into a file that may already have a button: block.
    return lines + RESTART_BUTTON + [""]


def _generate_snippet(choices: dict, manifest: dict, tag: str) -> dict:
    chip = str(choices.get("radio_type") or "").strip().upper()
    chips = custom_catalog(manifest)
    if chip not in chips:
        raise GeneratorError(f"radio_type: {chip!r} is not one of {', '.join(chips)}")
    esp_type = str(choices.get("esp_type") or "").strip().lower()
    if esp_type and esp_type not in ESP_TYPES:
        raise GeneratorError(f"esp_type: {esp_type!r} is not one of {', '.join(ESP_TYPES)}")
    board = None
    board_id = str(choices.get("esp_board") or "").strip()
    if board_id:
        board = next((b for b in esp_boards() if b[0] == board_id), None)
        if board is None:
            raise GeneratorError(f"esp_board: {board_id!r} is not on the board list")
        esp_type = board[2]
    info = chips[chip]
    template = next(p for p in manifest["presets"] if p["id"] == info["template"])
    text = template["yaml"]

    # Without a board only the radio half; the rest comes from ESPHome's wizard.
    lines: list[str] = _board_half(text, chip, board) if board else []
    if board:
        _apply_names(lines, choices)
    for block in SNIPPET_BLOCKS:
        body = _block(text, block)
        if not body:
            raise GeneratorError(f"the template has no {block}: block")
        lines.extend(body.splitlines() + [""])

    used: dict[str, str] = {}
    for spec, block in [(p, "spi") for p in info["spi_pins"]] + [(p, "wmbus_radio") for p in info["pins"]]:
        key = spec["name"]
        raw = str(choices.get(key) or "").strip()
        if not raw:
            if spec["required"]:
                raise GeneratorError(f"{key} is required for {chip}")
            _replace_pin(lines, block, key, None)
            continue
        value = _normalize_gpio(key, raw)
        if value in used:
            raise GeneratorError(f"{key} and {used[value]} are both {value}")
        used[value] = key
        _replace_pin(lines, block, key, value)

    for name, meta in info["module_options"].items():
        raw = choices.get(name)
        if raw in (None, ""):
            continue
        if isinstance(meta["choices"][0], bool):
            value = "true" if str(raw).lower() in ("true", "1", "on", "yes") else "false"
        else:
            value = str(raw).strip().lower()
            if value not in [str(c) for c in meta["choices"]]:
                raise GeneratorError(f"{name}: {value!r} is not one of {', '.join(map(str, meta['choices']))}")
            value = _yaml_string(value)
        _set_in_block(lines, "wmbus_radio", name, value)
        # Clearing XOSC_START_ERR at boot only means something with a TCXO
        # (see the template's comment); without one, leave the error register
        # alone instead of inheriting the template board's choice.
        if name == "has_tcxo" and value == "false":
            for key in ("clear_device_errors_on_boot", "publish_dev_err_after_clear"):
                if any(line.startswith(f"  {key}:") for line in lines):
                    _set_in_block(lines, "wmbus_radio", key, "false")

    _apply_offered_options(lines, choices, _options_by_name(manifest))
    _apply_value_options(lines, choices, _options_by_name(manifest), chip)
    _pin_component(lines, tag)
    if _wants_health(choices):
        _add_health(lines)

    if board:
        header = [
            f"# wM-Bus receiver: {chip} wired to {board[1]} - generated by the",
            f"# wMBus MQTT Bridge add-on for esphome-wmbus-bridge-rawonly {tag}, from the pins",
            "# entered there. The board comes from ESPHome's list and was not tested with",
            "# this component. Press Validate in ESPHome before installing. Wi-Fi and MQTT",
            "# come from your ESPHome secrets.yaml.",
            "",
        ]
    else:
        header = _snippet_header(chip, tag)
    out = "\n".join(header + lines).rstrip("\n") + "\n"
    devicename = re.search(r"^  devicename:\s*(\S+)", out, re.M)
    return {"ok": True, "tag": tag, "yaml": out, "secrets": _secrets(lines),
            "filename": f"{devicename.group(1)}.yaml" if board and devicename
            else f"wmbus-{chip.lower()}-snippet.yaml",
            "preset": CUSTOM_PRESET,
            # False = a whole configuration, which can also be saved to ESPHome.
            "snippet": board is None,
            # None = no ESP32 type chosen, so nothing was checked.
            "pin_check": {"esp": ESP_TYPES[esp_type]["name"],
                          "warnings": check_pins(esp_type, {k: v for v, k in used.items()})}
            if esp_type else None}


def _snippet_header(chip: str, tag: str) -> list[str]:
    return [
        f"# wM-Bus receiver ({chip}, own board) - generated by the wMBus MQTT Bridge",
        f"# add-on for esphome-wmbus-bridge-rawonly {tag}, from the pins entered there.",
        "# Paste everything below under the YAML that ESPHome's \"New device\" wizard",
        "# created for your board, then press Validate in ESPHome. The pins are not",
        "# checked against your wiring.",
        "#",
        "# Also change two blocks the wizard already wrote:",
        "#   api:   add   reboot_timeout: 0s       (an MQTT-only receiver must not",
        "#                                          restart when no HA API client is",
        "#                                          connected - the default does every 15 min)",
        "#   wifi:  add   power_save_mode: none",
        "",
    ]


# ── save to ESPHome ──────────────────────────────────────────────────────────

HA_CONFIG_DIR = Path(os.environ.get("WMBUS_HA_CONFIG_DIR", "/homeassistant"))
SECRET_KEY_RE = re.compile(r"""^(["']?)([A-Za-z0-9_]+)\1\s*:(?:\s|$)""")
SECRETS_INCLUDE_RE = re.compile(r"^<<\s*:\s*!include\s+[\"']?\.\./secrets\.yaml[\"']?\s*$")


class SaveError(ValueError):
    """The file was not written. `code` is what the WebUI translates."""

    def __init__(self, code: str, **extra):
        super().__init__(code)
        self.code = code
        self.extra = extra


def save_state(ha_config: Path | None = None) -> str:
    """"ok", "no_access" (Docker: no Home Assistant folder) or "no_esphome"."""
    base = ha_config or HA_CONFIG_DIR
    if not base.is_dir():
        return "no_access"
    return "ok" if (base / "esphome").is_dir() else "no_esphome"


def _secret_names(path: Path, parent: Path | None = None) -> set[str]:
    """Names of the entries in a secrets.yaml, without their values. ESPHome's
    own default file is one line including Home Assistant's secrets.yaml."""
    try:
        lines = path.read_text(encoding="utf-8-sig", errors="replace").splitlines()
    except OSError:
        return set()
    names: set[str] = set()
    for line in lines:
        m = SECRET_KEY_RE.match(line)
        if m:
            names.add(m.group(2))
        elif parent is not None and SECRETS_INCLUDE_RE.match(line):
            names |= _secret_names(parent)
    return names


def _taken(esphome: Path, name: str) -> bool:
    # A broken symlink does not "exist" but still blocks the name.
    return any(os.path.lexists(esphome / f"{name}{ext}") for ext in (".yaml", ".yml"))


def _free_name(esphome: Path, name: str) -> str:
    base = re.sub(r"-[0-9]{1,2}$", "", name)
    for n in range(2, 100):
        candidate = f"{base[:31 - len(str(n)) - 1].rstrip('-')}-{n}"
        if not _taken(esphome, candidate):
            return candidate
    return ""


def save(choices: dict, component_dir: Path | None = None,
         ha_config: Path | None = None) -> dict:
    """Generate and create the file. The YAML is built here from the choices, so
    the browser cannot have arbitrary text written into the folder."""
    result = generate(choices, component_dir)
    if result.get("snippet"):
        raise SaveError("custom")  # only the radio half: not a config by itself
    base = ha_config or HA_CONFIG_DIR
    state = save_state(base)
    if state != "ok":
        raise SaveError(state)
    esphome = base / "esphome"
    name = result["filename"][:-len(".yaml")]
    if not NAME_RE.match(name):
        raise SaveError("name")
    if _taken(esphome, name):
        raise SaveError("exists", filename=result["filename"],
                        suggest=_free_name(esphome, name))
    target = esphome / result["filename"]
    data = result["yaml"].encode("utf-8")
    try:
        # O_EXCL: the kernel refuses an existing file, also one that appeared
        # after the check above.
        fd = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o644)
    except FileExistsError:
        raise SaveError("exists", filename=result["filename"],
                        suggest=_free_name(esphome, name)) from None
    except OSError as exc:
        raise SaveError("write", detail=exc.strerror or "") from exc
    try:
        with os.fdopen(fd, "wb") as fh:
            fh.write(data)
            fh.flush()
            os.fsync(fh.fileno())
    except OSError as exc:
        # The file is ours (O_EXCL), so a half-written one can be removed.
        try:
            os.unlink(target)
        except OSError:
            pass
        raise SaveError("write", detail=exc.strerror or "") from exc
    have = _secret_names(esphome / "secrets.yaml", base / "secrets.yaml")
    return {"ok": True, "filename": result["filename"],
            "missing_secrets": [s for s in result["secrets"] if s not in have]}
