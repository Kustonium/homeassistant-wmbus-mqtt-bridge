# Architecture

Technical description of **wMBus MQTT Bridge** for maintainers, contributors,
and upstream `wmbusmeters` developers who want to understand what this project
adds around `wmbusmeters`.

This is not an installation guide. User documentation lives in
[`README.en.md`](README.en.md) and the other language guides. Build, test, and
release mechanics live in [`DEVELOPMENT.md`](DEVELOPMENT.md).

## 1. System at a glance

The project moves wM-Bus decoding away from the radio receiver and onto the
Home Assistant host. An ESP receiver captures radio frames and publishes their
RAW hexadecimal representation to MQTT. The bridge passes those frames to an
unmodified, pinned `wmbusmeters` binary through `stdin:hex`, then turns the JSON
output into MQTT state, Home Assistant Discovery, and diagnostic state for the
WebUI.

```mermaid
flowchart LR
    M["wM-Bus meters"] -->|radio telegram| E["ESP receiver"]
    E -->|"RAW HEX: wmbus/device/telegram"| B["MQTT broker"]
    E -.->|"RX metadata: wmbus/device/rx"| B
    B -->|RAW HEX| W["wmbusmeters stdin:hex"]
    W -->|decoded JSON| R["bridge runtime"]
    R -->|state + Discovery| B
    B --> H["Home Assistant"]
    R --> S["runtime state files"]
    S --> U["WebUI"]
```

### Responsibility boundary

| Component | Owns | Does not own |
|---|---|---|
| ESP receiver | RF reception, RAW HEX publication, optional reception diagnostics | meter drivers, AES keys, decoded values |
| MQTT broker | transport between receivers, bridge, and Home Assistant | interpretation of telegrams |
| `wmbusmeters` | frame parsing, decryption, driver selection, built-in and XMQ drivers, decoded field names and values | MQTT orchestration, Home Assistant entities, WebUI state |
| Bridge runtime | broker selection, `wmbusmeters` processes and config files, candidate workflow, state publication, Discovery, lifecycle | vendor-specific decode logic already owned by `wmbusmeters` |
| WebUI | configuration, comparison tools, and visibility into bridge state | automatic decisions about which driver or value is correct |
| Home Assistant | storing add-on options and creating entities from MQTT Discovery | wM-Bus decoding |

The most important rule is that **`wmbusmeters` remains the decoder**. This
project does not replace its built-in drivers, reinterpret manufacturer data,
or maintain a parallel decoder. A field shown by the bridge came from
`wmbusmeters`; if upstream emits no field, the bridge does not invent one.

## 2. What this project adds around wmbusmeters

The upstream program can already receive and decode wM-Bus telegrams. This
project supplies the surrounding application needed for a receiver fleet and
Home Assistant:

- MQTT RAW HEX input instead of a radio dongle attached to the decoder host;
- generation of `wmbusmeters.conf` and per-meter files from add-on options;
- server-side AES-key storage and delivery to `wmbusmeters`;
- continuous decoding for configured meters and continuous discovery of
  unconfigured meters;
- MQTT state and Home Assistant Discovery publication;
- a WebUI for LISTEN, ADD, client-side value filtering, driver comparison,
  diagnostics, and settings; the legacy SEARCH backend remains available but
  hidden from normal navigation;
- persistent operational state, reception statistics, error classification,
  soft reload, and restart handling;
- optional diagnostics from one or more ESP receivers.

This split keeps the ESP firmware independent of meter models. Adding a driver
or changing a key does not require reflashing a receiver. Decoder upgrades are
container upgrades and can be tested centrally against recorded telegrams.

### Why decode centrally

The alternative is to compile the decoder and meter drivers into every ESP.
That can be appropriate for a standalone receiver, but it couples radio
firmware to a large and changing decoder. This project makes a different
trade-off:

| Concern | Decoder on every ESP | This architecture |
|---|---|---|
| New or changed driver | rebuild and reflash receiver firmware | rebuild the central image; receivers stay unchanged |
| ESPHome/toolchain change | can break the embedded decoder build | cannot change server-side decode behavior |
| Keys and meter configuration | distributed across receiver nodes | stored once on the server |
| Flash/RAM usage | grows with decoder and driver set | receiver footprint stays independent of supported meters |
| Troubleshooting | RF reception and decoding fail inside one device | RAW reception, decoding, MQTT state, and HA Discovery are separately observable |

The cost is an always-on host and MQTT broker, plus one transport hop before
decoding. For a Home Assistant installation those services normally already
exist, so central ownership is the more maintainable boundary.

## 3. Contract with upstream wmbusmeters

### 3.1 Binary and driver catalog

The image builds `wmbusmeters` from the fixed `WMBUSMETERS_COMMIT` in the
[`Dockerfile`](../Dockerfile). A fixed commit makes the runtime reproducible and
lets CI compare known telegrams before the add-on version advances.

The WebUI driver catalog is generated at image build time from the decoder
itself:

1. run `wmbusmeters --listdrivers`;
2. fall back to the legacy `--listmeters` option for older pins;
3. merge that output with the XMQ drivers found under `drivers/src/*.xmq`;
4. write `/usr/share/wmbus-webui/assets/drivers.json`.

This deliberately preserves both built-in C++ drivers and XMQ drivers. The
Docker build fails if the built-in `izar` driver is absent from the generated
catalog, guarding against a silent option-name regression that would otherwise
hide upstream drivers from the WebUI.

### 3.2 Runtime invocation

Both long-running decoder paths receive the same MQTT payload. With
`filter_hex_only=true`, the bridge removes whitespace and an optional `0x`
prefix, then accepts only non-empty, even-length hexadecimal data. With the
filter disabled, the payload is passed through unchanged:

```text
MQTT payload -> optional cleanup/HEX validation -> wmbusmeters stdin:hex
```

The bridge creates native `wmbusmeters.d/meter-*` files. A configured file
contains the friendly name, lowercase meter ID, optional 32-character AES key,
optional driver, and any `calculate_` fields the user configured. Omitting the
driver means upstream auto-detection.

Those files are regenerated — deleted and written again — on start and on every
soft reload, which has a consequence worth stating plainly: **anything upstream
supports in a meter file but this project does not carry through is not merely
undocumented here, it is actively erased.** A hand-written line survives until
the next reload and no longer.

### 3.2.1 The wrapper must not narrow what upstream can do

This project's contribution is the output — entities, Discovery, the WebUI,
diagnostics — not a smaller decoder. Where upstream offers a capability, the
add-on's job is to make it reachable and to render its result well, never to
decide on the user's behalf that it does not exist.

The rule was learned rather than designed. `calculate_` fields, upstream's own
mechanism for computing a value from the telegram, were unreachable for exactly
this reason: the regenerated meter file dropped them. The fix added no
arithmetic here — the formula engine is upstream's — it only stopped discarding
the user's line. The instinct it corrects is the dangerous one: to route users
to a workaround elsewhere (a template sensor in Home Assistant) for something
the decoder already does, and to describe the wrapper's silence as a design
decision.

One deliberate exception, and it is a security boundary rather than a
preference: upstream's `shell`, `metershell` and `alarmshell` keys run an
arbitrary command per telegram. Exposing them through an add-on option field
would turn a configuration value into code execution, so they stay unexposed
unless a future gate makes the risk explicit at the point of use. Keys that
describe polling a physical bus (`pollinterval`, `bus`) are not withheld but
inapplicable: this path receives frames through `stdin:hex` and has nothing to
poll.

Decoded output is consumed as line-oriented JSON. Non-JSON diagnostic lines are
also inspected for known operational failures, such as a missing or invalid AES
key causing upstream to permanently ignore a meter until the decoder process is
reloaded.

### 3.3 Driver selection is advisory to the user

Auto-detection belongs to `wmbusmeters`, but auto-detection is not proof that a
driver is semantically correct for every meter variant. Likewise, a driver that
decodes more fields is not automatically the correct driver.

The WebUI therefore offers **Compare drivers**, not automatic switching. It:

1. looks for a keyed frame in `status_candidate_raw.tsv`, then falls back to a
   matching recent frame in `status_recent_raw.tsv`;
2. obtains the upstream `Auto driver` name when available;
3. decodes the same frame with the saved/auto baseline and the user-selected
   driver;
4. displays field names and real values side by side.

