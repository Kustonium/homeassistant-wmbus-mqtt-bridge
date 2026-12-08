#!/usr/bin/env python3
"""The radio path's meter files, written in one process (07-meters.sh, 06-candidates.sh).

`refresh` replaces refresh_meter_files: the meter-NNNN files of the decode
pipeline's wmbusmeters, from options.json meters[] (or, in SEARCH, the
temporary search_<id> meters of the candidate cache), with the same files,
warnings and log lines, instead of about ten jq runs per meter.

`housekeeping` replaces prune_stale_candidates and
expire_stale_pending_previews, which the heartbeat ticker runs every
CANDIDATE_PRUNE_INTERVAL_SECONDS: candidate rows silent for longer than
--prune-after are removed with their preview value, state, attempt counter
and preview config, then preview states stuck in "pending" for longer than
--pending-timeout become "no_decode_result".

`previews` replaces sync_candidate_autodecode_files (a preview config per
registered candidate, ensure_candidate_autodecode with reload=false) and
prune_official_meter_previews (none for an id that is now a configured
meter), run one after the other on every pipeline start.

What bash keeps in shell variables, or still runs itself, comes back on
stdout, one line each, fields separated by 0x1F (which `read` keeps, so
empty fields survive; a newline in a value travels as 0x1E):
- refresh: "set VAR VALUE" (OFFICIAL_METERS_COUNT, EXTERNAL_METERS_COUNT,
  VENDOR_METERS_COUNT, and SEARCH_USING_TEMP_METERS
  and SEARCH_TEMP_METERS_LOADED when SEARCH loads its meters; the shell resets
  the count, the mode and the patterns first), "exclude ID PATTERNS" (METER_EXCLUDE_FIELDS),
  "search PHASE REASON" (write_search_status, which reads the SEARCH
  counters of the shell) and last "rc 0";
- previews: "preview RAW ID" (preview_decode_raw_if_requested for a preview
  config just written) and last "rc 0".
Logs and warnings go to stderr.
"""

from __future__ import annotations

import argparse
import datetime
import glob
import json
import os
import re
import sys
import tempfile
from typing import Any, Dict, List

import bridge_ledger as bl
import vendor_formats as vf
from wmbus_mbus import field_spec_lines

SEP = "\x1f"
NEWLINE = "\x1e"
EXTERNAL_PREFIX = "external_"
VENDOR_PREFIX = vf.PREFIX
# value_field: a decoded field name, as wmbusmeters writes them.
VALUE_FIELD_RE = re.compile(r"[A-Za-z0-9_]+")
# A meter with no_expire: true gets this among its exclude patterns; it
# matches no field and tells Discovery to drop expire_after (issue #193).
NO_EXPIRE_TOKEN = "@no_expire"


def accepted_external_drivers(status_file: str) -> tuple:
    """(enabled, {name: reason}) from custom_drivers.py's status file.

    reason is "" for a driver the external instance loads. No file, or one
    that does not parse, reads as "off": an external meter is then skipped,
    never handed to a wmbusmeters that would end on its unknown driver.
    """
    try:
        with open(status_file, encoding="utf-8") as fh:
            status = json.load(fh)
    except (OSError, ValueError):
        return False, {}
    if not isinstance(status, dict) or status.get("enabled") is not True:
        return False, {}
    names: Dict[str, str] = {}
    for v in status.get("drivers") or []:
        if isinstance(v, dict) and isinstance(v.get("name"), str):
            names.setdefault(v["name"], "" if v.get("ok") is True else str(v.get("reason") or "rejected"))
    return True, names


_JQ_TYPE = ((bool, "boolean"), (str, "string"), (list, "array"))


