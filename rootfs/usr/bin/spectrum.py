#!/usr/bin/env python3
"""Spectrum analyzer tab (#spectrum): what a board's scanner sends, read back.

A board with `spectrum_scanner: true` (SX1262, LR1121, CC1101) sweeps a frequency range
on request and publishes, every 250 ms (once a second in the first builds):

  wmbus/<board>/spectrum        {"t", "ms", "seq", "f0_khz", "step_khz", "n",
                                 "sweeps", "max": base64, "avg": base64}
  wmbus/<board>/spectrum/state  {"available", "state": "idle|scanning",
                                 "f_start_khz", "f_stop_khz", "step_khz",
                                 "bw_hz", "left_s", "error"}   (retained)

One byte per point: round(dBm) + 160, 0 = -160 dBm or less. `max` is the
highest level of the sweeps in that frame, `avg` their mean (in mW). `t` is
epoch seconds, `ms` the milliseconds within it, `seq` the frame number of the
scan; a frame without `ms` is a whole second.

This module only reads: it decodes the frames esp_books.SpectrumBook keeps,
finds the transmitters in them and says how far each one is from its wM-Bus
channel. The add-on sends nothing here; the command goes out in webui.py.
"""

from __future__ import annotations

import base64
import math
import statistics

# wM-Bus channels (EN 13757-4): S1/S2 and T2 on 868.30 MHz, T1/C1 on 868.95.
CHANNELS = ((868300, "S1"), (868950, "T1/C1"))
# Frequency tolerance of the meter's transmitter: +-60 ppm of 868.95 MHz is
# about 52 kHz, the receiver's +-85 ppm about 74 kHz (TI AN1076).
OK_KHZ = 52
EDGE_KHZ = 74
# A transmitter = points that rise this far above the noise floor.
PEAK_DB = 15
# A sweep passes a frame of a few ms at one spot, so one burst is 1-3 points
# somewhere on the meter's signal: no verdict and no YAML below this many
# seconds with a burst.
MIN_FLASHES = 3
# T1, C1 and S1 are sent as two tones, nominally 50 kHz below and above the
# carrier. Two runs of points this far apart, with the middle this close to a
# channel, are the two tones of one meter there.
TONES_KHZ = (90, 110)
TONES_MID_KHZ = 30
# What the board accepts (KONTRAKT, firmware side).
RANGE_KHZ = (863000, 870000)
MAX_POINTS = 201
DURATION_S = (10, 900)
KEEP_S = 900  # 15 minutes of frames per board, in memory only
# Waterfall rows sent with the page; the tab adds newer ones from the live
# file (frame_rows) and keeps this many. 300 rows = 75 s at four frames a second.
WF_ROWS = 300
# Naming a transmitter (meter_guess): a flash and a frame another board
# received within MATCH_S seconds of it count as one hit; a meter is named when
# it has at least MIN_HITS hits, matches at least half the flashes and has
# twice the hits of the next meter. Fewer hits = candidates only.
MATCH_S = 1
MIN_HITS = 3


def decode(b64: str) -> list[int]:
    """Bytes of one line -> dBm per point (0 -> -160)."""
    try:
        raw = base64.b64decode(str(b64 or ""), validate=True)
    except (ValueError, TypeError):
        return []
    return [b - 160 for b in raw]


def encode(levels) -> str:
    """dBm per point -> base64 (for tests and the demo feed)."""
    return base64.b64encode(bytes(max(0, min(255, round(v) + 160)) for v in levels)).decode()


def valid_frame(f: object) -> bool:
    if not isinstance(f, dict):
        return False
    try:
        n = int(f.get("n"))
        int(f.get("f0_khz"))
        step = int(f.get("step_khz"))
    except (TypeError, ValueError):
        return False
    return 1 <= n <= MAX_POINTS and step > 0 and len(decode(f.get("max"))) == n