The calls are short-lived `wmbusmeters --format=json stdin:hex` processes and do
not alter the live pipeline. The result remains a human verification aid:
plausible values must be checked against the physical meter or vendor
documentation.

### 3.4 Where decoder problems belong

When the same RAW telegram, driver, meter ID, and key produce a wrong or missing
field in the pinned `wmbusmeters` binary, the decoder is the relevant boundary.
The WebUI can generate an issue-report block containing the RAW frame and
`--analyze` output. When a configured meter with the same ID has a 32-character
key, that key is supplied to the analyzer. AES keys are never included in the
generated report, although decrypted analysis can naturally expose meter
readings.

Bridge-side issues are different: dropped MQTT frames, stale process state,
incorrect config generation, missing Discovery messages, or UI presentation
belong in this repository.

### 3.5 One deliberate exception: the Qundis walk-by block

Section 3.2.1 says the wrapper must not narrow what upstream can do, and
section 3.4 says decoder problems belong to the decoder. The optional Qundis
walk-by stage (`qds_walkby_enabled`, off by default) is the one place where the
bridge modifies a telegram before the decoder sees it. The reasoning is worth
stating plainly, because it is a real exception rather than an oversight.

Qundis meters put their entire walk-by payload into a single manufacturer
record on CI=0x78 frames: DIF `0D` (LVAR), VIF `FF`, VIFE `5F`, length 0x35 (53
bytes), with the values read from fixed offsets inside it. Since the 2026
generation that record's 48-byte body is encrypted. The encryption is inside
the manufacturer record, not at the wM-Bus layer -- CI=0x78 carries no TPL
header, so the frame genuinely is unencrypted as far as wM-Bus is concerned,
and nothing in the normal encryption handling flags it.

Two consequences follow, and the stage addresses each:

**The decoder can publish ciphertext as a reading.** `qwaterv2` decides whether
a block is a walk-by record by testing one byte (`blob[9] == 0x13`). Random
ciphertext satisfies that 1 time in 256, roughly every eight hours per meter at
typical transmission rates. `extractDVdouble()` then reads the bytes as BCD
while mapping hex A-F to "digits" 17-22, so the record decodes to a large
plausible-looking number with `status: OK`. This is upstream issue #2025,
unpatched on master as of 2026-08-17. Verified here against the pinned 3.0.0
build: the frame from that issue yields `total_m3 15430.611` on a meter reading
1.387 m3.

Suppressing the whole telegram would be the crude fix, but it would also discard
the `046D` meter datetime, which is the one field that is valid on these frames.
So when the stage cannot validate a walk-by record, it rewrites only that
record's key from `0DFF5F` to `0DFF5E`. The record keeps its length and
structure, every following record still parses, and the key is one no driver
matches -- EN 13757 reserves VIFE 0x5E. The decoder then reports exactly what it
reports for any unrecognised manufacturer block: nothing.

**The block can be decrypted, but not by the decoder.** The body is AES-128-CBC
under the meter's ordinary AES key -- the same key its CI=0x7A frames already
use, not a separate walk-by secret. The `ixml` engine upstream uses for these
drivers cannot do AES, so this cannot live in a driver without core changes.
When the key is configured, the stage decrypts the body, resets the generation
marker byte and hands the decoder a record identical to what a plaintext-
generation meter would have sent. Upstream's unmodified driver decodes it.

Nothing is published on trust. A decrypted body must still pass the full header
check and strict BCD validation on every field before any value is produced;
failure is reported as `QDS_DECRYPT_FAILED`, never as a fallback value. The
format itself is documented in `rootfs/usr/bin/qds.py`, which separates what
this project verified independently from what rests on a single (well
evidenced, but unmerged) upstream report.

With the option off, the stage is a plain `cat` and the decode path is
byte-for-byte what it was.

### 3.6 Vendor formats: what wmbusmeters cannot read yet