def jq_r_alt(obj: Any, key: str, default: str, err=None) -> str:
    """`$(echo "$json" | jq -r '.key // default')` for one value of `jq -c '.meters[]'`
    (`// empty`: default ""). A value that cannot be indexed is a jq error on
    stderr, and nothing printed. The command substitution drops trailing newlines."""
    if obj is None:
        return default
    if not isinstance(obj, dict):
        kind = next((name for t, name in _JQ_TYPE if isinstance(obj, t)), "number")
        print(f'jq: error (at <stdin>:1): Cannot index {kind} with string "{key}"',
              file=err if err is not None else sys.stderr, flush=True)
        return ""
    v = obj.get(key)
    if v is None or v is False:
        return default
    return (v if isinstance(v, str) else bl._jq_pretty(v)).rstrip("\n")


def _bash_lines(path: str) -> List[str]:
    """The lines `while read` hands over: an unterminated last line is not."""
    try:
        with open(path, "rb") as fh:
            data = fh.read()
    except OSError:
        return []
    lines = data.split(b"\n")
    lines.pop()  # "" after the final newline, or the unterminated last line
    return [bl._s(ln) for ln in lines]


def _jq_length(x: Any) -> Any:
    """jq's length; None when jq fails (a boolean)."""
    if x is None:
        return 0
    if x is True or x is False:
        return None
    if isinstance(x, (str, list, dict)):
        return len(x)
    return abs(x)  # a number


class Tool:
    def __init__(self, a: argparse.Namespace, out=None, err=None) -> None:
        self.a = a
        self.out = out if out is not None else sys.stdout
        self.err = err if err is not None else sys.stderr

    def emit(self, *fields: str) -> None:
        self.out.write(SEP.join(f.replace("\n", NEWLINE) for f in fields) + "\n")
        self.out.flush()

    def warn(self, msg: str) -> None:
        print(f"[wmbus-bridge][WARN] {msg}", file=self.err, flush=True)

    def log(self, level: str, msg: str) -> None:
        """log, log_verbose and log_debug, on stderr: stdout carries the values for bash."""
        ll = self.a.loglevel
        if level == "info" or ll == "debug" or (level == "verbose" and ll == "verbose"):
            print(f"[wmbus-bridge] {msg}", file=self.err, flush=True)