def check_command(f_start: int, f_stop: int, step: int, duration: int) -> str:
    """Why the board would refuse this scan, or "" when it takes it."""
    if not (RANGE_KHZ[0] <= f_start < f_stop <= RANGE_KHZ[1]):
        return f"range must lie within {RANGE_KHZ[0]}-{RANGE_KHZ[1]} kHz"
    if step <= 0 or (f_stop - f_start) // step + 1 > MAX_POINTS:
        return f"at most {MAX_POINTS} points"
    if not (DURATION_S[0] <= duration <= DURATION_S[1]):
        return f"duration must be {DURATION_S[0]}-{DURATION_S[1]} s"
    return ""


def nearest_channel(f_khz: float) -> tuple[int, str]:
    return min(CHANNELS, key=lambda c: abs(f_khz - c[0]))


def status(offset_khz: float) -> str:
    a = abs(offset_khz)
    if a <= OK_KHZ:
        return "ok"
    if a <= EDGE_KHZ:
        return "edge"
    return "off"


def _mw(dbm: float) -> float:
    return 10 ** (dbm / 10)


def frame_time(f: dict) -> float:
    """When the board measured a frame, in epoch seconds (ms included)."""
    try:
        t = float(f.get("t") or 0)
    except (TypeError, ValueError):
        t = 0.0
    if t <= 0:
        try:
            return float(f.get("_rx") or 0)
        except (TypeError, ValueError):
            return 0.0
    try:
        return t + float(f.get("ms") or 0) / 1000
    except (TypeError, ValueError):
        return t


def same_grid(frames: list[dict]) -> list[dict]:
    """The frames of the latest scan settings (start, step, points)."""
    frames = [f for f in frames if valid_frame(f)]
    if not frames:
        return []
    last = frames[-1]
    key = (int(last["f0_khz"]), int(last["step_khz"]), int(last["n"]))
    return [f for f in frames if (int(f["f0_khz"]), int(f["step_khz"]), int(f["n"])) == key]


def aggregate(frames: list[dict]) -> dict | None:
    """Max-hold and mean of one grid's frames."""
    frames = same_grid(frames)
    if not frames:
        return None
    last = frames[-1]
    n = int(last["n"])
    rows = [decode(f["max"]) for f in frames]
    avgs = [decode(f.get("avg")) for f in frames]
    avgs = [a for a in avgs if len(a) == n]
    hold = [max(r[i] for r in rows) for i in range(n)]
    mean = ([round(10 * math.log10(sum(_mw(a[i]) for a in avgs) / len(avgs)), 1) for i in range(n)]
            if avgs else [])
    times = [frame_time(f) for f in frames]
    return {"f0_khz": int(last["f0_khz"]), "step_khz": int(last["step_khz"]), "n": n,
            "frames": len(frames), "seconds": len({int(t) for t in times}),
            "rows": rows, "times": times, "ids": [int(f.get("_id") or 0) for f in frames],
            "b64": [str(f.get("max") or "") for f in frames], "max": hold, "avg": mean}


def _tone_middle(a: list[int], b: list[int], f0: int, step: int) -> float | None:
    """The carrier (kHz) if runs a and b hold the two tones of one meter on a
    wM-Bus channel: the middle nearest to the channel, or None."""
    mids = [f0 + step * (i + j) / 2 for i in a for j in b
            if TONES_KHZ[0] <= abs(j - i) * step <= TONES_KHZ[1]]
    mids = [m for m in mids if abs(m - nearest_channel(m)[0]) <= TONES_MID_KHZ]
    return min(mids, key=lambda m: abs(m - nearest_channel(m)[0])) if mids else None