Some meters put their values in a manufacturer block (CI 0x78, payload starting
with 0x0F) hidden by a simple word-wise obfuscation, and wmbusmeters has no
driver for them. An `.xmq` driver cannot help: it reads DIF/VIF records, which
these frames do not have. The first case is the B METERS Hydroclima allocator,
version 0x34 (worked out in discussion #180).

`rootfs/usr/bin/vendor_formats.py` is one engine; each format is a data file in
`rootfs/usr/share/wmbus-bridge/formats/`:

- **match**: manufacturer bytes, version, device type, CI, payload prefix;
- **transform**: the steps applied to every 16-bit word (`add`, `sub`, `xor`)
  with constants, a table indexed by a frame byte (the seed) and variables. A
  variable is either an expression of the address bytes (`id0..id3`, integers,
  `+ - ^ & | << >>`, parentheses; parsed, never `eval`ed) or solved from a word
  whose plain value is known (allowed only in the last step). A solved variable
  always gets some value, also for a series with other constants, so a format
  can list the known values (`one_of`) and further words with a known plain
  value (`check`); a frame that does not fit is not decoded, and the log says
  so once per meter;
- **frames**: per frame type, the fields (offset, scale) named as wmbusmeters
  names them (`*_hca`, `*_c`, ...), so Discovery treats them like any field;
- **tests**: telegrams with the values they must decode to. A file without
  tests is refused; CI runs every file's tests (`vendor_formats.py check`);
- **upstream_probe**: a telegram and values for the check below.

A meter uses a format by its driver name, `vendor_<name>` (`type: other`,
`type_other: vendor_bmeters_hydroclima_v34`). `wmbus_meters.py refresh` writes
such a meter to `VENDOR_METER_DIR` instead of the main instance's directory
(wmbusmeters ends on a driver it does not know). The ledger counts that
directory as configured meters, like the external instance's. When at least one
such meter exists, the decode pipeline tees the RAW stream to
`vendor_formats.py stage`, whose JSON lines (the shape of wmbusmeters' output)
join the wmbusmeters lines before the decode stage. Long and short frames carry
different fields; the stage keeps the last value of each per meter, as
wmbusmeters does. Without such a meter nothing extra runs.

**Upstream first.** On every start `vendor_formats.py upstream` feeds each
format's probe telegram to the installed wmbusmeters (`auto` driver). If that
already returns the probe's values, the format is marked as handled upstream
with the driver wmbusmeters picked; `wmbus_meters.py` then writes those meters
for wmbusmeters with that driver and the add-on's decoder stays out. A pinned
wmbusmeters update that learns the format therefore takes over without a change
here. A format that fails its own tests is not used either. The result is in
`status_vendor_formats.json`.

Not in scope: real encryption with an unknown key, bit-packed or
variable-length records, operations other than add/sub/xor. Those need code.

## 4. Life of a telegram

Every payload accepted by the configured input filter is delivered to two
independent `wmbusmeters` paths.
They solve different problems and intentionally see the same physical frame.

### 4.1 Configured meter path: DECODE

1. The bridge subscribes to `raw_topic` (default `wmbus/+/telegram`) and
   emits payload only - through `mqtt_publisher.py`'s RAW stream, or its own
   `mosquitto_sub` when the publisher does not offer one (see below).
2. The bridge applies the configured input filter and feeds accepted payloads
   to the main `wmbusmeters` instance.
3. That instance loads the user's generated meter files and emits JSON only for
   matching, decodable meters.
4. The bridge records the last JSON and reception statistics.
5. Home Assistant Discovery is published before the matching state message.
6. The full decoder JSON is published to
   `<state_prefix>/<meter_id>/state`.

Steps 4 to 6 run in one process, `bridge_ledger.py decode`, reading the
decoder's output: the counters and `status.json`, the meter table and the last
JSON, key problems from the decoder's log lines, and the hand-over of each
telegram to the publisher, which builds its Discovery and state. While no meter
is configured, the main instance's LISTEN output is parsed in the same process.
With `search_mode` on, SEARCH runs there too (`SearchBook`, see 10-search.sh):
the value check of every decoded telegram, the matches and deltas on
`search_topic`, the cleanup of Discovery a temporary `search_<id>` meter must
not have, and the candidate cache the LISTEN parser feeds. It starts from the
`SEARCH_*` variables the pipeline inherited (`SEARCH_STATE`), and the parser
and the value check share them, so `search_status.json` has one writer per
process (bash wrote it from the decode loop and from the parser it forked,
each with its own counters). Without the publisher's Discovery, with
`LEDGER_DECODE_IN_PYTHON=false`, or with `search_mode` on and
`LEDGER_SEARCH_IN_PYTHON=false`, the bash loop (`_decode_consume_bash`) does it
as before.

The bridge selects one cumulative numeric field for its compact meter table,
but does not remove fields from the MQTT state payload. The WebUI's published
fields view reads the last complete decoder JSON.

Before the payloads reach the decoder, a `tee` hands every one of them to the
RAW counter stage (`bridge_ledger.py raw`, see 5.3): RAW count, last-seen
time, the recent-RAW ring, the per-minute rate, `status.json`, the
manufacturer fill and the Diehl/SAP fallback for candidates, and the decision
to start a preview one-shot. The per-board tracker (`bridge_ledger.py
tracker`) subscribes to the same topic on its own.

### 4.2 Unconfigured meter path: LISTEN and preview

A second, always-on `wmbusmeters` instance runs with an empty meter directory.
It exists only to observe traffic and report candidate IDs, media, manufacturer,
encryption hints, and the upstream suggested driver. It continues running even
when configured meters exist.

Its text output is parsed by `bridge_ledger.py listen` (see 5.3): one block
per telegram it has not just seen - every new telegram of every meter; only
the copies from several boards are dropped by the decoder. A known candidate
is booked by Python; a new or changed one goes to bash, which registers it,
announces it and creates its preview config.

When a candidate needs a value preview, the bridge creates a preview meter file
and runs a bounded, one-shot decoder for a matching RAW frame. Preview decoders
are rate-limited and concurrency-limited; the always-on LISTEN instance remains
pure listen and is not polluted with preview meter files. A candidate is
decoded at most every 20 s (`PREVIEW_DECODE_MIN_INTERVAL_SECONDS`); once its
preview shows a value (`decoded_value`), at most every 300 s
(`PREVIEW_DECODED_MIN_INTERVAL_SECONDS`) - the one-shot then only refreshes
the value, and on a site with hundreds of candidates it was the largest cost
of the RAW stage. Any change of the preview config sets `pending` first,
which decodes at once.

Candidate preview states are explicit:

- `pending`;
- `decoded_value`;
- `decoded_without_numeric_value`;
- `no_decode_result`.

A candidate becomes a configured meter only after the user saves it. No
candidate or SEARCH temporary meter is allowed to publish Home Assistant
Discovery.

### 4.3 Counting the duplicated observation once

DECODE and LISTEN each observe the same transmission, normally about one second
apart. `status_seen.tsv` records both kinds, while statistics apply an
approximately two-second cross-kind de-duplication. Counts therefore stay
continuous when an ID moves from candidate to configured meter without doubling
every physical telegram.

## 5. Runtime topology

### 5.1 Home Assistant add-on

The Home Assistant image uses s6 with two services:

| Service | Process |
|---|---|
| `wmbus_mqtt_bridge` | `/usr/bin/run.sh` -> `/usr/bin/bridge.sh` |
| `wmbus_webui` | `/usr/bin/webui.py` on port 8099 through Ingress |

`run.sh` resolves `mqtt_mode`:

- `ha`: require the Supervisor MQTT service;
- `external`: use the configured host and credentials;
- `auto`: prefer an explicitly configured external host, otherwise check the
  Supervisor service and known broker add-on hostnames.

Broker probes distinguish unreachable hosts from rejected credentials. Startup
failures are written to `status_run_error.txt`; failures after the bridge has
started are written to `status_broker_error.txt`. Subscriber reconnect loops
back off so invalid credentials do not hammer the broker.

### 5.2 Standalone Docker

`docker/entrypoint.sh` creates a default `/config/options.json` when needed,
exports external MQTT settings, starts the WebUI and bridge, and remains PID 1.
Its TERM/INT handler stops the container. The WebUI restart action therefore
depends on a Docker restart policy; without one it acts as a stop.

### 5.3 Core process layout

`bridge.sh` sources numbered modules in dependency order:

| Module | Responsibility |
|---|---|
| `00-logging.sh` | log and event helpers |
| `01-utils.sh` | time, JSON, and general helpers |
| `02-config.sh` | option parsing |
| `03-tsv.sh` | shared locked atomic keyed-TSV upsert helper |
| `04-status.sh` | status, counters, and reception history |
| `05-raw.sh` | RAW validation and meter-ID normalization |
| `06-candidates.sh` | candidates and one-shot previews |
| `07-meters.sh` | configured meter files and decoded meter state |
| `08-discovery-helpers.sh` | Discovery field classification helpers |
| `09-discovery.sh` | Home Assistant Discovery and verification |
| `10-search.sh` | SEARCH mode |
| `11-listen.sh` | parallel pure-LISTEN process |
| `12-pipeline.sh` | MQTT publication and pipeline helpers |
| `13-esp.sh` | ESP, broker, and Home Assistant background subscribers |
| `14-mbus.sh` | wired M-Bus: third wmbusmeters instance polling a serial bus |

The main script also owns a heartbeat ticker and the restart loop around the
DECODE pipeline. Background subscribers and LISTEN are long-lived workers, not
children that should be replaced on every meter change.

The ticker stamps the liveness file every `HEARTBEAT_INTERVAL_SECONDS` (from
bash's own clock, no process per tick). Every `CANDIDATE_PRUNE_INTERVAL_SECONDS`
it runs `wmbus_meters.py housekeeping`: candidates silent for longer than
`CANDIDATE_PRUNE_AFTER_SECONDS` are removed with their preview value, state,
attempt counter and preview config, then preview states stuck in `pending`
for longer than `PREVIEW_PENDING_TIMEOUT_SECONDS` become `no_decode_result`
(`METER_FILES_IN_PYTHON=false`: `prune_stale_candidates` and
`expire_stale_pending_previews` in bash). The runtime snapshot, the Discovery
Doctor probe and the factory reset, which run on a timer or on a WebUI
request, stay in the ticker as they are.

Everything the bridge publishes leaves through `mqtt_publisher.py`: one MQTT
connection kept open for the life of the bridge (MQTT 3.1.1, QoS 0, clean
session, client id `wmbus_bridge_pub_<random>`), with a bounded queue while the
broker is unreachable. `mqtt_pub` hands it each message over loopback TCP -
bash's own `/dev/tcp`, so no process is started per message - and falls back
to one `mosquitto_pub` per message when the publisher is not answering, or
when `MQTT_PERSISTENT_PUBLISHER=false`. Before it, every Discovery config and
state was a connection of its own: a login and several lines of broker log,
several times a minute.

The subscriptions run on that connection too. The DECODE and the parallel
LISTEN `wmbusmeters` pipelines read `raw_topic` from the publisher's RAW
stream: a second loopback port (`raw=<port>` in its port file) where every
connection receives what `mosquitto_sub -t <raw_topic> -F '%p'` printed - each
payload and a newline, retained ones dropped when `ignore_retained` is on.
The pipeline's first stage (`_raw_source`) reads it with `cat`; when the port is
not announced or does not answer (the publisher is restarting), it runs its
own `mosquitto_sub` as before. A reader that stops reading gets at most 4 MB
queued; telegrams beyond that are dropped for it, and logged. With the ESP
subscriptions below, the bridge then holds one broker connection in all.

The publisher also builds the Discovery configs and the state of every decoded
telegram of a configured meter (`wmbus_discovery.py`, a port of
`publish_decoded_json`, `emit_discovery_from_json` and the RSSI join). Bash
hands it the telegram and the meter's exclude patterns; each new decode
pipeline sends a reset, so its Discovery caches start empty as they do in
bash. When the publisher does not announce this ability, or with
`MQTT_PYTHON_DISCOVERY=false`, bash builds them itself as before. The publish
contract test runs every scenario through both paths and requires the same
bytes.

Bookkeeping that runs for every MQTT message is done by `bridge_ledger.py`,
one long-lived Python process per path: in bash it started tens of processes
per message, which on a busy multi-ESP site kept CPU cores busy. Bash keeps
the loops around it and everything that is not per message.

| Mode | Fed by | Writes |
|---|---|---|
| `rssi` | `wmbus/+/rssi/+` subscriber | `status_rssi.tsv` (configured meters only) |
| `rx` | `wmbus/+/rx` subscriber | `/rx` reception, mode, sequence, boots, clock, `esp_rf_rx_history.jsonl` |
| `tracker` | `raw_topic` subscriber | per-board devices, meter-device, reception, `esp_rx_history.jsonl` |
| `raw` | `tee` before the DECODE `wmbusmeters` | RAW counter files, rate, `status.json`, candidate refresh |
| `listen` | output of the pure LISTEN `wmbusmeters` | candidate refresh |

The `rssi`, `rx` and `tracker` books normally run inside `mqtt_publisher.py`:
it subscribes to their topics on its one broker connection (dropping retained
messages for `rx` and `tracker` when `ignore_retained` is on, as
`mosquitto_sub -R` did) and hands each message to the same book, split into
lines exactly as `mosquitto_sub -F '%t\t%p'` printed it. The ESP health pulse,
meter flags, diagnostic summary, meter snapshots and meter windows
(`status_esp_health.json`, `status_esp_meters.json`, `status_esp_diag.json`,
`status_esp_meter_snapshot.json`, `status_esp_meter_window.json`) and Home
Assistant's birth message (`status_ha_presence.txt`) are booked there too, by
`esp_books.py` - ports of their bash loops that reproduce the jq programs and
write the same files byte for byte (`tests/test_esp_books.py` runs the real
loops and the books on one corpus). So is the ESP event log
(`wmbus/+/diag/#`: `status_esp_events.tsv`, the per-board
`status_esp_config.json`, the last suggestion and boot, and the optional
`esp_diag_history.jsonl`), which also needs the retained flag that
`mosquitto_sub -F '%r\t%t\t%p'` printed. Routing to the books happens in the
publisher, so at the broker it subscribes only the filters no other one covers
(`wmbus/+/diag/#` covers the summary, snapshot and window filters): a broker
may send one copy per matching subscription, and every copy would be booked.
The broker identity from `$SYS` (`status_broker_info.txt`) is asked for on a
SUBSCRIBE of its own, after the other filters are granted: EMQX's default ACL
gives `$SYS` to localhost clients only, and a broker set to disconnect on a
refusal must not take the other subscriptions with it. A refusal, or a
connection lost while it is pending, is recorded as `denied` and asked again
after `BROKER_SYS_DENIED_RETRY_S` (an hour), as the bash subscriber did.
The publisher announces this as `books`; without it, or with
`MQTT_PUBLISHER_SUBSCRIBE=false`, the bash loops below start as before.

Those loops pipe `mosquitto_sub` into Python through a descriptor, so the
loop holds `mosquitto_sub`'s PID and stops it the moment Python ends - a plain
pipe is not enough where SIGPIPE is ignored; both then start again like a
dropped connection. The `raw` and `listen` stages run Python under
`until ...; do sleep 1; done`: it exits 0 only at the end of its input, so any
other exit restarts it on the same input, losing at most the message (or the
LISTEN block) it held. Formats and locks are those described in Appendix A;
the `/rx` history is written byte for byte as jq wrote it, number literals
included.

The `rx`, `tracker` and `raw` modes do not write their tables per message.
Each message changes a row of a table holding a row per meter and board, and
writing it means writing the whole table to a temporary file that replaces it,
which ext4 pushes to the disk at once: written per message that was ~1 MB/s on
a 5-board site (~95 GB a day on an SD card). The row changes are collected in
memory and written at most every 5 s (`FLUSH_EVERY_S`), also when no further
message arrives, at the end of the input and on SIGTERM (Python then exits
with 143, so the loops start it again): each table is read once, under its
lock as before, the changes are applied in order with the time of their
message, and it is written once - the same bytes as per message. The WebUI and
Discovery therefore see the reception tables, sequence, boots, clock,
`status.json`, the RAW counter and `status_rate_1m.json` up to 5 s late; a
process killed hard (SIGKILL) loses up to 5 s of these session counters. The
JSONL histories are appended per message as before. `status_recent_raw.tsv`,
which other processes read for the telegram that just arrived, is appended to
at once and cut back to its newest 200 rows above 400; its readers (bash,
Python, WebUI) look at the newest 200 rows only. The candidate files, the seen
file and the preview state, which bash writes too, are still written per
LISTEN block or hand-over. `tests/test_perf_write_budget.sh` measures the bytes
written per message on every ledger path.

Two stages hand work back to bash, one request per line, to a loop in the
same stage. Python asks only when the bash code would get past its own cheap
checks; bash repeats them.

- `raw`: nothing left by default. Registering a new Diehl/SAP candidate from
  its RAW frame, or changing its driver or type (`status_raw_candidate_seen`),
  is done by Python itself (`RawBook.candidate`, through the same
  `candidate_seen` as LISTEN); `LEDGER_SAP_IN_PYTHON=false` hands it to bash
  as before.
- `listen` (fields separated by 0x1F so empty ones survive `read`): SEARCH
  (`search_cache_candidate`) only with `LEDGER_SEARCH_IN_PYTHON=false`;
  otherwise `SearchBook` caches the candidate itself. A new or changed candidate
  (`emit_snippet_if_new`: registration, the "Candidate detected" event, the
  announcement, the preview config and `pending`) and a decoded JSON line
  (the candidate's preview value and `decoded_value` or
  `decoded_without_numeric_value`) are booked by Python itself
  (`ListenBook.snippet` and `.json`), writing what the bash functions wrote;
  refreshes still waiting for the deferred write are written first, so the
  rows keep the order in which the telegrams arrived.

Both stages run the preview one-shot themselves (`PreviewDecoder`, the
`preview_decode_raw_if_requested` of bash on the same files: the id from the
preview configs, the 20 s and 300 s throttle, the per-id lock directory, the
`PREVIEW_DECODE_MAX_PARALLEL` slots, the temporary config). The decoder runs
in a thread, as bash ran it in the background; its result - `decoded_value`
or `decoded_without_numeric_value` with the value, or one more attempt
without JSON towards `no_decode_result` - is booked by the thread that reads
the input, which the finished decoder wakes through a pipe. At the end of the
input the decoders still running are waited for, and a lock or slot left is
freed. `LEDGER_PREVIEW_IN_PYTHON=false` hands the one-shot to bash again.

A candidate that is already registered with exactly the driver and type bash
would write, already announced in `seen_ids.txt` and whose preview config
would stay unchanged, is booked by Python itself through one shared function,
`candidate_seen_refresh`: the reception row, the stats, the candidate row and
the RAW analysis, as `status_candidate_seen` writes them. The candidate row is
checked again under its lock, so a reclassification that another writer (a
preview one-shot) made in between is not overwritten; the telegram then goes
to bash. The inline listen parser of the DECODE loop, active only while no
meter is configured, stays in bash.

The bash implementations of these paths were removed after the move. What
they wrote for the test corpora is kept in `tests/fixtures/ledger/`; the
`tests/test_ledger_*.sh` equivalence tests compare `bridge_ledger.py` with it.

### 5.4 Wired M-Bus: a third instance, not a second transport

DECODE and LISTEN are both fed through `stdin:hex` — frames arrive over MQTT and
the bridge pipes them in. The wired M-Bus instance is structurally different: it
opens a serial port and *polls*, so it drives itself and owns its own lifecycle.

It reuses the entity layer unchanged. Decoded JSON goes to the same
`emit_discovery_from_json()` as a radio telegram, because that consumer never asks
where a line came from. The meter id in the JSON is built by the decoder from the
address inside the frame, not from the polling address, so it passes the same
`^[0-9A-Fa-f]{8}$` gate and produces entities the normal way.

An accepted wired telegram also goes through `status_meter_seen()`. This is the
shared runtime index used by the Dashboard and Meters views; without that call a
wired meter could publish working MQTT state and HA entities while remaining
invisible in the WebUI. `status_mbus.json` maps the configured bus entry to the
frame id, so `webui.py` can retain that row alongside radio-configured ids and mark
its source as `mbus`. Radio-only ESP, link-mode and reception diagnostics are
cleared for that row. The dashboard renders a second wired pipeline only after the
runtime state reaches `ok`, never merely because the option is enabled.

Three consequences of the transport that are not visible from the radio path:

- **`pollinterval` belongs in each meter file, never in `wmbusmeters.conf`.** The
  global parser does not know the key and answers `No such key: pollinterval`
  without failing, and `--pollinterval` cannot be combined with `--useconfig`. A
  meter file without it is never polled, and a meter that is never polled is
  indistinguishable from a dead one.
- **The supervisor must not restart on a missing port.** The decoder reports
  `SpecifiedDeviceNotFound`, waits, and reconnects by itself; restarting would only
  discard that wait. The loop here restarts on process exit only.
- **`rssi_dbm` is stripped on this path.** The decoder emits it as `0` on a wire,
  which would otherwise become a "0 dBm signal strength" entity for a meter that
  has no radio at all. `device` is kept — on a bus it carries the port alias and is
  meaningful.

The instance is behind two independent options, both off by default: one controls
whether the tab is shown, the other whether the engine runs. Disabled, it does not
start and the radio path is untouched.

#### Bus state travels through a file

On this path the failure modes share a single symptom — nothing arrives — and the
decoder names the cause only in its own log: `no 0x68 byte found` for a foreign
protocol, `expected checksum 0xNN but got 0xMM` for a damaged frame or two meters
answering on one address, `did not send a response!` for silence. None of them
reaches the JSON.

That state is also unreachable from anywhere else in the process tree. It is
established in the subshell that reads the decoder's output, so the parent shell
never observes it, and the WebUI is a different process again. The bridge therefore
writes `status_mbus.json` — current state, the meters configured and rejected, and
per meter the last id seen and when it last answered — and the WebUI renders it as
the bus-status card.

The decoder's output is read by `wmbus_mbus.py consume`: the stamped console log
and its trimming, the traffic state, the address-clash check and `status_mbus.json`
in one process. The decoder names a silent meter
(`(meter) <name> <address> did not send a response!`), so `status_mbus.json`
carries each meter's last answer and last silence, and the traffic state is
taken over every meter's last event: `ok` while all answer, `partial` while
some do, `no_reply` when none does - not from the decoder's last line, which
flipped between `ok` and `no_reply` every poll on a bus with one silent meter. An accepted telegram (with `rssi_dbm` removed — it is 0 on a wire)
goes back to the bash loop behind it, which publishes it as before: the meter's
exclude patterns under its learned id, Discovery, state and the meter table.
`MBUS_CONSUMER_IN_PYTHON=false` reads the output in bash again
(`_mbus_consume_bash`). The instance's `wmbusmeters.conf` and meter files are
written by `wmbus_mbus.py config` from `options.json` (the port, alias and
identity checks, the address and key validation, a second entry with a name
or an address already taken skipped, `pollinterval` in every meter file, the
`calculate_` and `field_` lines); the values the shell keeps — alias,
poll default, meter counts and exclude patterns by name — come back on its
output. `MBUS_CONFIG_IN_PYTHON=false` writes them with the bash functions
(`write_mbus_conf`, `refresh_mbus_meter_files`).

The two halves stay separate on purpose. Whether the port can be *opened* is
answered in `webui.py` by actually opening it, which is the only thing that proves
access; whether anything *answers* is answered by the bridge. A stale runtime state
must never be able to override a live `open()` result.

"Last answered" is counted from the arrival of a telegram, not from the poll that
asked for it. There is no timeout state here: a reply three seconds late for a
two-second `pollinterval` is still accepted (measured against a bus simulator), so
arrival is the only timestamp that means anything.

#### One master, and three ways to look at the wire

M-Bus has a single master. While the engine polls, it *is* that master, and a
second transmitter overlapping its frames produces exactly the checksum errors the
tab reports as a fault. Opening the tty a second time does not fail — POSIX allows
it — so the only thing separating the two is an explicit check, and every action
that puts bytes on the bus goes through it and is refused with HTTP 409 while
polling runs.

Three such actions exist, in increasing order of noise:

- the **bus probe** — one broadcast frame (`0xFE`), answering "is anything on this
  cable at all" without walking 250 addresses;
- the **diagnostic address scan** — `SND_NKE` checks presence and, for every
  address that acknowledges, `REQ_UD2` immediately classifies its data reply as
  valid long/short, ACK-only, foreign, incomplete, checksum-failed, or multiple.
  It is capped per request and stops after the reply becomes idle, but retains a
  long window for slow meters. The endpoint reports the range it actually covered,
  because a silently truncated scan reads as "there is nothing else here";
- **poll once** — a single `REQ_UD2` to one primary address, using the same
  adaptive 3.5-second/idle reply window as the scan, whose raw reply is shown as
  hex. Nothing here decodes it; that is the decoder's job, and a second
  implementation of it is what this project exists to avoid.

Alongside them the tab keeps a **read-only console** over the instance log. Writable
would mean sending arbitrary bytes into someone's metering hardware — the same class
of risk as the shell hooks, which are the one deliberate exception this project makes
to passing upstream through. Reading is enough, because the log is the only place
where the raw frame ever appears (`--logtelegrams` writes `telegram=|…|`; the shell
hooks receive the JSON, the id and the name, never the bytes).

Lines are classified by the shape of their first bytes — `68 LL LL 68` long,
`10` short, `E5` a bare acknowledgement — and anything matching none of them is
flagged as not M-Bus. That check is deliberately shallow. It exists so that a serial
port carrying DLMS/COSEM, which this project does not decode, produces one sentence
instead of one support thread; it says what the traffic is *not*, and offers what it
probably is as a reading rather than a verdict.

## 6. Configuration and lifecycle

### 6.1 Configuration ownership

`config.yaml` defines the add-on schema. In Home Assistant, Supervisor owns the
persistent options database and rewrites `/data/options.json` from it. WebUI
changes are therefore posted to `http://supervisor/addons/self/options`; a local
file write alone would disappear on restart. The meter driver field is a free
string because the valid driver set belongs to the pinned `wmbusmeters` build
and changes over time.

In standalone Docker there is no Supervisor, so the WebUI writes
`/config/options.json` directly. The Settings form is generated from the baked
`config.yaml` schema for scalar options instead of maintaining a second
hand-written option list; meters are managed by the separate add/edit/remove
flow. Secret fields are write-only in the browser; leaving one blank preserves
the current value.

### 6.2 Soft reload

Adding, editing, or removing a meter does not require a full add-on restart:

1. the WebUI persists options and touches `.reload_pipeline`;
2. the watcher stops only the DECODE pipeline;
3. the restart loop rereads options and regenerates meter files;
4. a new DECODE process starts after a short delay.

Step 3 is `wmbus_meters.py`: `refresh` writes the DECODE instance's meter
files from `options.json` `meters[]` (or, in SEARCH, the temporary
`search_<id>` meters of the candidate cache) with the key, id and driver
checks and the `calculate_` and `field_` lines, and hands back what the shell
keeps — the configured meter count, the SEARCH mode and the exclude patterns
per id; `previews` then keeps a preview config per registered candidate and
removes those of ids that became configured meters, handing back the one-shot
decodes to start. `METER_FILES_IN_PYTHON=false` runs the bash functions
(`refresh_meter_files`, `sync_candidate_autodecode_files`,
`prune_official_meter_previews`) instead.

LISTEN, the heartbeat, and ESP/background subscribers survive this operation.
The watcher explicitly excludes their PIDs. It also excludes the wired M-Bus
supervisor: the restart loop restarts M-Bus itself through `stop_mbus_instance`,
which stops its decoder; a supervisor killed by the watcher would leave that
decoder running beside the next one on the same serial port. Any new long-lived worker must be
added to the same exclusion model or it will silently disappear after a soft
reload.

A separate `.reload_listen` path remains debounced through request and pending
markers. Rapid requests collapse into one trailing LISTEN restart.

### 6.3 Full restart and factory reset

Core option changes require a full add-on/container restart. In Home Assistant,
the WebUI asks Supervisor to restart the add-on. In Docker it signals PID 1 and
relies on the container restart policy.

Factory reset first persists `meters=[]`, then asks the bridge ticker to clear
retained Discovery for removed IDs, wipe runtime/search state and preview files,
and soft-reload the empty meter configuration. The decoder binary and base
configuration directories remain intact.

## 7. MQTT and Home Assistant contract

| Purpose | Topic |
|---|---|
| Receiver input | `raw_topic`, default `wmbus/+/telegram` |
| Decoded state | `<state_prefix>/<meter_id>/state` |
| Field Discovery | `<discovery_prefix>/sensor/wmbus_<id>/<field>/config` |
| Status text | `<discovery_prefix>/sensor/wmbus_<id>/status/config` |
| Status problem | `<discovery_prefix>/binary_sensor/wmbus_<id>/status_problem/config` |
| Board coverage | `<state_prefix>/bridge/coverage/<board>/state` (+ `/attrs`) |
| Board online | `<state_prefix>/bridge/online/<board>/state` (`ON`/`OFF`, + `/attrs`) |
| Board coverage Discovery | `<discovery_prefix>/sensor/wmbus_<board>_meters_heard/config` |
| Board online Discovery | `<discovery_prefix>/binary_sensor/wmbus_<board>_online/config` |
| Search results | `search_topic`, default `wmbus/search/candidates` |

Per-board coverage is its own measurement sensor: the count of **distinct
meters** that board has heard this session, with `meters_total_all_boards` and
`coverage_pct` as attributes. A board publishes when its own count changes and
at least every 15 minutes; a change on another board does not resend it, so
the two attributes may lag by up to 15 minutes. It exists because
that number is the one worth reasoning about - it separates a sensitive board
from a deaf one, whereas `drop_pct` improves when reception gets worse, since a
frame that is never attempted is never counted as dropped. Before this it lived
only in `status_esp_rx_reception.tsv`, which resets with the session, so every
version bump destroyed it while frame counters kept permanent history in Home
Assistant. As a `state_class: measurement` sensor it now reaches HA long-term
statistics, and from there InfluxDB and Grafana.

The count is session-scoped by nature - it can only mean "distinct meters since
this session began". Recorded over time that is the useful shape: the curve
climbs while a board discovers meters and its plateau is its real coverage.

The state payload is the decoded JSON from `wmbusmeters`. Metadata fields are
kept as attributes, while numeric fields receive Discovery sensors. The decoder
string field `status`, when present, receives a diagnostic text sensor and a
problem binary sensor.

Every remaining field the driver publishes receives a Discovery sensor as well,
split by what it measures rather than by its JSON type:

- numeric fields that Home Assistant can classify (`guess_device_class` returns
  a class) or that carry a consumption unit — the `is_consumption_unit` set:
  `m³`, `GJ`, `MJ`, `kWh`, `Wh`, `l`, `hca`, `kVARh`, `kVAh`. It exists because
  Home Assistant has no class for several billing quantities: heat-meter volume
  (where the bridge deliberately leaves `device_class` empty), heat energy in
  GJ/MJ, the allocation units of a heat cost allocator — `hca` is the entire
  reading of an `fhkvdataiii`-style device — and reactive/apparent energy;
- everything else is published with `entity_category: diagnostic` and
  `enabled_by_default: false`: unclassified numbers (record ages, error
  counters), string fields, and fields whose current value is `null`, which a
  driver uses for events that have not happened yet (`fraud_date`).

Only container values (`object`, `array`) and the metadata keys listed above are
skipped entirely. Drivers emit many secondary fields, most are useless as
long-term statistics, and Home Assistant already offers a per-entity enable
switch — so the bridge registers everything and leaves the choice to the user.

The two flags behave differently on upgrade, which is deliberate:
`enabled_by_default` is evaluated only when Home Assistant first adds an entity
to its registry, so republishing a config never disables an entity a user has
already enabled and never re-enables one they disabled; `entity_category` is
re-applied on every config update, so fields created by an older version move
into the device's Diagnostics section.

Each entity also carries the driver's own words for its field. `wmbusmeters
--listfields=<driver>` prints a description per field; the bridge loads that
catalog once per driver (the decoder binary is pinned, so it cannot change while
the container runs) and merges the text into the entity's attributes as
`Description`. The catalog names repeated fields with a placeholder —
`consumption_at_history_{storage_counter-7counter}_m3` — so the lookup matches
with a glob rather than by equality.

The merge matters: an entity has exactly one `json_attributes_topic`, and it is
already pointed at the state topic so every decoded field of the telegram
reaches the attributes. The description is therefore added through a
`json_attributes_template` that combines both — `dict(value_json,
Description="…") | tojson` — instead of replacing the pass-through. A field the
catalog does not describe keeps the plain pass-through with no template at all,
and if the decoder cannot be queried the descriptions are simply absent.

A meter entry may narrow what Discovery publishes at all. `exclude_fields` holds
glob patterns, comma- or space-separated; a decoded field whose name matches any
of them gets no entity. `refresh_meter_files()` rebuilds the patterns into
`METER_EXCLUDE_FIELDS` from `options.json`, and because that function is also
the soft-reload path, editing a meter takes effect without restarting the
container. Excluding `status` removes both entities of its dedicated pair — the
text sensor and the problem binary sensor — since a problem flag without the
status it reports on is worse than neither.

The option exists for drivers that report a whole ledger on every telegram:
`evo868` sends twelve monthly history readings plus twelve matching dates, so a
single pattern replaces twenty-four entities per meter. An excluded field is not
merely skipped — the bridge publishes an empty retained config for it once, the
MQTT Discovery removal protocol, so entities created before the pattern was
added disappear instead of lingering until they expire.

Removal is the part to think about before using it: the entity leaves Home
Assistant together with its recorder history, and re-adding the field later
brings the entity back with whatever enabled state it had, for the reason
described next.

Deleting the device in Home Assistant does not reset that state, which is worth
knowing before drawing conclusions from a "clean" test. Home Assistant keeps
removed entities in a graveyard and restores them when the same `unique_id`
appears again: `async_get_or_create` in `homeassistant/helpers/entity_registry.py`
pops the record from `deleted_entities` and brings back its `entity_id`,
`disabled_by`, `hidden_by`, `options` and `aliases`, with a retention of
`ORPHANED_ENTITY_KEEP_SECONDS` (30 days). `enabled_by_default` is not consulted
on that path at all, so an entity someone enabled by hand comes back enabled
after the device is deleted and rediscovered.

Two signs tell a restore apart from a fresh creation: the device keeps the same
`device_id` (a newly created one gets a fresh identifier), and the restored
entity carries the registry `options` it had before. Observing what the bridge
actually publishes therefore requires a `unique_id` Home Assistant has never
seen — a meter id that was never configured before — not a delete-and-wait
cycle.

Discovery behavior is designed around partial telegrams:

- configuration is published before state;
- each field's availability template checks whether that key exists in the
  latest state JSON;
- `expire_after` follows the observed transmit interval (2x the average, or
  1.5x the longest silence of the last day), with a one-hour floor;
  cumulative readings (`state_class` total / total_increasing, issue #165) and
  allocator readings (unit `hca`, issue #193) carry none, so a meter silent by
  schedule keeps its last reading, and a meter with `no_expire` (Fields panel)
  carries none on any field. Silence then shows on the `status` entity, or
  only in the panel for meters without one. `no_expire` travels as the token
  `@no_expire` among the meter's exclude patterns, which reach bash, the
  Python decode stage and the publisher's DEC frame already;
- retained configs are removed when a meter is deleted or factory reset;
- the in-memory Discovery cache is reset by a pipeline restart, so the next
  telegram republishes configuration.

The bridge also checks whether it is merely publishing to MQTT or Home
Assistant is actually consuming the same broker and Discovery prefix. Signals
include HA's MQTT birth message, broker identity from `$SYS`, an optional canary
entity verified through the HA Core API, and the on-demand Discovery Doctor.
Absence of evidence is shown as unknown, not as a false success.

## 8. WebUI and state boundary

`webui.py` serves a small JSON API and static SPA. It does not attach to shell
process stdout. Instead, the bridge writes compact files and the WebUI reads
the current file-backed state. There is no cross-file snapshot transaction.

The `status_*` files and `status.json` live in a runtime directory. In the
add-on `/tmp` is a tmpfs (`tmpfs: true` in `config.yaml`), and with the default
data directory `/data` the runtime directory is `/tmp/wmbus-runtime`; the
bridge and `webui.py` pick it by the same rule (`runtime_dir` in
`bridge_ledger.py`, `WMBUS_RUNTIME` overrides it). These files are rewritten
every few seconds (the per-message tables every 5 s, the heartbeat every
10 s), which on a spinning disk is ~20 random writes a second. At start
`bridge_ledger.py runtime-restore` fills the runtime directory from
`/data/runtime_state.tar`, or on the first start moves the `status_*` files out
of `/data` (and saves them at once); a restart of the bridge inside a running
container keeps what is in RAM. The ticker saves the directory to that one file
every minute on an SSD or NVMe disk and every ten minutes on an HDD, eMMC or SD
card (`RUNTIME_SNAPSHOT_SECONDS`, from the detected medium), and the stop trap
saves it once more after the ledger processes wrote what they collected.
Without a tmpfs `/tmp` (Docker unless `tmpfs: /tmp` and `WMBUS_RUNTIME` are
set, or a custom `WMBUS_BASE`) the runtime directory is the data directory, as
before. `status_ignored_candidates.tsv` (a user's decision) and
`status_run_error.txt` (written by `run.sh` before the bridge) stay on the data
disk, as do the configuration, the preview configs and the bounded JSONL
histories, which are only appended to. The working directories of the preview
one-shot decodes (`.preview_decode.*`, its locks, slots, last-attempt times and
attempt counters) are created and removed per decode - directory writes, which a
spinning disk feels as much as file replacements - so they live in the runtime
directory too; they are not part of the snapshot.

The split has two effects:

- a quiet meter does not block the UI;
- the UI can distinguish an idle bridge from a dead bridge using
  `status_heartbeat.txt`.

The WebUI is read-only with respect to decoded pipeline state, but it has a
small control plane: persist options, create reload/reset request flags, request
Discovery Doctor, and invoke bounded diagnostic decodes such as driver
comparison. It never edits generated `wmbusmeters.d` files directly.

The dashboard follows an honest-witness rule: missing or stale inputs become
neutral/unknown, not green. Meter freshness adapts to each meter's observed
transmit interval. Long silence becomes "quiet" because a passive meter cannot
prove whether silence means failure. Reception windows, rather than RSSI, are
used for ESP coverage comparisons because RSSI is not comparable across radio
boards and antennas.

## 9. ESP integration

The only required receiver contract is a RAW topic whose payload is one
hexadecimal telegram. With the default topic, the `+` segment identifies the ESP
device. A background subscriber records last reception and count per device, so
basic receiver visibility works even when firmware diagnostics are disabled.

Newer companion firmware also publishes schema-1 JSON on
`wmbus/<dev>/rx` for every validated, whitelist-eligible RAW telegram. A separate,
continuous subscriber validates and records these events without feeding them to
the decoder. The payload identifies the ESP boot, carries a source-wide sequence
number, receiver-task wake time after IRQ, meter ID, link mode, measured RSSI
when available, and CRC32 plus length of the normalized frame. The wake time is
not presented as an exact on-air or `RX_DONE` timestamp.

The companion firmware can additionally publish:

| Topic | Frequency / condition | Purpose |
|---|---|---|
| `wmbus/<dev>/rx` | each validated, forwarded telegram | structured receive event and source-wide sequence continuity |
| `wmbus/<dev>/health` | every 60 s | uptime, radio receive count, time since last frame, chip/mode |
| `wmbus/<dev>/meters` | every 60 s | target/highlight meter flags |
| `wmbus/<dev>/diag/summary` | diagnostic mode | short receive/drop summary |
| `wmbus/<dev>/diag/summary_15min` and `_60min` | diagnostic mode | longer windows |
| `wmbus/<dev>/diag/meter_snapshot` | diagnostic mode with highlighted meters | batched per-meter reception |
| `wmbus/<dev>/diag/meter/<id>/<mode>/window/<trigger>` | diagnostic mode | frequent per-meter reception window |
| `wmbus/<dev>/rssi/<meter_id>` | opt-in in the firmware YAML | signal level of the last frame that board decoded from this meter |

The bridge stores diagnostics as maps keyed by device, allowing multiple ESPs
to be compared without one overwriting another. These topics enrich the RAW
path; they are never required for decoding.

When `/rx` data exists, the WebUI uses its per-meter/source session counts and
shows sequence continuity details in the receiver tooltip. Older firmware keeps
working through the existing `/telegram`-derived counter. Structured events are
also appended to a bounded history without RAW payload or AES material. Sequence
gaps demonstrate a missing event somewhere on the ESP-to-subscriber path; they
do not by themselves identify MQTT, networking, or the subscriber as the cause.

### Diagnostics tab

One row per ESP, because a multi-board setup raises two questions the other
pages answer badly: which board is behaving differently, and has any of them
been restarting unnoticed.

Sources, all already collected:

| file | contributes |
|---|---|
| `status_esp_rx_sequence.tsv` | `boot_id`, highest `seq`, missing and out-of-order counts |
| `status_esp_rx_boots.tsv` | one row per boot: first seen, last seen, events |
| `status_esp_rx_reception.tsv` | frames and meters per board |

Both the boot history and the clock view are scoped to the bridge session,
like every other counter here: restarting the add-on starts the 24 h reboot
window over. A zero there means "none since this session began", not "this
board has never rebooted".

`status_esp_rx_boots.tsv` exists because a restart resets the sequence counters
and therefore erases its own evidence. On 2026-08-20/21 four boards restarted
every 15 minutes for a day and the only visible symptom was slightly worse
reception; the cause was an empty `api:` block, where ESPHome applies its
default `reboot_timeout: 15min` and restarts whenever no Native API client is
connected. When restarts cluster between 840 s and 960 s apart the tab names
that cause directly instead of leaving the reader to rediscover it.

Thresholds, deliberately conservative:

| state | condition |
|---|---|
| not enough data | fewer than 500 events this boot, or less than 5 min since boot |
| OK | gaps at or below 0.1 % of expected events |
| needs attention | gaps above 0.1 %, or 2 restarts in 24 h |
| alarm | gaps above 1 %, a single gap of 100+, or 3+ restarts in 24 h |

A single restart in 24 h is deliberately not flagged. Reflashing a board
restarts it, and so does a power blip, so warning on one turned the column
amber on every board in a fleet that was being worked on - and a state that is
amber on everything says nothing. The reboot loop this feature was built for is
still caught twice: by the 3+ threshold, and by the interval pattern check that
recognises `api.reboot_timeout` restarts regardless of count.


Firmware that sets `received_at` in the `rx` payload lets the tab show an **ESP
clock** column. Three states, and the difference between them matters:

- **synced** - every frame carried a stamp; the number beside it is the skew
  between the board's reception time and the time the bridge saw the message,
- **partly stamped** - some frames arrived without one. Normal right after a
  restart, when the radio receives for as long as SNTP needs to answer,
- **no timestamp** - the board never stamped anything: either older firmware, or
  a clock that never came up.

A malformed stamp drops the field, never the frame. Rejecting a telegram over a
cosmetic timestamp would let one firmware bug silence a whole board.
`out_of_order` never raises a state on its own. It counts delivery reordering,
not reception, and a redelivering broker would otherwise light the whole page.

**Sequence gaps count against the highest sequence seen, not the last one.** An
arrival below the maximum is recorded as out-of-order and does not move the
baseline. Before that fix a late or duplicated delivery pulled the baseline
backwards and the next in-order frame looked like a jump, so one redelivery
invented a gap that never happened - seen on 2026-08-21, when three boards
reported a missing event in the same second while the broker was redelivering.

The add-on option `esp_rx_api_enabled` is an independent, default-off export
gate. When enabled, the authenticated Ingress WebUI exposes `GET /api/esp-rx`
with the structured reception summary, source sequence state, and bounded
history. Query parameters `limit` (1–10000), `since`, and `until` (UTC epoch;
`until` exclusive) bound the response. The endpoint uses an explicit field
allow-list and never returns RAW telegrams, AES keys, or MQTT credentials;
when disabled it returns HTTP 404. Collection and the normal GUI are unaffected
by this switch.

The Received / Search page shows **Download RX history** buttons while that
gate is enabled: the last 2-48 hours (`hours`) as far as the history reaches, and
all of it, with an UTC-stamped filename. The download is the same allow-listed
payload written piece by piece (`esp_rx_export_chunks`, no Content-Length), so
memory does not grow with it; a day of history built in memory took about 0.5 GB.
The interactive API remains capped at 10,000 events. Downloading is read-only: it
does not truncate the history, reset counters, or restart either bridge process.

`esp_rx_history_hours` (default 0) replaces the limit in lines of the RF history
with a limit in time, which does not shrink as boards are added. The decision is
made once at start (`bridge_ledger.py rx-history-policy`, written to
`status_esp_rx_history.json` for the WebUI): refused on an SD card or eMMC, under
2 GB of RAM or under 2 GB of free disk, counting the history itself as free. The
book trims when a quarter more than asked has gathered, reading the first line to
find out and bisecting for the cut, so the file is never read whole; it also holds
the file to 1 GB and leaves 1 GB of disk free, keeping at least 32 MB. The copy
runs in a thread without the lock, because the same process feeds the decoder; the
lock is taken to add what arrived meanwhile and replace the file. The history is
left out of backups (`backup_exclude`).

The RSSI topic is the one case where a measurement has to travel out of band:
the RAW topic carries bare hexadecimal, so the decoder never sees a signal
level and cannot report one. The bridge caches the value per meter *and* per
board and joins it onto the decoded telegram as `rssi_<board>_dbm`, one field —
and therefore one Home Assistant entity — per receiving board. Only real
measurements between -125 and -1 dBm are stored; the firmware's "no data"
sentinels are dropped, and a cached value older than five minutes is ignored
rather than pinned to the meter forever.

Deliberately absent is a single merged RSSI per meter. Two boards hearing the
same meter would make it alternate between them, which reads as a fluctuating
signal rather than as two receivers. For the same reason this does not change
§8: per-board entities let the *user* compare their own boards, while the
dashboard's coverage verdict still comes from reception windows, because RSSI
is not comparable across different radio boards and antennas.

## 10. Design trade-offs and security

Server-side decoding intentionally chooses these costs:

- the host and MQTT broker must be available for readings to be decoded;
- RAW encrypted or plaintext telegrams transit the broker;
- an extra MQTT hop adds small latency;
- the central process must handle the aggregate frame rate of all receivers.

In exchange, the receiver firmware remains small and model-independent, meter
changes require no reflash, and AES keys stay on the server. A compromised ESP
does not reveal configured keys. MQTT credentials, AES keys, and Supervisor
tokens must still be protected as host secrets; generated issue reports never
include AES keys, but decrypted analysis can contain meter readings.

## 11. Development and release

Build topology, CI gates, versioning, and the boundary between the dev and stable
repositories are documented in [`DEVELOPMENT.md`](DEVELOPMENT.md). They are
intentionally separate from the runtime architecture so a reader can understand
the integration without first learning this repository's publication process.

## 12. wmbusmeters builds

The pinned decoder upgrade procedure, golden fixtures, driver-catalog contract,
and monthly upstream release check are documented in
[`DEVELOPMENT.md`](DEVELOPMENT.md#upgrading-wmbusmeters).

## Appendix A: runtime state reference

The table below is an implementation reference, not the recommended entry point
for understanding the system.

| File | Purpose |
|---|---|
| `status.json` | top-level pipeline status |
| `status_meters.tsv` | configured meters, selected display value, reception statistics |
| `status_candidates.tsv` | discovered but unconfigured meters and statistics |
| `status_seen.tsv` | append-ordered `id`, kind, and epoch reception history |
| `status_events.tsv` | rolling bridge/WebUI event log |
| `status_raw_count.txt`, `status_last_raw_seen.txt` | global RAW count and last frame time |
| `status_decoded_count.txt`, `status_last_decoded_seen.txt` | decoded count and last decoded time; written only by the decode stage, read by every `status.json` writer |
| `status_recent_raw.tsv` | rolling recent RAW frames used by previews/comparison (appended, cut back to 200 rows above 400; readers use the newest 200) |
| `status_candidate_analysis.tsv` | candidate encryption/type analysis |
| `status_candidate_raw.tsv` | last RAW frame keyed by candidate ID |
| `status_candidate_values.tsv` | selected preview value per candidate |
| `status_candidate_preview_state.tsv` | candidate preview state machine |
| `status_meter_last_json.tsv` | last full decoded JSON per configured meter |
| `status_meter_key_problem.tsv` | `key_missing` or `key_invalid` detected from decoder output |
| `status_heartbeat.txt` | bridge liveness independent of telegram traffic |
| `status_run_error.txt` | add-on wrapper startup failure classification |
| `status_broker_error.txt` | runtime broker failure classification |
| `status_ha_presence.txt` | latest observed HA MQTT birth state |
| `status_broker_info.txt` | broker brand/version from `$SYS` |
| `status_ha_verification.txt` | optional canary verification result |
| `status_discovery_doctor.json` | latest on-demand Discovery Doctor result |
| `status_discovery_published.flag` | session-wide Discovery publication flag |
| `status_wmbusmeters_version.txt` | runtime/build decoder version and commit |
| `status_storage.json` | storage medium of the data directory (kind, disk, model, hypervisor), detected once at start |
| `runtime_state.tar` (data directory) | snapshot of the runtime directory, restored at start (see §8) |
| `status_official_meters_count.txt` | file-backed configured meter count |
| `status_rate_1m.json`, `status_rate_history.tsv` | receive rate and rolling history |
| `status_bridge_start.txt` | bridge start epoch |
| `status_esp_telegram_devices.tsv` | per-ESP RAW reception tracker |
| `status_esp_meter_device.tsv` | which ESP delivered a given meter's telegrams (band fallback) |
| `status_esp_meter_reception.tsv`, `esp_rx_history.jsonl` | session counts and bounded history derived from legacy `/telegram` traffic |
| `status_esp_rx_reception.tsv` | per-meter/source session counts from structured `/rx` events |
| `status_esp_rx_sequence.tsv` | per-source boot and sequence continuity, including missing and out-of-order events |
| `status_esp_rx_boots.tsv` | one row per ESP boot: first seen, last seen, events - so a restart leaves a trace after it resets the sequence counters |
| `status_esp_rx_clock.tsv` | the board's own reception time against bridge time: last stamp, skew, and how many frames arrived stamped or unstamped |
| `status_esp_config.json` | latest retained `<diag>/config` snapshot per ESP source: `{radio, lines, epoch}` - the effective YAML the board actually came up with, refreshed once per boot |
| `esp_rf_rx_history.jsonl` | bounded structured `/rx` history without RAW or AES payloads |
| `status_esp_health.json`, `status_esp_meters.json` | per-ESP health and meter flags |
| `status_esp_diag.json` | latest ESP diagnostic summary |
| `status_esp_meter_snapshot.json`, `status_esp_meter_window.json` | per-ESP, per-meter reception windows |
| `search_candidates.tsv`, `search_matches.tsv`, `search_status.json` | SEARCH workflow state |
| `.reload_pipeline`, `.reload_listen*` | pipeline/LISTEN lifecycle requests |
| `.discovery_doctor_request`, `.factory_reset_request` | asynchronous WebUI-to-bridge requests |

Keyed updates performed through `_tsv_upsert` and `_upsert_candidate_row` use
a lock, temporary file, and atomic rename. `bridge_ledger.py` (which writes the
per-message files listed in 5.3, its tables in batches at most every 5 s) takes the same `<file>.lock` with
`fcntl.flock`, which serialises with `flock(1)` in bash - the candidate files,
the preview state and the history trims at subscriber start are still written
by bash too; `tests/test_ledger_lock_interop.sh` runs both sides at once. It
compares keys as strings, where BusyBox awk in the bash helpers compares
numeric-looking keys numerically. `status_seen.tsv` is appended and trimmed by
bash without a lock (a fixed `.tmp` name); Python takes `status_seen.tsv.lock`,
which only serialises its own writers. Other state files use their own append, tail, direct-write, or
temporary-rename patterns; there is no global transaction across files. Several
writers run in subshells, so counters and cross-process flags that must remain
authoritative are file-backed rather than shell-variable-only.

## Appendix B: invariants worth preserving

- Per-message bookkeeping does not start processes per message, whatever the
  number of meters on air or of boards hearing the same telegrams;
  `tests/test_perf_fork_budget.sh` measures every such path (and the
  decoded-telegram steps still in bash, per call) and fails when its cost
  grows or exceeds its budget.
- Per-message bookkeeping does not rewrite a whole table per message;
  `tests/test_perf_write_budget.sh` measures the bytes written per message
  (5 boards, 10/50/200 meters on air) and fails above its budget.
- The per-message files keep the bytes the bash implementation wrote:
  `tests/fixtures/ledger/` holds that output for the test corpora, and a
  change there is a change of file format, to be reviewed as one.
- `wmbusmeters`, not the bridge, owns decode semantics and upstream drivers.
- The build-generated WebUI catalog must include built-in and XMQ drivers.
- LISTEN stays a zero-meter, always-on process; previews are one-shot decoders.
- Candidate and SEARCH data must never create Home Assistant entities.
- Soft reload replaces DECODE without killing LISTEN, heartbeat, or background
  subscribers.
- Reception continuity spans candidate and configured-meter phases while one
  physical frame is counted once.
- Discovery configuration is published before its non-retained state.
- A missing field in a partial telegram must not leave an apparently current HA
  value.
- In Home Assistant, persistent option changes go through Supervisor.
- Missing diagnostic evidence is unknown, not healthy.