class MeterFiles(Tool):
    """refresh_meter_files."""

    def options(self) -> Any:
        try:
            with open(self.a.options, "rb") as fh:
                values = bl.jq_values(bl._s(fh.read()))
        except OSError:
            return None
        return values[0] if values else None

    def run(self) -> int:
        a = self.a
        dirs = [a.meter_dir] + ([a.external_meter_dir] if a.external_meter_dir else []) \
            + ([a.vendor_meter_dir] if a.vendor_meter_dir else [])
        for d in dirs:
            for path in glob.glob(os.path.join(d, "meter-*")):
                try:
                    os.unlink(path)
                except OSError:
                    pass
        self.external_count = 0
        self.vendor_count = 0
        opts = self.options() if os.path.isfile(a.options) else None
        meters = opts.get("meters") if isinstance(opts, dict) else None
        configured = 0
        if isinstance(opts, dict) and meters is not None and meters is not False:
            n = _jq_length(meters)
            if n is not None and n > 0:
                configured = n
        count = 0
        if configured == 0 and a.search_mode == "true" and a.search_expected != "0":
            cached = self.search_meters()
            if cached is not None and cached > 0:
                self.emit("set", "SEARCH_USING_TEMP_METERS", "true")
                self.emit("set", "SEARCH_TEMP_METERS_LOADED", str(cached))
                self.warn(f"No user meters configured -> SEARCH MODE (temporary cached candidates={cached}, "
                          f"expected={a.search_expected} m3, tolerance={a.search_tolerance} m3).")
                self.warn(f"SEARCH MODE uses cached candidates from {a.search_candidates_file}. Remove that "
                          "file or disable search_mode to return to pure LISTEN MODE.")
                self.emit("search", "search", "loaded_temp_meters")
            else:
                self.warn("No meters configured -> SEARCH DISCOVERY MODE.")
                self.warn("SEARCH MODE needs decoded JSON values, but there are no cached candidates yet.")
                self.warn("The bridge will collect id+driver candidates first. Let it run long enough to hear "
                          "meters; restart later to decode cached candidates and compare m3 values.")
                self.emit("search", "collecting", "no_cached_candidates")
        elif configured == 0:
            self.warn("No meters configured -> LISTEN MODE (will log DLL-ID + suggested driver).")
            self.emit("search", "listen", "listen_mode")
        else:
            entries = meters if isinstance(meters, list) else list(meters.values()) \
                if isinstance(meters, dict) else []
            count = self.configured_meters(entries)
            if count > 0:
                self.emit("search", "configured", "official_meters_configured")
            else:
                self.warn("Configured meters exist in options.json, but none produced a valid wmbusmeters "
                          "meter file -> LISTEN MODE.")
                self.emit("search", "listen", "configured_meters_invalid")
        self.emit("set", "OFFICIAL_METERS_COUNT", str(count))
        self.emit("set", "EXTERNAL_METERS_COUNT", str(self.external_count))
        self.emit("set", "VENDOR_METERS_COUNT", str(self.vendor_count))
        self.emit("rc", "0")
        return 0

    def search_meters(self) -> Any:
        """create_search_meter_files_from_cache: the number of files, None without a cache."""
        path = self.a.search_candidates_file
        if not os.path.isfile(path):
            return None
        i = 0
        for line in _bash_lines(path):
            mid, driver = bl._bash_read_tabs(line, 2)
            mid = bl.normalize_id(mid)
            if not re.fullmatch(r"[0-9A-Fa-f]{8}", mid):
                continue
            if not re.fullmatch(r"[A-Za-z0-9_]+", driver):
                driver = "auto"
            i += 1
            body = f"name=search_{mid}\nid={mid.lower()}\n"
            if driver != "auto":
                body += f"driver={driver}\n"
            self.write(os.path.join(self.a.meter_dir, "meter-%04d" % i), body)
        return i

    def configured_meters(self, entries: List[Any]) -> int:
        excludes: Dict[str, str] = {}
        loaded = 0
        external = 0
        vendor = 0
        vendor_status = vf.read_status(self.a.vendor_status) if self.a.vendor_status else {}
        ext_enabled, ext_names = (False, {})
        if self.a.external_drivers_status:
            ext_enabled, ext_names = accepted_external_drivers(self.a.external_drivers_status)
        # Tauron/KPL ids wmbusmeters rejected under amiplus (07-meters.sh
        # _kpl_amiplus_rejected): their meter file says sanxing.
        kpl_sanxing = set()
        if self.a.kpl_sanxing_file:
            try:
                with open(self.a.kpl_sanxing_file, encoding="utf-8", errors="replace") as fh:
                    kpl_sanxing = {ln.split("\t", 1)[0].strip().upper() for ln in fh if ln.strip()}
            except OSError:
                pass
        for m in entries:
            name = jq_r_alt(m, "id", "meter", self.err)
            driver = jq_r_alt(m, "type", "auto", self.err)
            driver_other = jq_r_alt(m, "type_other", "", self.err)
            mid_raw = jq_r_alt(m, "meter_id", "", self.err)
            key = jq_r_alt(m, "key", "", self.err)
            excl = jq_r_alt(m, "exclude_fields", "", self.err).replace(",", " ")
            vfield = jq_r_alt(m, "value_field", "", self.err).strip()
            calc = jq_r_alt(m, "calculated_fields", "", self.err)
            stat = jq_r_alt(m, "static_fields", "", self.err)
            # Read with the others, as 07-meters.sh does (same jq errors).
            no_expire = jq_r_alt(m, "no_expire", "false", self.err) == "true"
            if not key or key == "null":
                key = ""
            elif not re.fullmatch(r"[A-Fa-f0-9]{32}", key):
                self.warn(f"Invalid key for '{name}' -> skipping (expected empty or 32 hex chars, got: '{key}')")
                continue
            if not driver or driver == "null":
                driver = "auto"
            if driver == "other":
                if not driver_other or driver_other == "null":
                    self.warn(f"type=other but type_other is empty for '{name}' -> skipping")
                    continue
                driver = driver_other
            mid = bl.normalize_id(mid_raw)
            if not mid:
                self.warn(f"Invalid meter_id for '{name}' -> skipping (got: '{mid_raw}')")
                continue
            if driver == "amiplus" and mid.upper() in kpl_sanxing:
                self.log("info", f"meter: {name} id={mid}: Tauron/KPL meter, driver amiplus -> sanxing "
                                 f"(see _kpl_amiplus_rejected)")
                driver = "sanxing"
            # An external_* driver is loaded only by the external instance:
            # the main wmbusmeters would end on a driver it does not know,
            # taking every other meter with it.
            is_external = driver.startswith(EXTERNAL_PREFIX)
            if is_external:
                skip = ""
                if not self.a.external_meter_dir or not ext_enabled:
                    skip = "custom drivers are off (custom_drivers_enabled)"
                elif driver not in ext_names:
                    skip = "no such driver was uploaded"
                elif ext_names[driver]:
                    skip = f"the driver did not pass the check ({ext_names[driver]})"
                if skip:
                    self.warn(f"meter '{name}' id={mid} uses external driver {driver}, but {skip} -> skipping")
                    continue
            # A vendor_* format (vendor_formats.py) is decoded by the add-on
            # itself, never by wmbusmeters - unless wmbusmeters has learnt it
            # meanwhile: then the meter is written for wmbusmeters with the
            # driver it picked for the format's probe telegram.
            is_vendor = driver.startswith(VENDOR_PREFIX)
            if is_vendor:
                where, why = vf.route(driver, vendor_status, self.a.vendor_formats_dir) \
                    if self.a.vendor_meter_dir else ("skip", "vendor formats are not available here")
                if where == "skip":
                    self.warn(f"meter '{name}' id={mid} uses vendor format {driver}, but {why} -> skipping")
                    continue
                if where == "upstream":
                    self.log("info", f"meter: {name} id={mid}: wmbusmeters now decodes {driver} itself "
                                     f"(driver {why}), the add-on's own decoder is not used")
                    driver, is_vendor = why, False
            low = mid.lower()
            if excl == "null":
                excl = ""
            # no_expire travels as a token among the exclude patterns
            # (METER_NO_EXPIRE_TOKEN in 08-discovery-helpers.sh).
            if no_expire:
                excl = f"{excl} {NO_EXPIRE_TOKEN}" if excl else NO_EXPIRE_TOKEN
            if excl:
                excludes[low] = excl
                self.emit("exclude", low, excl)
            if vfield and vfield != "null" and VALUE_FIELD_RE.fullmatch(vfield):
                self.emit("value", low, vfield)
            calc_lines = field_spec_lines(calc, mid, "calculate_", "calculated_fields", self.warn) \
                if calc and calc != "null" else []
            stat_lines = field_spec_lines(stat, mid, "field_", "static_fields", self.warn) \
                if stat and stat != "null" else []
            loaded += 1
            # The name per configured id, for matching a decoded telegram whose
            # JSON "id" is not the configured address (a radio module on a meter,
            # e.g. Engelmann FAW: the address is the module's, "id" the meter's).
            self.emit("name", low, name)
            body = [f"name={name}", f"id={low}"]
            if key:
                body.append(f"key={key}")
            if driver != "auto":
                body.append(f"driver={driver}")
            body += stat_lines + calc_lines
            if is_external:
                external += 1
                os.makedirs(self.a.external_meter_dir, exist_ok=True)
                target = os.path.join(self.a.external_meter_dir, "meter-%04d" % external)
            elif is_vendor:
                vendor += 1
                os.makedirs(self.a.vendor_meter_dir, exist_ok=True)
                target = os.path.join(self.a.vendor_meter_dir, "meter-%04d" % vendor)
            else:
                target = os.path.join(self.a.meter_dir, "meter-%04d" % (loaded - external - vendor))
            self.write(target, "".join(ln + "\n" for ln in body))
            if excludes.get(low):
                self.log("info", f"meter: {name} id={mid} driver={driver} exclude_fields={excludes[low]}")
            else:
                self.log("info", f"meter: {name} id={mid} driver={driver}")
        self.external_count = external
        self.vendor_count = vendor
        return loaded

    @staticmethod
    def write(path: str, text: str) -> None:
        with open(path, "wb") as fh:
            fh.write(bl._b(text))