def _join_tones(runs: list[list[int]], hold: list[int], f0: int, step: int) -> list[tuple[list[int], float]]:
    """(points, frequency) per transmitter. A run whose own frequency is out of
    tolerance joins the run holding its other tone; the rest stay as they are."""
    def centre(run):
        w = [_mw(hold[i]) for i in run]
        return f0 + step * sum(i * wi for i, wi in zip(run, w)) / sum(w)

    out = [(run, centre(run)) for run in runs]
    k = 0
    while k + 1 < len(out):
        (a, fa), (b, fb) = out[k], out[k + 1]
        mid = None
        if any(status(f - nearest_channel(f)[0]) != "ok" for f in (fa, fb)):
            mid = _tone_middle(a, b, f0, step)
        if mid is None:
            k += 1
            continue
        both = a + b
        # Nothing between the tones: the carrier is in their middle, however
        # unequal the two were caught. Otherwise the centroid of all points.
        pts = [f0 + step * i for i in both]
        f = centre(both) if any(abs(p - mid) <= 2 * step for p in pts) else mid
        out[k:k + 2] = [(both, f)]
    return out


def find_peaks(agg: dict | None) -> list[dict]:
    """Transmitters in the max-hold: runs of points PEAK_DB above the noise.

    Noise = median of the max-hold (most of a 1 MHz range is empty). Adjacent
    points above the threshold are one transmitter; its frequency is the
    centroid in mW, so a two-tone FSK signal lands between its tones. Tones
    caught as two separate runs are joined (_join_tones). With fewer than
    MIN_FLASHES bursts the status is "few": too little to judge the offset.
    """
    if not agg:
        return []
    hold, f0, step = agg["max"], agg["f0_khz"], agg["step_khz"]
    noise = statistics.median(hold)
    thr = noise + PEAK_DB
    runs, cur = [], []
    for i, v in enumerate(hold):
        if v >= thr:
            cur.append(i)
        elif cur:
            runs.append(cur)
            cur = []
    if cur:
        runs.append(cur)
    out = []
    for run, f in _join_tones(runs, hold, f0, step):
        ch, name = nearest_channel(f)
        off = f - ch
        # Counted in seconds: one burst spans several 250 ms frames, and the
        # meter naming matches whole seconds anyway.
        flash_t = sorted({int(t) for r, t in zip(agg["rows"], agg.get("times") or [0] * len(agg["rows"]))
                          if max(r[i] for i in run) >= thr})
        flashes = len(flash_t)
        out.append({
            "f_khz": round(f, 1),
            "lo_khz": f0 + step * run[0], "hi_khz": f0 + step * run[-1],
            "channel_khz": ch, "channel": name,
            "offset_khz": round(off, 1), "ppm": round(off / ch * 1e6),
            "max_dbm": max(hold[i] for i in run), "flashes": flashes,
            "status": status(off) if flashes >= MIN_FLASHES else "few",
            "_flash_t": flash_t,
        })
    return out


def rx_epoch(rec: dict) -> int:
    """When a board received a frame: its own clock (received_at, SNTP), else
    when the add-on got the message."""
    import datetime
    v = rec.get("received_at")
    if isinstance(v, str) and v:
        try:
            return int(datetime.datetime.fromisoformat(v.replace("Z", "+00:00")).timestamp())
        except ValueError:
            pass
    try:
        return int(rec.get("bridge_rx_time") or 0)
    except (TypeError, ValueError):
        return 0


def name_peak(peak: dict, events: list) -> None:
    """Which meter a transmitter probably is, from frames other boards received
    at the same seconds (events: (epoch, meter id, mode)). The scanner itself
    decodes nothing; a meter nobody else hears (far off its channel) stays
    unnamed."""
    flashes = peak.get("_flash_t") or []
    if not flashes or not events:
        return
    modes = ("S1",) if peak["channel"] == "S1" else ("T1", "C1")
    hits: dict = {}
    for ft in flashes:
        seen = {m for t, m, md in events if abs(t - ft) <= MATCH_S and m and (not md or md.upper() in modes)}
        for m in seen:
            hits[m] = hits.get(m, 0) + 1
    if not hits:
        return
    ranked = sorted(hits.items(), key=lambda kv: (-kv[1], kv[0]))
    best, n = ranked[0]
    second = ranked[1][1] if len(ranked) > 1 else 0
    if n >= MIN_HITS and n * 2 >= len(flashes) and n >= 2 * second:
        peak["meter"] = {"id": best, "hits": n, "flashes": len(flashes)}
    else:
        peak["meter_candidates"] = [{"id": m, "hits": h} for m, h in ranked[:3]]