class Previews(Tool):
    """sync_candidate_autodecode_files, then prune_official_meter_previews."""

    def run(self) -> int:
        a = self.a
        files = bl.CandidateFiles(a.candidates_file, "", a.recent_raw_file, "", "",
                                  a.preview_meter_dir, a.meter_dir)
        if os.path.isfile(a.candidates_file):
            for line in _bash_lines(a.candidates_file):
                mid, driver, type_line, _ = bl._bash_read_tabs(line, 4)
                mid = bl.normalize_id(mid)
                if not re.fullmatch(r"[0-9A-Fa-f]{8}", mid):
                    continue
                bl.ensure_autodecode(files, mid, driver or "auto", type_line, "false", a.preview_state_file,
                                     a.attempts_dir, self.log, self.request)
        self.prune()
        self.emit("rc", "0")
        return 0

    def request(self, *fields: str) -> None:
        if fields and fields[0] == "preview":
            self.emit(*fields)

    def prune(self) -> None:
        a = self.a
        if not os.path.isdir(a.meter_dir):
            return
        for mf in sorted(bl.meter_files(a.meter_dir)):
            if not os.path.isfile(mf):
                continue
            first = next((ln for ln in bl._read_lines(mf) if ln.startswith(b"id=")), None)
            if first is None:
                continue
            mid = bl._ascii_upper(bl._s(first).split("=")[1])
            if not re.fullmatch(r"[0-9A-Fa-f]{8}", mid):
                continue
            pf = os.path.join(a.preview_meter_dir, f"meter-preview-{mid}")
            if os.path.isfile(pf):
                for p in (pf, os.path.join(a.attempts_dir, mid)):
                    try:
                        os.unlink(p)
                    except OSError:
                        pass
                self.log("info", f"pruned orphaned meter-preview-{mid} (now official configured meter)")