def yaml_frequency(f_khz: float) -> str:
    """The `frequency:` value the board YAML generator writes for this peak:
    rounded to 10 kHz (the 234 kHz filter leaves +-58 kHz of margin)."""
    import esp_yaml
    return esp_yaml._format_value("frequency", f"{round(f_khz / 10) / 100:.2f}",
                                  {"type": "float", "min": 300.0, "max": 928.0})


def yaml_block(f_khz: float, listen_mode: str = "t1") -> str:
    """What to put under wmbus_radio:, in the generator's own syntax."""
    return "\n".join([
        "wmbus_radio:",
        "  # ... rest unchanged ...",
        f"  listen_mode: {listen_mode}",
        f"  frequency: {yaml_frequency(f_khz)}   # measured {f_khz / 1000:.3f} MHz",
        "  # long_gfsk_packets: true   # only for frames > 150 B (three-phase electricity meter)",
    ])


def board_view(entry: dict | None, now: float, events: list | None = None) -> dict:
    """One board for the tab: its state, the last frames, peaks, YAML."""
    entry = entry if isinstance(entry, dict) else {}
    frames = [f for f in (entry.get("frames") or []) if isinstance(f, dict)
              and now - frame_time(f) <= KEEP_S]
    agg = aggregate(frames)
    peaks = find_peaks(agg)
    for p in peaks:
        name_peak(p, events or [])
        p.pop("_flash_t", None)
        # Near 868.30 a peak may be an S1 meter on its channel, or a T1 meter
        # sending far off 868.95 (both seen in the field): the scan cannot
        # tell them apart, so the YAML for T1 there is offered too.
        if p["status"] != "few" and (p["status"] != "ok" or p["channel"] == "S1"):
            p["yaml_frequency"] = yaml_frequency(p["f_khz"])
            p["yaml"] = yaml_block(p["f_khz"])
    view = {"state": entry.get("state") or {}, "peaks": peaks}
    if agg:
        # The waterfall: the newest WF_ROWS frames, oldest first, as the board
        # sent them (base64); the tab decodes them and appends live rows.
        view.update({k: agg[k] for k in ("f0_khz", "step_khz", "n", "frames", "seconds", "max", "avg")})
        view["rows"] = agg["b64"][-WF_ROWS:]
        view["row_ids"] = agg["ids"][-WF_ROWS:]
        view["last_id"] = agg["ids"][-1] if agg["ids"] else 0
        view["last_t"] = frames[-1].get("t") if frames else None
    return view


def frame_rows(entry: dict | None, after_id: int) -> dict:
    """The live poll: the board's state and its frames newer than after_id, on
    the grid of its newest frame. grid tells the tab when the scan settings
    changed, so it reloads the whole page instead of mixing rows."""
    entry = entry if isinstance(entry, dict) else {}
    frames = same_grid([f for f in (entry.get("frames") or []) if isinstance(f, dict)])
    out: dict = {"state": entry.get("state") or {}, "rows": []}
    if not frames:
        return out
    last = frames[-1]
    out["grid"] = [int(last["f0_khz"]), int(last["step_khz"]), int(last["n"])]
    out["last_id"] = int(last.get("_id") or 0)
    out["rows"] = [{"id": int(f.get("_id") or 0), "t": round(frame_time(f), 3), "max": f.get("max"),
                    "sweeps": f.get("sweeps")}
                   for f in frames if int(f.get("_id") or 0) > after_id]
    return out