def _iso_age_over(ts: str, now: datetime.datetime, max_age: int) -> bool:
    """The age test of the python programs bash ran: naive times are UTC."""
    try:
        d = datetime.datetime.fromisoformat(ts.strip())
    except ValueError:
        return False
    if d.tzinfo is None:
        d = d.replace(tzinfo=datetime.timezone.utc)
    return (now - d).total_seconds() > max_age


def _seconds(text: str, default: int) -> int:
    return int(text) if re.fullmatch(r"[0-9]+", text or "") else default


class Housekeeping(Tool):
    """prune_stale_candidates, then expire_stale_pending_previews."""

    def run(self) -> int:
        self.prune()
        self.expire()
        self.emit("rc", "0")
        return 0

    def prune(self) -> None:
        a = self.a
        path = a.candidates_file
        max_age = _seconds(a.prune_after, 86400)
        if not os.path.isfile(path):
            return
        now = datetime.datetime.now(datetime.timezone.utc)
        dropped: List[str] = []
        with bl.locked(path):
            fd, tmp = tempfile.mkstemp(prefix=os.path.basename(path) + ".tmp.", dir=os.path.dirname(path) or ".")
            try:
                with open(path, "r", encoding="utf-8", errors="replace") as f, \
                        os.fdopen(fd, "w", encoding="utf-8") as out:
                    for line in f:
                        row = line.rstrip("\n")
                        if not row:
                            continue
                        cols = row.split("\t")
                        if len(cols) >= 4 and _iso_age_over(cols[3], now, max_age):
                            dropped.append(cols[0])
                        else:
                            out.write(row + "\n")
                os.replace(tmp, path)
            except BaseException:
                try:
                    os.unlink(tmp)
                except OSError:
                    pass
                raise
        for mid in dropped:
            mid = bl.normalize_id(mid)
            if not re.fullmatch(r"[0-9A-Fa-f]{8}", mid):
                continue
            bl.tsv_remove(a.candidate_values_file, mid)
            bl.tsv_remove(a.preview_state_file, mid)
            for p in (os.path.join(a.attempts_dir, mid), os.path.join(a.preview_meter_dir, f"meter-preview-{mid}")):
                try:
                    os.unlink(p)
                except OSError:
                    pass
            self.log("info", f"pruned stale candidate {mid} (no telegram for >{max_age // 3600}h)")

    def expire(self) -> None:
        a = self.a
        path = a.preview_state_file
        max_age = _seconds(a.pending_timeout, 300)
        if not os.path.isfile(path):
            return
        now = datetime.datetime.now(datetime.timezone.utc)
        with open(path, "r", encoding="utf-8", errors="replace") as f:
            stuck = [cols[0] for cols in (ln.rstrip("\n").split("\t") for ln in f)
                     if len(cols) >= 3 and cols[1] == "pending" and _iso_age_over(cols[2], now, max_age)]
        for mid in stuck:
            mid = bl.normalize_id(mid)
            if not re.fullmatch(r"[0-9A-Fa-f]{8}", mid):
                continue
            # Read again right before writing: a frame may have ended the state meanwhile.
            states = [bl._s(ln).split("\t")[1] if "\t" in bl._s(ln) else ""
                      for ln in bl._read_lines(path) if bl._first_field(ln) == bl._b(mid)]
            if not states or states[-1] != "pending":
                continue
            bl.set_preview_state(path, a.attempts_dir, mid, "no_decode_result")
            self.log("info", f"preview {mid}: stuck pending for >{max_age // 60}min without a telegram, "
                             "marked no_decode_result")


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    sub = ap.add_subparsers(dest="mode", required=True)
    r = sub.add_parser("refresh", help="refresh_meter_files")
    for name in ("options", "meter-dir", "search-candidates-file"):
        r.add_argument(f"--{name}", required=True)
    for name in ("search-mode", "search-expected", "search-tolerance", "loglevel", "kpl-sanxing-file",
                 "external-meter-dir", "external-drivers-status",
                 "vendor-meter-dir", "vendor-status", "vendor-formats-dir"):
        r.add_argument(f"--{name}", default="")
    p = sub.add_parser("previews", help="sync_candidate_autodecode_files + prune_official_meter_previews")
    for name in ("candidates-file", "recent-raw-file", "preview-state-file", "meter-dir", "preview-meter-dir",
                 "attempts-dir"):
        p.add_argument(f"--{name}", required=True)
    p.add_argument("--loglevel", default="")
    h = sub.add_parser("housekeeping", help="prune_stale_candidates + expire_stale_pending_previews")
    for name in ("candidates-file", "candidate-values-file", "preview-state-file", "preview-meter-dir",
                 "attempts-dir"):
        h.add_argument(f"--{name}", required=True)
    for name in ("prune-after", "pending-timeout", "loglevel"):
        h.add_argument(f"--{name}", default="")
    a = ap.parse_args(argv)
    return {"refresh": MeterFiles, "previews": Previews, "housekeeping": Housekeeping}[a.mode](a).run()


if __name__ == "__main__":
    sys.exit(main())
