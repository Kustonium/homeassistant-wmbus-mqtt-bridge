## 1.6.40

### Added
- **Panel and Meters**: when a B METERS Hydroclima allocator is heard but sends no current reading, as after New Year, a note under the empty value says so. It goes away with the first telegram that carries the reading.
- **Calculated fields**: a warning when a formula uses its own name, for example `total_m3=total_m3 + 1 m3`. wmbusmeters then applies the formula twice for most drivers, and the value is wrong without any message. The warning is under the field while you type and in the log. Give the result a new name instead, for example `corrected_total_m3=total_m3 + 1 m3`.
- **B METERS Hydroclima heat cost allocators (version 0x34)**: a second series, which uses another key, is now read too. Until now such an allocator showed no value. Thanks to kubasaw, who found that key with the help of Arius76's telegrams and display readings.

### Fixed
- **Removing a meter** in the WebUI now removes its entities from Home Assistant too. Until now they stayed there with their last values, and only the factory reset cleared them. The confirmation says so. Entities left from meters removed earlier are not touched: delete such a device in Home Assistant.
- **B METERS Hydroclima heat cost allocators (version 0x34) after New Year**: the add-on kept showing December's reading as the current one. Since 1 January the allocators send another kind of telegram, with the result of the closed year and **without the current reading**. The add-on now reads it: `target_hca` and the average temperature of the previous year are right, and `allocation_hca` is unavailable until the allocator sends it again ([discussion 209](https://github.com/Kustonium/homeassistant-wmbus-mqtt-bridge/discussions/209)).
- The same allocators: `target_hca` (previous year) could show the reading of one of the past months since 1 December. The monthly history now has twelve months instead of ten (`previous_month_11_hca` and `previous_month_12_hca` are new).
- **Telegrams in the last 15 and 60 minutes** of a meter that fell silent: a meter still waiting for its first value kept its last counts, and old counts also raised the telegram rate per minute and the place on the heard list. They now run out everywhere.

## 1.6.39

### Changed
- **Qundis meters set to the `qwater` or `qheat` driver**: please change them to `qwaterv2` or `qheatv2`. The old drivers can show wrong values when a meter encrypts its reading. The names of some values differ between the old and the new driver, so some entities in Home Assistant will be new.
- Driver list (adding a meter, changing its driver, wired M-Bus): drivers that wmbusmeters has replaced are now at the end, under **Old drivers**, each with its successor, for example `qwater → qwaterv2`. Before, `qwater` stood right above `qwaterv2` with nothing to tell them apart. Meters already set to an old driver keep it.
- Developer notes: a development build no longer compiles wmbusmeters each time and does not wait for the tests, which now run several at once. A version still appears only when the build and all tests have passed. Nothing changes in the add-on.

### Removed
- **Qundis walk-by block (`qds_walkby_enabled`)**: the option is gone, because wmbusmeters now reads these telegrams itself. With it on, no configured meter was decoded, of any make: all of them stayed at "Waiting for first telegram" ([#207](https://github.com/Kustonium/homeassistant-wmbus-mqtt-bridge/issues/207)). If you had it on, your meters start decoding after this update and there is nothing to change in the configuration.

## 1.6.38

### Changed
- Developer notes (`patches/README.md`): the local patch for Tauron/KPL electricity meters is described as retired, because wmbusmeters handles these meters itself since 3.1 with the `sanxing` driver. Nothing changes in the add-on.
- README: thanks to pelik911, whose telegrams and display readings made it possible to read B METERS Hydroclima heat cost allocators.
- Board YAML generator follows ESP component **1.46**: the configurations of all nine ready-made boards now have a **Restart** button in Home Assistant. They also have `discovery_unique_id_generator: mac`, so with two boards on one broker the "Restart" or "Uptime" of the second one is no longer ignored. If you replace the YAML of a board you already use, its entities may appear once more under new IDs; delete the old, unavailable ones.

### Fixed
- no value instead of a wrong one for an unknown Hydroclima series (2564ef8)
- B METERS Hydroclima heat cost allocators (version 0x34): some series use another key than the one the add-on knows, and could show wrong numbers. Such an allocator now shows **no value instead of a wrong one**, and the log says once that its telegrams do not fit. Allocators that read correctly so far are not affected.

## 1.6.37

### Added
- meters marked on a board come first on the heard list (2079b42)
- restart button in the configuration of an own board (d7bfe3a)
- Board YAML: a configuration for your own board from the ESP32 list now has a **Restart** button, so the board can be restarted from Home Assistant without unplugging it. The radio-only part does not get one, because it is pasted into a file that may already have a `button:` block. The ready board sets get the button with the next release of the ESP component.
- Heard meters: the ones marked on a board (`highlight_meters` or `target_meter_id` in its YAML) are now **at the top of the list, in a block of their own**, whatever they measure. One that went quiet stays in that block instead of dropping to the bottom.

### Changed
- Spectrum analyzer: the tab and the docs now say that a CC1101 needs ESP component **1.45 or newer** (it said "newer than 1.44", from before that release).

### Fixed
- narrower column gaps on the heard list, so Add stays visible (e9e0c9e)
- Heard meters: the columns are closer together, so the **Add** button no longer falls off the right edge of the table.

## 1.6.36

### Added
- make the ESP32 board list easy to find (4506ff7)
- own board from ESPHome's list of ESP32 boards (b8ecbd8)
- check the pins of an own (DIY) board (c35d304)
- save the board YAML straight to ESPHome (cebaa02)
- CC1101 boards can scan (11c6c6e)
- Board YAML: **Save to ESPHome**. The add-on creates the generated file in the `esphome` folder of Home Assistant, so only **Install** is left. New option `esp_yaml_save_enabled`, **off by default**, in a highlighted block of Settings, linked from the Boards and Board YAML tabs. It never changes or deletes an existing file (it proposes a free name), and lists the entries missing in `secrets.yaml`, reading their names only. Not available in Docker. Without an `esphome` folder in Home Assistant (ESPHome on another computer, or none) the option is not advertised and the message points to Copy and Download.
- Board YAML, own board (DIY): pick your ESP32 from ESPHome's own list (517 boards with ESP32, S2, S3, C3, C5 or C6), enter the pins of the radio module and get a **whole** configuration, which can also be saved to ESPHome. Before, only the radio part was built. The list comes from ESPHome Device Builder (The ESPHome Authors, Apache 2.0), is checked weekly, and does not know radio pins; the boards were not tested with this receiver.
- Board YAML, own board: the generator checks the pins: which cannot work, and which can but need care. Advice only, the YAML is generated either way.
- **New permission:** for this the add-on now declares write access to the Home Assistant configuration folder (`map: homeassistant_config`). Home Assistant cannot grant the `esphome` folder alone or tie the access to an option, so it is there for everyone; with the option off the add-on writes nothing in it.

### Changed
- Board YAML: the list of over 500 ESP32 boards is easier to find. The last entry of the **Board** field now says that it opens the list, the ready sets have their own heading, and a sentence below the field points to it.
- Spectrum analyzer: the CC1101 is now listed as a radio that can scan (it needs an ESP component newer than 1.44, with a 58 kHz filter, so transmitters look wider). The tab no longer calls it impossible, and the docs no longer say the scanner firmware is in preparation, since it ships in ESP 1.44.

### Fixed
- ask for a restart only when the saved option needs one (8832a01)
- offer saving to ESPHome only where its folder exists (c7d11f1)
- Settings: after saving, the message asks for a restart only when the change needs one, and it is shown in the language of the page. The same in the M-Bus tab, where changes never needed a restart.

## 1.6.35

### Added
- remove a board that is gone (58eabea)
- start the decoder again when it cuts every reply wrongly (84e53f1)
- live waterfall and a 'now' line (4b3df25)
- spectrum analyzer names the meter behind a transmitter (09b8422)
- spectrum analyzer tab (3b46ccb)
- frequency and long frames fields in the board YAML generator (000a55a)
- board colour dots from the Panel in the reception column (0e7f6ab)
- flag a silent board - alarm, red node on the Panel, HA online sensor (f0aed1c)
- A board that stops sending its health pulse is now flagged. After 10 minutes of silence the Boards tab shows it as an alarm with the reason (switched off, lost Wi-Fi or MQTT, or hung), and the Panel draws its node in red instead of grey. Before, a board that hung for a day still read "OK".
- New `binary_sensor.wmbus_<board>_online` (connectivity) for every board that sends the health pulse, in the "wMBus Bridge" device. It turns off after 10 minutes without a pulse, so an automation can notify you; if the add-on itself stops, it becomes unavailable.
- Board YAML: two new fields. **Frequency (MHz)** for a meter that sends off the usual channel (empty = the mode's default; `868,35` is written as `frequency: 868.35`), and **Long frames** (`long_gfsk_packets`) for SX1262 boards. Allowed values come from the component's manifest. The tab can also be opened pre-filled: `#esp-yaml?preset=…&listen_mode=…&frequency=…`.
- New **Spectrum analyzer** tab (after Radio): a board with an SX1262 or LR1121 radio and `spectrum_scanner: true` sweeps the 868 MHz band on request. The tab draws the spectrum and a waterfall, lists the transmitters with their offset from the wM-Bus channel (in tolerance ±52 kHz / at the limit ±74 kHz / off the channel) and, for a meter far off its channel, gives the `frequency:` line in the Board YAML generator's syntax with a button that opens the generator filled in. The add-on keeps 15 minutes of scan in RAM only. Needs firmware with the scanner (in preparation); until then the tab is inactive and says which boards could do it.
- Spectrum analyzer: a **Meter** column and the number above the transmitter on the chart. The scanner decodes nothing; the add-on matches its flashes with the frames the other boards received in the same seconds (from their `/rx` metadata) and names a meter after at least 3 matching flashes, below that it shows "?" and the candidates. A meter no other board hears stays unnamed.
- Boards tab: a **Remove board** button on a board that has been quiet for 10 minutes, for one you replaced or renamed. Such a board used to come back after every restart, because the MQTT broker keeps its last messages. The button deletes them together with the board's entities in Home Assistant; meters and other boards stay, and a board that sends again appears again by itself. The tile of a quiet board now says "silent" instead of "online".
- Boards tab: the tile of a quiet board shows when it was last heard and its last known settings, without the setting buttons. It used to look like a running board with the settings it had before, for example one moved to another MQTT broker, and the buttons did nothing.

### Changed
- Wired M-Bus: when the meters answer but the decoder cuts every reply in the wrong place ("stop byte ... is not 0x16"), the add-on now starts the decoder again by itself after two rounds without a reading, as "Save meters" did by hand. Repeats after 1, 5 and 15 minutes, then once an hour, until a meter is read; each restart is in the event list. The cause is not known yet.
- Spectrum analyzer runs live: during a scan the tab fetches only the new rows every 0.4 s (the full page every 5 s instead of everything every 2 s), the waterfall scrolls row by row and a new **now** line shows the last second over the maximum. With scanner firmware that sends a frame every 250 ms the waterfall has four rows a second (75 s on screen); the first scanner builds with one frame a second still work. "Seen (s)" stays in seconds, so one burst over several frames counts once.
- Received / Search: each board in the reception column now has the same colour dot as on the Panel, so a board is recognised at a glance on both tabs.
- Board colours: the mint shade is replaced with silver (black in the light theme). Next to the blue and teal boards it looked like the same colour, so two boards could not be told apart on the Panel and in the reception column.

### Fixed
- a quiet board no longer looks like a running one (cf12e3f)
- hide the fabrication number in the anonymised report (879a8be)
- no verdict from one or two bursts; two tones are one meter (16f99d9)
- factory reset keeps the boards' retained settings; no second M-Bus decoder (330bcba)
- spectrum meter labels of close transmitters no longer overlap (050bec4)
- spectrum tab lists boards from their health pulse; last axis label not cut (cd7bf96)
- spectrum chart colours in style, not in SVG paint attributes (a141143)
- replace the mint board colour, too close to blue and teal (226bac8)
- Spectrum analyzer: a transmitter seen in fewer than 3 seconds of the scan is now marked **too little data** instead of "off the channel", and offers no YAML. The sweep catches a burst at one spot only, so one or two bursts do not show where the meter really sends. The two tones of a T1/C1/S1 meter caught apart (about 100 kHz from each other) count as one transmitter on its channel, no longer as a second one "at the limit".
- Spectrum analyzer: while no board has the scanner, the tab now lists every board that sends its health pulse with its radio chip (it listed only boards with diagnostics on); the last frequency label of the chart is no longer cut off.
- Spectrum analyzer: meter numbers of transmitters close to each other no longer print over each other on the chart (each takes a free lane at the top with a line to its transmitter); "?" guesses are shown in the table only.
- "Remove all meters & reset" no longer loses the boards' listen mode, settings and spectrum analyzer: they are read from the broker again right after the reset, not only after the board or the add-on restarts.
- Report with "Hide the meter number": a second number in the frame, such as the fabrication number, is now hidden as well, in the telegram and in the analysis. For a meter without a driver it stayed readable in both. Reports posted earlier may still contain it.
- Stopping the wired M-Bus, LISTEN and custom-driver decoders waits until they are really gone, so a pipeline reload cannot leave a second decoder on the same M-Bus serial port.
- Panel: the M-Bus box no longer covers the MQTT box when no radio meter is configured.

## 1.6.34

### Changed
- Board YAML generator follows ESP component 1.42: the LilyGO T3 V3.0 TCXO preset now uses radio CS GPIO18 (was GPIO7).

### Other (review)
- Change GPIO for LilyGO T3 V3.0 TCXO preset (409cccd)

## 1.6.33

### Added
- board YAML for own (DIY) boards (478bfdd)
- Board YAML tab builds a board's ESPHome config (4ca24ea)

## 1.6.32

### Fixed
- entities of slow and pausing meters no longer expire between telegrams (ec18293)

### Other (review)
- drop issue number from comment (color-token test reads #193 as a hex color) (6e0dbb1)

## 1.6.31

### Fixed
- keep templated field names; Discovery reads external_* drivers too (1f9bdcc)
- list the fields of an external_* driver (04d3899)

## 1.6.30

### Added
- skins - dark, light, auto and high contrast (187663a)
- menu icons, one button system, one banner for boards without settings (5e72e61)

### Changed
- merge near-identical colour shades (c36264e)
- every colour goes through a CSS variable (aca318b)

### Fixed
- red cross on the English flag, a cog for Settings (9214a07)
- sort arrows larger and brighter, hint set apart (290a5ef)

## 1.6.29

### Added
- export logs with meter numbers and identifiers masked (17c7125)

### Fixed
- log export counts only the meters the log contains (78f3f03)
- read every detect form wmbusmeters accepts (9f9e889)
- meter rhythm from its receptions of the last hour or day (75332a7)

## 1.6.28

### Added
- ask the add-on author about a meter no driver knows (f6450b0)

### Fixed
- no wmbusmeters issue for a meter no driver knows (f001126)

## 1.6.27

### Fixed
- Hydroclima v0x34 field names follow the wmbusmeters driver (561e48e)

## 1.6.26

### Added
- board rate on the Panel is the median of the last 15 minutes (82257eb)

### Fixed
- allocator main value and editor fields for add-on drivers (8ccce01)

## 1.6.25

### Added
- vendor formats in the driver picker and as candidate hints (1370da1)
- vendor formats, starting with B METERS Hydroclima v0x34 (d3fc7a5)

### Fixed
- vendor stage output reached wmbusmeters' stdin, not the decode stream (cbb9077)
- same RSSI rule in the Python publisher path (51048d7)
- per-board RSSI entities under Diagnostic, still enabled (415fbc8)

## 1.6.24

### Fixed
- Received page did not load with ignored candidates (aa90b54)

## 1.6.23

### Added
- show the meter's own number under a radio module's id (af0a932)

### Fixed
- do not show a monthly history field as the meter's value (96e3d71)
- hide the old candidate row of a module meter's own number (3151528)
- LISTEN-instance preview telegrams of a module-read meter go to the candidate (251422b)
- a decoded telegram belongs to the meter its name names (0cb6e03)
- preview of a candidate behind a radio module books its own value (8b2e4e2)
- match a meter read through a radio module by its name (issue 182 in the stable repository) (5e32852)

## 1.6.22

### Added
- a board behind an ESP-NOW bridge keeps the bridge line on its settings tile (00e770b)
- show chip, listen mode, bridge and link signal for a board behind an ESP-NOW bridge (a071363)
- board behind an ESP-NOW bridge is not shown as older firmware (edf9a3d)

### Fixed
- the report note no longer says the analysis was decrypted (614217f)
- do not claim decryption, label the driver by its source (3a756af)
- the ESP-NOW tile without settings now points to rebuilding node and bridge (a042f87)

## 1.6.21

### Added
- board tiles switch the new settings, each with what it does (183e6f6)
- YAML options with a description on each board tile (fb9ad90)
- status lights per board with a 24 h memory (0d7eaa1)
- show each board's band on the Panel and split the radio environment tab by band (aafa101)

### Fixed
- board settings in the same order on every tile (9f3c1fb)
- drop the read-only YAML options list from the board tiles (6c037a9)
- reception light learns first, diagnostics folded under the lights (0982c34)

### Other (review)
- board tiles show every setting a board announces (CC1101 RX filter, carrier sense), not only listen_mode (b75a3ab)

## 1.6.20

### Other (review)
- radio env heatmap green = normal (median), yellow = quietest, red = busiest; far-meter chart explained, with a scale, hour marks and the best hours highlighted (0f2dce6)

## 1.6.19

### Other (review)
- radio env says 'no frames from the boards' only when every board is silent (6b916e5)

## 1.6.18

### Added
- Boards tab with board settings, starting with the listen mode (c039494)

### Other (review)
- Panel flow DEC counts its own radio meters (not total minus wired), instance tiles wide enough for the last-reading text, short M-Bus input label (50df796)
- decoded count and last decoded time kept in runtime files, so status.json no longer shows 0 (336dfaf)
- boards in the Panel flow and the Boards tab in alphabetical order, so they no longer jump with whichever spoke last (6b9a845)
- DEC tile shows the age of its newest reading instead of pipeline.decoded_count (which the RAW counter resets to 0) (9121e71)
- Panel flow MQTT and decode tiles wide enough for broker name and 'status + discovery' (1ca4e74)
- Panel flow HA tile wide enough for its status in every language; node text clipped inside the box (5fb3560)
- board tiles on the Boards tab use each board's colour from the Panel flow (7a818c9)
- wait for bash's zero-meter LISTEN parser before reading the decode stage's files (47de911)
- Panel flow shows every wmbusmeters instance (DEC, EXT, LIST, M-Bus) wired as in the code (81fdb20)
- Panel becomes a live flow diagram (boards -> MQTT -> wmbusmeters -> HA) with meter tiles; Statistics view and event list removed (3c209aa)
- radio env arrows show trend against typical, colours rank the boards (390613d)
- radio env board table ranked green/yellow/red with arrows, 3-colour heatmap, capitalised labels (8c205a7)
- radio env heatmap coloured green/yellow/red by min/median/max with legend (1e20a31)

## 1.6.17

### Fixed
- Radio environment names the best far-meter hours only with data (ce60ddb)

## 1.6.16

### Fixed
- name the board behind the Radio environment headline (1ea9851)

## 1.6.15

### Added
- Radio environment tab (38b5ac3)

### Fixed
- Radio environment rate from the time actually counted (ed20ba0)

## 1.6.14

### Added
- pick the field a meter shows as its value (ea3f6e0)

### Fixed
- a meter's shown value skips the fields the user unticked (0bed515)
- the Report button analyses a meter with its external driver (f9719a7)
- hide esp_diag_history_enabled, an LR1121 developer capture (9d37db1)

## 1.6.13

### Added
- **External wmbusmeters drivers (.xmq), off by default (`custom_drivers_enabled`).**
  With the option on, a DRIVERS tab appears. A driver file is uploaded from the
  browser, never copied by hand. Every file is checked in a wmbusmeters process of
  its own before anything uses it, and a file with an error is refused with the
  reason. The driver name must start with `external_`. By default a file is treated
  as confidential (NDA) and left out of Home Assistant backups; a tick says it may
  go into them.
- **Meters set to an external driver are decoded by a separate wmbusmeters
  instance.** A faulty driver cannot stop the other meters: wmbusmeters ends on a
  bad driver file, and a driver whose detect data matches a built-in one takes that
  driver's place in the process that loads it. The main instance never loads an
  external file. The separate instance stops after five quick crashes in a row
  until the next reload; the DRIVERS tab shows its state. The decoded telegrams are
  published exactly like the others.
- A meter set to an external driver that is not uploaded or not accepted is skipped,
  and the log says why. Accepted drivers appear in the driver list under
  "External", and Compare can decode with them.
- **The DRIVERS tab lists the meters on air each uploaded driver is for**: those
  whose latest frame has a manufacturer, version and type from the driver's detect
  block, each decoded on trial with a few values shown, your own meters first. A
  button adds a new meter with the driver or switches a configured one to it. On
  RECEIVED / SEARCH such a meter gets a "matches: <driver>" pill.
- **SAVE + RESTART ADDON:** on SETTINGS, once an option is changed, the top-bar
  restart button saves the options and restarts, so there is no need to scroll
  down to "Save options" first. A failed save restarts nothing.

### Changed
- The README states the measured size of the RX history: with six boards, 48 hours
  take about 180 MB, up to about 220 MB just before a trim (the 1.6.11 estimate,
  150-190 MB, assumed 14,000 frames an hour).

### Fixed
- The DRIVERS tab is fetched again on every visit and every 30 s: after a meter was
  switched to an external driver, it still showed the state from before.
- The trial decode shows the meter reading (total_*, then current_*) first.
- The "choose file" button on the DRIVERS tab is readable on the dark theme.

## 1.6.12

### Fixed
- Text in the logs can be selected and copied. In the wmbusmeters log, releasing the
  mouse after selecting collapsed the row; the opened JSON no longer reacts to clicks,
  so collapse a row from its heading. Live updates now wait while log text is selected,
  and a badge says so.

## 1.6.11

### Added
- **RX history can be kept in hours (`esp_rx_history_hours`: 0, 12, 24, 48 or 72,
  default 0).** At 0 nothing changes: the last 90-100 thousand frames, which with
  several boards is only hours. The other values keep that many hours whatever the
  number of boards, up to a quarter more before each trim; at 14,000 frames an hour,
  48 hours is about 150-190 MB. The file is limited to 1 GB and 1 GB of disk stays
  free, though at least 32 MB of the newest frames stay. A longer history is refused
  at start on an SD card or eMMC, under 2 GB of RAM or under 2 GB of free disk; the
  add-on then keeps the default and says why in the settings. Turning it on removes
  what is older than asked, at the first trim.
- **With `esp_rx_api_enabled`, the RX history can be downloaded for the last 2-48
  hours or as a whole**, from buttons on RECEIVED / SEARCH that show how far the
  history reaches. The file is sent piece by piece, so it no longer takes memory: a
  history of 350,000 frames took 457 MB. The browser cannot show the progress, and a
  download cut off by an add-on restart can look finished, with the file truncated.
- The RX options have their own block in the settings.

### Changed
- `GET /api/esp-rx?download=1` without `limit` returns everything inside the time
  range (it was 1000 frames), a `limit` above 100,000 is no longer cut down,
  `limit=0` means everything, and the JSON is compact. `hours=N` is new. Without
  `download` the API works as before.
- The RX history (`esp_rf_rx_history.jsonl`) is left out of Home Assistant backups:
  it can reach 1 GB and is evidence of reception, rebuilt as frames arrive. A restored
  backup starts it empty.

### Fixed
- RECEIVED / SEARCH says "No candidates for this filter" when the media chips hide
  every candidate, instead of an empty space.
- `qds_walkby_enabled` and `esp_diag_history_enabled` have an explanation in the
  settings; they showed only their names.

## 1.6.10

### Added
- **The wmbusmeters log (LOGS → wmbusmeters) shows each decoded telegram's
  frame hex and whether it was a full or a compact frame.** wmbusmeters adds the
  hex (decrypted when the meter has a key); the badge next to the meter name
  says *full frame*, *compact frame* or *manufacturer format*. A compact frame
  decodes only after wmbusmeters has seen a full frame of that meter or knows
  its format, so this shows at a glance whether full frames arrive. The hex is
  in the expanded JSON, ready for a driver question. It stays in the log: the
  field is removed before MQTT, Discovery or the recorder see the telegram.

### Fixed
- **RECEIVED / SEARCH: the media chips of the candidate list no longer hide the
  configured meters.** Picking a medium that none of the configured meters had
  (e.g. warm water) made the whole "configured meters on air" section vanish.
- **Cumulative readings no longer turn "unavailable" when a meter is silent by
  schedule** (#165). Every entity carried an `expire_after` of one hour (or twice
  the meter's average interval), so a meter that transmits only on weekdays
  07-18 went unavailable every evening and weekend and the Energy dashboard read
  zero. Readings with `state_class` `total` / `total_increasing` (e.g.
  `total_m3`, `total_energy_consumption_kwh`) now keep their last value until
  the next telegram, as with the upstream wmbusmeters add-on. The meter's status
  entity and the instantaneous fields keep `expire_after`, so Home Assistant
  still shows when a meter has gone quiet - for meters that report a `status`
  field. A meter without one (some izar, for example) no longer shows silence in
  Home Assistant at all, only in the add-on's own panel, which judges it from the
  last telegram as before. Do not build a "meter is dead" automation on
  `total_m3`. Takes effect when the discovery config is resent (the meter's
  first telegram after the add-on restarts).
- **Heat meters reporting energy in GJ or MJ** get `device_class: energy`. Their
  cumulative fields (`total_energy_consumption_gj` and the like, named
  total/consumption/production) also get `state_class: total_increasing`, so they
  are covered by the fix above and can be added to the Energy dashboard; before,
  they had no class and kept expiring after an hour of silence. Other GJ fields
  (e.g. `previous_gj`) are treated like their kWh counterparts.

## 1.6.9

### Added
- The issue-report dialog can generate a copy with common identifiers masked
  and open a pre-filled question to the add-on author for bridge-side problems.
- Issue reports name the exact bundled wmbusmeters build and the Home Assistant
  add-on/MQTT setup, so upstream receives reproducible context.

### Changed
- **The bundled decoder moves from wmbusmeters 3.0.0 to 3.1.1.** Most meters
  decode exactly as before; the following bullets describe the user-visible
  exceptions.
- **Tauron / KPL electricity meters (manufacturer `KPL`, e.g. Sanxing S34U28)
  move to the `sanxing` driver by themselves.** wmbusmeters now supports these
  meters with its own `sanxing` driver, and the add-on's KPL patch steps aside.
  Under `amiplus` (what this add-on's README said so far) wmbusmeters rejects
  them ("decrypted content failed check"); the first time it does, the add-on
  writes that meter with `sanxing` from then on and reloads the decoder, with a
  line in the log. Your configuration is not changed; for new meters use
  `sanxing` or `auto`. Checked on a telegram with a real S34U28's records
  (upstream's sanxing test): `sanxing` gives the same fields and values as
  `amiplus` did, plus `absolute_max_power_consumption_kw` and `fabrication_no`.
  Entities are keyed on the meter id and field name, so they stay the same,
  history included.
- **Qundis qwaterv2 walk-by frames (version 0x1A)** keep all their values. 3.1.0
  lost them (total, target and yearly values); the fix went upstream from this
  project and is in 3.1.1.
- **Renamed fields - the Home Assistant entity changes name, its history stays on
  the old one:**
  - Kamstrup water (`kamwater`, flowIQ / Multical 21): `max_external_temperature_c`
    -> `max_external_temperature_last_month_c`; new fields
    `max_flow_last_month_m3h`, `accoustic_noise` and the `time_*` alarm durations.
  - Sensus/Itron `aquastream`: `total_tariff1_m3` -> `total_backwards_m3`.
- `qheatv2`: `device_error_date` is empty instead of the placeholder date
  2128-03-31 when the meter reports no error.
- `amiplus`: new field `absolute_max_power_consumption_kw`.
- `izar`: wmbusmeters marks the driver as deprecated in favour of `izarv2`
  ("upgrade before 2026-12-01"). It still works in this version.
- `qheat` and `qwater`: wmbusmeters marks these drivers as deprecated in favour
  of `qheatv2` and `qwaterv2` ("upgrade before 2026-12-01"). They still work in
  this version.
- wmbusmeters' JSON names the driver in a field `driver` instead of `meter`.
  MQTT state keeps `meter` as a compatibility alias with the same value, so
  existing external consumers continue to work (for example Node-RED flows
  using `value_json.meter`); new integrations should use `value_json.driver`.

### Fixed
- Candidate medium cells keep the icon above the translated label in every
  language instead of putting German `Wasser` beside the icon.
- The report dialog's Cancel button is visually distinct from its sharing actions.
- Reports analyse the longest stored frame for the meter, name the runtime
  wmbusmeters version correctly and keep their modal buttons usable on narrow
  screens. A badge shows when live WebUI updates are held while a dialog is open.
- `driver_deprecated_by` stays visible as a driver-migration warning in the
  WebUI but no longer creates a separate Home Assistant text entity.
- Anonymised issue reports also mask labelled `serial_number`, `prefix` and
  `fabrication_no` values. The dialog now describes this as best-effort masking
  and asks the user to review the report before sharing it.

## 1.6.8

### Fixed
- preview decodes compact frames after a full one (5bad8ac)

## 1.6.7

### Added
- pin the top table scrollbar under the sticky bars (25802d0)
- frames and RSSI per band on each board's pill (fc3b80f)

## 1.6.6

### Added
- horizontal scrollbar above wide tables (36cf74c)

### Fixed
- recover from an add-on restart or an expired ingress session without F5 (3e06161)
- no gap above the sticky filter on narrow screens, labels in cards (f76682d)

## 1.6.5

### Added
- signal of every board in the unfolded reception list (dc86ac1)
- signal badge per meter, compact candidate actions, readable wmbusmeters log (a406e1f)
- live ESPHome and wmbusmeters logs, compact reception column, cards on narrow screens (636428c)

### Fixed
- board pill shows the band the board received the meter on (ab6de49)
- signal and listen band on each board pill, no separate signal badge (97eebac)
- short per-band encryption labels that do not wrap (6e97dea)
- encryption per band in the candidate table (609b7a1)
- mark sortable headers, keep candidate actions on one line (8075fd4)
- candidate table sorted by ID by default, sortable columns (d4171d1)

## 1.6.4

### Fixed
- hand RAW telegrams to the decoder at once with a single meter (fa7659e)
- With a single meter (or a few that transmit rarely), decoded telegrams arrived late and in pairs: each one waited inside the add-on for the next one, sometimes for minutes, and two were then decoded at the same moment (#157, reported by @kajak4u). A regression since 1.6.0: the decoder reads the publisher's RAW stream through `cat`, which copies with `splice`, and a splice from a TCP socket hands data on only once more arrives. Installations with many meters were not affected in practice, as their traffic kept pushing the data through. The stream is now read with `dd`, and `tests/test_raw_source_latency.sh` checks that every RAW line reaches the decoder at once.

## 1.6.3

### Fixed
- read the driver name from "meter" or "driver" in wmbusmeters JSON (c6a5860)

## 1.6.2

### Added
- sticky filter bar + "include saved meters" toggle in Received/Search (fd0ac97)
- generic driver + ID-prefix filtering in the Received/Search candidates table (0031c98)
- Received/Search: filter detected candidates by driver (contains) and by serial-number prefix, alongside the existing media and value filters — helps large fleet deployments with hundreds of candidates. The filter bar stays pinned while the tables scroll, and an optional "include saved meters" toggle extends the driver/ID filter to the configured-meters table too (#151).

### Fixed
- stick the Received/Search filter bar below the topbar, not over it (117ab22)
- clean up the sticky Received/Search filter bar edge (849a1e7)

## 1.6.1

### Fixed
- Add-meter modal now scrolls on short / Full HD screens so the footer buttons stay reachable (#153).
- Discovery Doctor and other dialogs now scroll on short / Full HD screens so their footer buttons stay reachable even with many meters.

## 1.6.0

### Added
- show each wired M-Bus meter's silence, a "Some meters answer" bus state and "x of y answer" on the panel (a2581a6)

### Changed
- publish everything through one persistent MQTT connection (fbb0daf)
- build Home Assistant Discovery and state of decoded telegrams in the publisher (99f24cf)
- run the ESP subscriptions (rssi, /rx, RAW tracker, health, HA birth, meter flags, summaries, snapshots, windows, diagnostic events, $SYS) in the publisher (9098ecb, 8dc9b8a, cbcaf70, aa94d3e, 5f07897)
- feed the decode and LISTEN pipelines from the publisher's RAW stream (b8207e9)
- book candidates, LISTEN, Diehl/SAP registration, the preview one-shot, the decode output and SEARCH in bridge_ledger.py (63574a1, 85fd575, 4c2949b, bd7260a, 004f88d)
- read the wired M-Bus decoder output and write its config and meter files in wmbus_mbus.py (d259ffb, 4024586)
- write the radio path's meter and preview files and clean up stale candidates in wmbus_meters.py (dc4db8f, d4044d3)
- pick the M-Bus meter driver from a list of the shipped drivers, "Other…" for any other name (b6ecc18)

### Fixed
- stop removing the total_m3 entity from Home Assistant on every pipeline start (babfad5)
- keep candidate preview values across a restart (eda2108)
- keep the wired M-Bus decoder single across a soft reload - a second one on the same serial port split every reply (cac245c)
- refuse a wired M-Bus meter list with a name or an address used twice (a2581a6)
- accept the p0 address in the wired M-Bus meter files, as the WebUI does (5a0e0d7)
- skip partial, negative and reactive registers as a meter's reading in the meter table (c985101)
- show the bus state in the M-Bus tab header instead of a fixed "Traffic healthy" (cc6d356)

### Notes
- The add-on's work per frame and per telegram moved from bash to Python.
  Discovery, states, the ESP subscriptions, candidates, the preview, SEARCH
  and the wired M-Bus run in a few long-lived Python processes, instead of a
  chain of jq/awk calls for every telegram. Nothing changes for the user:
  entities, MQTT topics and options stay the same - the retained Discovery
  configs of the old and the new version were compared byte for byte (51 of
  51 identical) and the meter readings match to the last digit.
- Measured on the same hardware with the same traffic, the old and the new
  version switched in turn (CPU of the add-on, share of one core): on an
  Intel N97 with Mosquitto 16.3% -> 4.4% on average and 41% -> 9% at peaks;
  on an Intel i3-3220 with EMQX 12.8% -> 5.4% and 31% -> 12%. The add-on
  keeps one connection to the MQTT broker instead of about a dozen.
- Every moved part keeps its bash path as a fallback, switched by an
  environment variable (for example LEDGER_DECODE_IN_PYTHON=false); none is
  needed in normal operation.
- Wired M-Bus: tested against a simulator through a real serial port
  (answering, silent, late, foreign protocol, ACK only, two meters on one
  address, damaged checksum, a water and an electricity meter), not against
  real meters. Reports from real buses are welcome.

## 1.5.79

### Changed
- keep the ESP subscribers connected instead of reconnecting every 90/180 s (259f3bd)

### Fixed
- ask a broker that refuses $SYS again after an hour, and say so in the WebUI (ecf14fe)

### Notes
- Fewer connections to the MQTT broker. The add-on's ESP subscribers (RSSI,
  health, diagnostics, the Home Assistant status topic and others) now stay
  connected. Before, each of them disconnected and connected again every 90 or
  180 seconds - about 4 new broker connections a minute, each a login and a few
  lines in the broker's log - and every retained topic was sent again each
  time. They still reconnect by themselves when the connection drops.
- EMQX users: EMQX does not let the add-on read `$SYS` by default (its ACL
  allows it to localhost clients only). The add-on asked again every 2 minutes,
  which left an `authorization_permission_denied` warning in the EMQX log each
  time; it now asks again once an hour. The WebUI MQTT panel shows "unknown —
  the broker does not share $SYS with the add-on (its ACL)" instead of "—" for
  the broker software. Nothing else depends on it. Mosquitto is not affected.

## 1.5.78

### Added
- keep the status files in RAM and save them every few minutes (f9c37ad)
- show the storage medium of the data directory in the wmbusmeters panel (9852c87)
- log the storage medium of the data directory at start (3a35e71)

### Changed
- publish the board coverage sensor only when it changes (c2ab4e3)
- keep the preview one-shot working directories in RAM (6f159be)

### Fixed
- send SIGTERM to bridge.sh's whole process group and wait for it (276f951)
- end bridge.sh on SIGTERM instead of restarting the pipeline (fa831a3)

### Notes
- The status files now live in RAM. The add-on rewrote about 20 small status
  files every few seconds (candidates, reception per board, counters); on a
  spinning disk every one of them is a separate write. They are now kept in
  `/tmp`, which is in RAM in the add-on, and saved to the data disk as one file
  (`/data/runtime_state.tar`): every minute on an SSD or NVMe disk, every ten
  minutes on an HDD, eMMC or SD card, and when the add-on stops; at start they
  are restored from it. On the first start the existing files are moved there
  once. Measured on a test install without configured meters: the add-on wrote
  280-300 KB/s to the disk with 1.5.76, 85-105 KB/s with 1.5.77 and now under
  1 KB/s. After a power cut the statistics of the last few minutes can be
  missing; meters, keys and options are not affected.
- The WebUI shows the storage medium the add-on detected: Panel →
  **wmbusmeters** → **Data storage** (NVMe, SSD, HDD, eMMC or SD card; in a
  virtual machine it also names the hypervisor, because a virtual disk reports
  whatever the hypervisor says).
- Stopping or updating the add-on no longer runs into "s6-svwait: fatal: timed
  out": the stop signal now reaches the whole bridge at once, so it stops
  within seconds and saves the status files first.
- The "<board> meters heard" coverage sensor is published when its value
  changes and at least every 15 minutes, instead of every minute; its frames
  attribute can be up to 15 minutes old.
- Docker: the RAM directory is optional, see the commented `tmpfs` and
  `WMBUS_RUNTIME` lines in `docker/examples/docker-compose.yml`. Without them
  the status files stay in `/config` as before.
- Correction to the 1.5.77 notes: "an HDD is now busy about a tenth of the
  time" came from a single evening measurement and is withdrawn. The two-thirds
  drop of the bytes written was real; the number of separate writes stayed
  until this release.

## 1.5.77

### Changed
- write the refreshed candidate rows at most every 5 s (e0dd115)
- append to status_seen.tsv and cut it back only past 6000 rows (1828ade)

### Notes
- The add-on writes about two thirds less to the disk. Every telegram of a
  candidate (a meter on air that is not configured) rewrote four whole status
  files; now one small row is appended per telegram and the other files are
  written at most every 5 s. Measured with the same radio traffic: 280-300 KB/s
  before, 85-105 KB/s after, on a site without configured meters. On an HDD
  the disk was busy about half the time in daytime and is now busy about a
  tenth; on eMMC and SD cards (Home Assistant Green, Raspberry Pi) this means
  much less wear. On an SSD or NVMe disk there is no visible difference.
- In the WebUI, "last seen" and the reception counters of a candidate can lag
  up to 5 s behind. Nothing else changes: new candidates, the preview decoding
  and the configured meters work as before.

## 1.5.76

### Changed
- book the zero-meter listen output in bridge_ledger.py (eb9a9a6)

### Fixed
- pass the stage's mode explicitly; clean the measuring scripts (68f9f2e)

## 1.5.75

### Changed
- write the per-message tables at most every 5 s (fd0df07)

### Notes
- Since 1.5.74 fields that are not running meter readings no longer get
  `state_class: measurement` when their `device_class` is `energy`, `water` or
  `gas` (for example `previous_kwh`, `historic_m3`, `target_m3`). Home Assistant
  does not allow `measurement` for these device classes and logged a warning
  for them. Such fields now have no state class, so Home Assistant may show a
  repair saying the entity no longer has a state class. The entity and its
  value keep working; only long-term statistics stop for that field. Resolve
  the repair under Developer tools → Statistics (delete the old statistics) or
  ignore it. Running totals such as `total_m3` and `total_kwh` keep
  `total_increasing`.

## 1.5.74

### Changed
- remove the bash bookkeeping that bridge_ledger.py replaced (37544ed)

### Fixed
- never give water or gas fields state_class measurement (de57e73)
- never give energy fields state_class measurement (c96c28f)

## 1.5.73

### Changed
- decode a candidate with a value again at most every 5 min (44b7943)
- parse the pure LISTEN output in bridge_ledger.py (d6ce84c)

### Fixed
- do not overwrite a candidate reclassified during a refresh (184cf20)

## 1.5.72

### Changed
- refresh registered Diehl/SAP candidates in bridge_ledger.py (3938da5)

## 1.5.71

### Changed
- count RAW telegrams in bridge_ledger.py (8b0b483)
- book the per-board /telegram tracker in bridge_ledger.py (7bfbbcf)

## 1.5.70

### Added
- add bridge_ledger.py with lock-compatible TSV helpers (4530cb9)

### Changed
- book /rx messages in bridge_ledger.py (d547f21)
- book rssi/<id> messages in bridge_ledger.py (5391c3a)
- move per-message bodies of the tracker, /rx and rssi subscribers into functions (939c249)

### Fixed
- stop the rssi subscription when bridge_ledger.py ends (36e2b4f)

## 1.5.69

### Changed
- match preview files without subshells on every RAW telegram (ee7a849)

## 1.5.68

### Changed
- store RSSI only for decoded meters, read /rx fields with one jq (a71b02a)

### Fixed
- join RSSI for meter ids containing hex letters (2b5e57b)

## 1.5.67

### Changed
- stop forking per field and per board on every decoded telegram (40c48ef)

## 1.5.66

### Fixed
- stop calling a meter "AES required" when its value decodes without a key (c76d647)

## 1.5.65

### Added
- show every band a meter is heard on, from per-frame /rx mode (4d5adfd)

## 1.5.64

### Fixed
- keep retained diag replays out of the event log (e3b46ae)

## 1.5.63

### Fixed
- English fatal MQTT messages and WebUI fallbacks (bed1e1a)
- stop logging a retained boot as a restart every 3 minutes (73bcec8)

## 1.5.62

### Added
- let a wired M-Bus meter exclude fields like a radio one (567abe4)
- sweep the whole primary-address range from one click (077381d)
- accept p0, the address a meter answers on before it is configured (ff98419)
- stamp the M-Bus console with a time and a reading number (bca1b65)
- apply wired M-Bus changes with a soft reload instead of an add-on restart (d925bb7)

### Fixed
- give the Meters tab an order that receptions cannot change (455fd13)
- route wired meters to the M-Bus tab from the Discover panel (be22224)
- keep M-Bus meter edits in state so typing survives and enables the buttons (a066cd4)
- stop wiping M-Bus AES key and field lists on "Save meters" (16f2d9f)

### Other (review)
- Make radio diagnostic history opt-in (f353cc3)
- Persist ESP radio diagnostic history (6f8910e)

## 1.5.61

### Other (review)
- Do not flag a single restart as needing attention (c705be4)

## 1.5.60

### Other (review)
- Fix awk boot ID comparisons (26c9b93)

## 1.5.59

### Fixed
- pin the coverage sensor entity_id with object_id (910339b)

## 1.5.58

### Added
- publish per-board meter coverage as an HA sensor (4b32c1a)

### Fixed
- let shellcheck resolve the sourced lib (62710b3)

## 1.5.57

### Added
- let a configured meter be renamed (5348662)

## 1.5.56

### Fixed
- remember which Configuration sections the reader opened (24caf68)

## 1.5.55

### Added
- make the Configuration section collapsible (950e4e8)

## 1.5.54

### Added
- render the ESP configuration snapshot in the panel (59fc422)

## 1.5.53

### Added
- diagnostics tab, and make a silent restart visible (a1aa748)
- classify, validate and decrypt the Qundis walk-by block (opt-in) (f54b550)
- **Qundis walk-by block (`qds_walkby_enabled`, off by default).** Qundis meters
  pack their whole walk-by payload into one manufacturer record (`0DFF5F`, LVAR
  0x35, 53 bytes) on CI=0x78 frames. Since the 2026 generation that block is
  encrypted *inside* the record -- the frame carries no TPL header, so wM-Bus
  correctly reports it as unencrypted and nothing flags it. The new option adds
  a stage ahead of the decoder that:
  - rejects any walk-by record it cannot validate, instead of letting the
    decoder's single-byte gate (`blob[9] == 0x13`) match random ciphertext
    1 time in 256 and publish it as a reading. Verified against wmbusmeters
    3.0.0: the frame from upstream issue #2025 decodes to `total_m3 15430.611`
    with `status: OK` on a meter reading 1.387 m3; through this stage the same
    frame yields only `meter_datetime`.
  - decrypts the block (AES-128-CBC) when the meter's ordinary AES key is
    configured -- the same key its CI=0x7A frames already use, not a separate
    walk-by secret -- and hands the decoder the plaintext record.
  - classifies every telegram as `QDS_PLAINTEXT_OK`, `QDS_ENCRYPTED_PAYLOAD`,
    `QDS_DECRYPT_FAILED`, `QDS_UNKNOWN_LAYOUT` or `QDS_NO_MFCT_BLOCK`, each with
    the meter version, type, CI, the DIF/VIF records found and the reason for
    rejection -- never a bare "no values".
  With the option off the decode path is byte-for-byte unchanged.

### Fixed
- Strict BCD validation on manufacturer-block fields: a nibble above 9 now
  rejects the record instead of being read as a decimal digit. The decoder's
  `extractDVdouble()` maps hex A-F to "digits" 17-22, which is how ciphertext
  bytes `9E D5 FE 13` became the reading 15430.611.

## 1.5.52

### Added
- download retained ESP RX history (2ad37f2)
- expose opt-in ESP RX evidence API (a0fecfc)
- consume structured ESP RX metadata (951912d)
- track per-meter reception by ESP source (0e61a25)

### Fixed
- recognise upstream's own KPL handling by its real name (8e81126)

## 1.5.51

### Added
- decode Tauron/KPL meters via a self-retiring patch to the pinned decoder (3eae103)
- Tauron/KPL electricity meters (Poland) can now be decoded. These meters put a
  non-standard prefix where the standard puts the two bytes that confirm a
  decryption succeeded; upstream `wmbusmeters` reads that as a wrong key and drops
  the whole telegram, reporting *"did you use the correct decryption key?"* while the
  key is in fact correct. The add-on now carries a local patch to the pinned decoder
  that rewrites the prefix — only for meters whose manufacturer flag is `KPL`, and
  only when the exact byte pair matches, so no other meter can be affected.
  Configure such a meter with the driver `amiplus`: automatic detection cannot find
  it, because no upstream driver claims this manufacturer.
  The patch retires itself. It is skipped as soon as upstream grows its own KPL
  handling, and it fails the build if it stops applying, so the monthly pin bump
  cannot quietly ship an image without it.
  A synthetic KPL telegram was constructed to prove the patch does what it claims,
  and it is committed as a golden fixture: without the patch the decoder emits no
  JSON for it and the test fails, with the patch it decodes. Measured A/B on two
  builds of the pinned decoder, and the unpatched run prints the correctly
  decrypted plaintext on the very line where it blames the key.
  **Not verified against the meter.** Nobody here owns one and no raw telegram was
  available; this rests on a user report. What is verified: the patch applies to the
  pinned commit, compiles, and leaves both upstream's own test suite and this
  repository's 14 golden decode fixtures passing. If you have such a meter, please
  open an issue with a raw telegram.

## 1.5.50

### Fixed
- the main README described a radio-only add-on. Wired M-Bus shipped in 1.5.49 and was
  documented in depth in the five user guides and the architecture notes, but the sections
  a first-time reader actually reads — the statement of purpose, the data-flow diagram and
  the key-features list — still described a single MQTT input path. Read against the M-Bus
  tab that the same version installs, the purpose sentence ("decode wM-Bus **without a
  local radio dongle**, using **external receivers** and **MQTT as the input**") was no
  longer true as written.
  Both language halves now name the wired path where the reader meets the project, always
  with all three qualifiers together: optional, off by default, and not verified against a
  real bus. The diagram shows both paths and states where they converge — the entity layer
  never asks where a decoded telegram came from. The add-on description in `config.yaml`
  says so too.

## 1.5.49

### Added
- diagnose replies during address scan (47f43aa)
- detect wired meter drivers (6b99fe6)
- guide engine startup and suggest drivers (31b00a3)
- surface wired meters across dashboard (a1fd3bc)
- add bounded bus diagnostics (c1d2f40)
- show why nothing is arriving on the bus (67bf5c9)
- fence off the M-Bus options in the settings form (b24aed1)
- poll wired M-Bus meters from a serial bus (7fef93b)
- the primary-address scan now combines presence detection with an immediate
  data request. Every scanned address reports both whether it acknowledged and
  whether its reply is valid, ACK-only, foreign, incomplete, checksum-failed or
  multiple, removing the need to click Poll once for every test address.
- wired meters can request a driver suggestion from the analyzer in the bundled
  `wmbusmeters`. Detection performs one bounded diagnostic poll, fills the field
  for review and never saves a guess automatically.
- the ESP8266 wired M-Bus simulator now exposes real upstream `aptmbusna` water
  and `nemo` electricity telegrams on primary addresses p8 and p9. This verifies
  driver detection and distinct volume, flow, energy and power units instead of
  exercising only the original synthetic temperature reply.
- wired M-Bus: the add-on can now poll meters on a serial bus itself, as a third
  wmbusmeters instance next to DECODE and LISTEN. Everything downstream is
  unchanged — the same drivers, units, Discovery and calculated/constant fields —
  because the entity layer never asked where a decoded telegram came from.
  Two independent gates, both off by default: one shows the tab, the other starts
  the engine. With them off the add-on behaves exactly as before, and a machine
  with no bus sees no change at all.
  What the tab does differently from a naive port picker, and why:
  - it **never scans ports**. `detectMBUS` in the decoder only opens a device and
    declares success, so scanning cannot confirm the right one — while on a typical
    Home Assistant machine one of those ports is a Zigbee coordinator, and M-Bus
    polling transmits. `donotprobe=all` is on by default;
  - it stores the **serial number** of the chosen port, not just its path. A `/dev`
    node is reused: after replugging boards, `ttyACM0` pointed at different hardware
    within minutes while every health check still read "ok". If the identity no
    longer matches, polling refuses to start;
  - it prefers `by-id`, but **falls back to `by-path`** when two identical adapters
    claim the same `by-id` link. That link then names one of them and there is no
    way to tell which — measured with two CH340 cables;
  - it warns about devices people genuinely mistake for a converter: an RTL-SDR, a
    DVB-T tuner, a Zigbee coordinator, and the user's own ESP bridge, which appears
    in the list right next to the real thing;
  - `rssi_dbm` is stripped on this path. The decoder emits it as `0` on a wire,
    which would create a "0 dBm signal strength" entity for a meter with no radio;
  - one **bus probe** (broadcast `0xFE`) answers "is anything on this cable at all"
    without scanning 250 addresses. With several meters the replies overlap and come
    back damaged — that is what a broadcast does, and the UI says so rather than
    reporting a healthy bus as broken.
  The tab states plainly that it is **not verified on a real bus**: the protocol was
  tested against an ESP8266 M-Bus slave simulator across silence, late replies,
  foreign protocol, damaged frames, two meters on one address and a full port
  loss/recovery cycle — but not against anyone's actual meters. Reporting an issue
  is the only thing that changes that, and the tab asks for it.
  Every M-Bus option now carries a name and a description in the add-on
  configuration UI instead of a bare key, in English and Polish. The first one
  states what the whole block is not: an RTL-SDR, a DVB-T stick or a wM-Bus radio
  dongle does not belong here and will not work — radio is received by the ESP and
  arrives over MQTT exactly as before.
- the M-Bus tab now shows a **bus-status card**: what the bus is doing, how many
  meters are polled and rejected, and per meter the last id seen and when it last
  answered.
  On a wire, a wrong address, a dead meter, a converter that does not power the
  line and a meter speaking a different protocol all produce the same symptom —
  nothing arrives. The decoder does distinguish them, but only in its own log, so
  the card names the cause: no reply, damaged frames (usually two meters sharing
  one primary address), traffic that is not M-Bus at all (electricity meters
  normally speak DLMS/COSEM, which this add-on does not decode), or a port that now
  resolves to different hardware than the one selected.
  A meter answering with two different ids is flagged as such. The decoder reports
  no conflict — it simply emits both telegrams — which would otherwise turn one
  configured entry into a second device in Home Assistant. "Last answered" is
  counted from the arrival of a telegram, because there is no timeout on this path:
  a reply three seconds late for a two-second `pollinterval` is still accepted.

### Fixed
- wait for slow driver detection replies (35d8390)
- preserve decoded units and expand simulator coverage (747313c)
- refresh USB ports and repair option saving (966825d)
- align engine guidance with process state (9a9b2fe)
- make the wired tab readable and structured (83ff694)
- tell the user what to do when polling cannot start (d81d481)
- make the tab reachable and label every option (e9ed9bf)
- Poll once and driver detection now share the diagnostic scan's adaptive
  3.5-second reply window. A slow but valid meter no longer times out before its
  telegram arrives, while ordinary replies still return after 200 ms of bus idle.
- generic decoded values retain their real JSON field name instead of the
  synthetic key `value`, so Pipeline can derive units such as `°C`, `RH%` or
  `bar`. Current readings are preferred over averages/history: the live wired
  `piigth` test now selects `temperature_c=23.02` instead of the earlier
  `average_temperature_1h_c=23.52`, and displays `23.02 °C`.
- wired M-Bus guidance now distinguishes unsupported utility electricity meters
  using DLMS/COSEM (IEC 62056) or Modbus RTU/TCP from genuine EN 13757 M-Bus
  electricity meters, and warns that an RS-485 connector alone does not identify
  the protocol; the earlier blanket wording was too broad.
- the wired meter form no longer leaves users to type a driver name blindly. It
  suggests the driver catalog baked from the exact `wmbusmeters` build in the
  image, while preserving `auto` and custom names. Catalog entries are
  de-duplicated case-insensitively, so the special `auto` choice appears once.
- the M-Bus tab now states that **Poll once** is raw diagnostics only and cannot
  populate Pipeline, MQTT or Home Assistant. A saved meter with polling disabled
  shows the exact normal-operation sequence: enable, apply and restart.
- the wired M-Bus health state was computed and thrown away. It is established in
  the subshell that reads the decoder's output, so the parent shell never saw it
  and the WebUI — a different process again — could not reach it at all. The state
  now travels through `status_mbus.json`, and the function that pretended to return
  it is gone.
- the banners in the M-Bus tab were unstyled: the CSS classes they used had never
  been defined, so every one of those messages rendered as plain body text —
  including the "not verified on a real bus" notice, which is the one thing on that
  page that must not read as decoration.
- a malformed poll interval no longer reaches a meter file. The option is a free
  string, so the add-on configuration page accepts `15` as readily as `15m`, and a
  meter that is never polled looks exactly like a dead one. It now falls back to
  the default with a warning instead of taking an otherwise valid meter out of
  service.
- `tests/test_mbus_meter_files.sh` was never run by CI — the test that caught the
  atomic-write bug during development was not on the static-tests list. It is now,
  and it covers the status file, the counts and the address clash.

## 1.5.48

### Added
- insert field templates with one click (04412ec)
- attach constant fields to a meter (upstream field_) (ee9ebc2)
- edit calculated_fields from the meter modals (b89c15e)
- pass the decoder's calculate_ fields through to the meter file (2fe978e)
- one-click templates for both field options, and the rule behind the names. The key
  before `=` is the name the field gets in Home Assistant, so it cannot be guessed for
  the user — but it can be offered: a chip appends the template and puts the caret
  after it, leaving only the value to type. A chip whose name is already in the box
  only moves the caret there rather than duplicating it. The calculated templates are
  whole formulas, because a starting point that already balances its units teaches
  more than a bare name.
  While building them, the decoder settled a question worth documenting: for a
  CALCULATED field the name is not free-form. It must end in a unit, and that unit
  converts the result — from one formula, `difftemp_c` returns 11 and `difftemp_f`
  returns 51.8 for the same 11 °C source. A name with no unit or an unknown one is
  refused with "Could not extract a valid unit from calculated field name", the field
  is not created, and the meter keeps decoding. Constant fields carry no such rule:
  any name is accepted, since nothing is converted.
  A constant left at its inserted template (`location=` with no value) is dropped on
  save instead of refusing it: clicking several chips and filling some in is how they
  are meant to be used, and rejecting the save would also discard the driver and key
  edited in the same modal. An empty formula still errors — that is a typo, not an
  unused template — and a malformed field name is still refused in both.
- `static_fields` per meter: constant values attached to a meter, which upstream has
  always supported as `field_<name>=<value>` in a meter file and which this add-on,
  like the formulas, used to erase on every reload. Useful for the label a decoded
  telegram cannot carry — a location, an apartment number, a riser. Verified against
  the pinned decoder before implementing: it copies the value into the JSON **as
  text**, so `apartment=12` arrives as `"12"`, and a value may contain spaces. That
  makes such a field a diagnostic entity and an attribute on every entity of that
  meter, which is the honest description of what it is: a label, not a measurement.
  Same entry shape as the formulas (`name=value`, semicolon separated) and the same
  guarantees: the shape is validated, a malformed entry is skipped with a warning
  naming the meter, and no entry can inject a second key into the generated file.
  Editable from both meter modals in all five languages.
- `calculated_fields` per meter: extra fields the DECODER computes from the telegram,
  such as a flow/return temperature difference. Nothing here does arithmetic — the
  formula engine is upstream's and always was. `wmbusmeters` accepts
  `calculate_<name>=<formula>` in a meter config file and publishes the result as an
  ordinary JSON field, which then becomes a Home Assistant entity through the normal
  Discovery path, unit and device class included. What blocked it was this add-on:
  `refresh_meter_files` deletes and rewrites every `meter-*` file on start and on
  every soft reload, writing only `name`, `id`, `key` and `driver`, so a hand-added
  `calculate_` line survived seconds. It is now carried through from the add-on
  configuration instead. Entries are semicolon separated, `name=formula` each, because
  a formula contains both spaces and commas. Only the shape is validated here —
  whether the formula makes sense stays the decoder's judgement, and it reports a bad
  one itself rather than being second-guessed by a worse copy of its grammar. A
  malformed entry is skipped with a warning naming the meter, and cannot inject a
  second key into the generated file. Verified end to end against a real telegram
  from the replay corpus (Kamstrup KWM2231, `kamwater`, id 53119425): the generated
  meter file went through the pinned decoder with `--useconfig`, exactly as
  `bridge.sh` runs it, and the JSON came back carrying
  `"difftemp_c":7` next to the decoded fields. Two behaviours found while doing so
  and now documented: the arithmetic is unit-aware, so `total_m3 * 2` is rejected
  while `total_m3 / 2 counter` is not, and a formula the decoder cannot parse costs
  only that field — it is reported in the log and the rest of the meter decodes
  normally.

### Fixed
- drop unfilled constant-field templates instead of refusing the save (dde1182)
- raise the contrast of small hint text (ec7fc26)
- make modal text inputs use the full width (eb93614)

## 1.5.47

### Added
- offer the upstream issue report for configured meters (7cd8660)
- join opt-in per-meter RSSI onto the decoded telegram (08177ee)
- toggle a field's entity from the METERS field panel (9f43e9a)
- the upstream issue report is available for configured meters, not only for
  candidates: METERS now carries the same **Report…** button in every row. Asked for
  by a user who had added a meter and then had no way to look at its raw frame,
  and needed by anyone whose meter decodes but reports a field wrongly — until now
  reporting that meant removing it from the configuration first. A configured meter
  has no candidate RAW row, so the frame comes from the rolling all-frames buffer
  matched on the id in little-endian order (`_resolve_raw_for_id`, the same lookup
  the driver comparison uses, and one that also works for Diehl-style frames whose
  A-field does not parse). The driver comes from the meter's own configuration, the
  medium from its last decoded telegram, and the manufacturer is read back out of
  the analysis. The AES key is still never part of the report.
- optional signal strength per receiving board. A telegram carries no RSSI — the RAW
  topic is bare hexadecimal, so `wmbusmeters` never sees a level and cannot report
  one — which is why the value has to travel out of band. When the firmware YAML
  enables it (`wmbus_radio: publish_rssi: true`, **off by default**), each board
  publishes `wmbus/<board>/rssi/<meter_id>`; the bridge caches it per meter *and*
  per board and joins it onto the decoded telegram as `rssi_<board>_dbm`, so every
  receiving board gets its own `signal_strength` entity for the same meter. Only
  plausible measurements (-125 to -1 dBm) are stored — the firmware's "no data"
  sentinels are dropped — and a cached value older than `RSSI_MAX_AGE_S` (300 s) is
  not attached, so a board that stops publishing goes unavailable instead of
  freezing on its last reading. With the option off nothing arrives and no entity
  is created. Documented in the localized READMEs and in `ARCHITECTURE.md`.

### Changed
- the merged `rssi_dbm` and `rssi_source` fields are gone; only the per-board fields
  remain. `rssi_dbm` was kept as a compatibility value meaning "whichever board
  reported last", which is exactly what makes it unreadable: with two boards hearing
  the same meter, one entity alternated between their levels and looked like a
  fluctuating signal rather than two receivers. `clean_legacy_entities()` (formerly
  `clean_legacy_totalm3`) now also clears the retained `rssi_dbm` config, so the
  entity disappears from installations that already created it during this dev
  cycle.

### Fixed
- translate the decode-mode strings into de/cs/sk (333af33)
- mark driver fields that can never become entities (7d27997)
- keep only the per-board RSSI entity (c90b00c)
- reject the firmware's "no data" sentinels as RSSI readings (3e28fa1)
- the decode-mode strings existed only in English and Polish, so the German, Czech
  and Slovak WebUI fell back to English for the whole "candidate data is stale"
  explanation — the one place where the numbers on screen need a caveat to be read
  correctly. All five languages now carry the same 547 keys.
- the driver field table offered ten fields that can never become an entity here.
  Reported from a live install running `apatorna1`: every field was ticked, yet
  `timestamp_ut`, `timestamp_lt`, `timestamp_utc`, `device` and `rssi_dbm` never
  appeared, and unticking `media`/`timestamp` changed nothing. The table is
  `wmbusmeters --listfields`, which is the driver's whole catalog rather than what
  this path publishes, and every driver's catalog opens with the same ten universal
  fields. Three of them are timestamps wmbusmeters deliberately keeps out of JSON
  (they exist for the CSV/`fields` formats); `device` and `rssi_dbm` are written
  only when a radio device received the telegram, which never happens when the
  decoder is fed through `stdin:hex`; the remaining five are the meter's identity,
  which `emit_discovery_from_json` has always kept out of the entity list because it
  is the device name and travels in every entity's attributes. Those rows now stay
  visible but lose their checkbox and state the reason, so the panel no longer
  promises a publish it cannot perform. The decoder's own `rssi_dbm` is unrelated to
  the opt-in per-board RSSI this add-on joins on as `rssi_<board>_dbm`.

### Other (review)
- Document per-ESP RSSI entities (298f8cf)
- Add per-ESP RSSI entities (e48dd3e)

## 1.5.46

### Added
- expose the driver's field description as an entity attribute (d12b909)
- pick fields to publish from the driver's own field catalog (44dc591)
- edit exclude_fields from the WebUI meter modals (5f2c452)
- use the add-on icon as the WebUI brand mark (5fba20d)
- let a meter exclude fields from Home Assistant Discovery (5dd37b7)
- add the add-on logo shown above the name (b040350)
- entities carry the driver's description of their field as a `Description`
  attribute. `wmbusmeters --listfields=<driver>` prints one line per field with the
  text its author wrote; the bridge loads that catalog once per driver — the
  decoder binary is pinned, so it cannot change while the container runs — and
  matches it against the decoded field name with a glob, because the catalog names
  repeated fields with a placeholder (`consumption_at_history_{storage_counter-7counter}_m3`).
  An entity has exactly one `json_attributes_topic`, already pointed at the state
  topic so the whole decoded telegram reaches the attributes. The description is
  therefore merged in through a `json_attributes_template`
  (`dict(value_json, Description="…") | tojson`) rather than replacing that
  pass-through — replacing it would have cost every other field. A field the
  catalog does not describe keeps the plain pass-through with no template, and if
  the decoder cannot be queried the descriptions are simply absent. Quotes and
  backslashes are stripped from the text before it is embedded in the Jinja
  literal. Requested on the forum alongside the field list.
- the meter modals list every field the driver can report, with the description
  wmbusmeters ships for it, and a checkbox per field. The catalog comes from
  `wmbusmeters --listfields=<driver>` through a new `api/driver-fields` endpoint,
  cached per driver for the life of the process because the decoder binary is
  pinned. It covers fields the meter has not sent yet, which the entity list
  cannot: entities exist only once a telegram carried the field.
  Unchecking a field adds its name to `exclude_fields`; a field already covered by
  a hand-written pattern is greyed out with its checkbox disabled, so the table
  never rewrites a pattern someone typed. Templated names such as
  `total_volume_subunit{subunit_counter}_m3` contribute the equivalent glob
  (`total_volume_subunit*_m3`) — the braces are a placeholder for a repeated
  field, not a literal name, and the backend validator rejects them.
  Saving also drops entries another entry already covers: a plain field name is
  redundant next to a glob that matches it, and mixing the two is the normal
  outcome of clicking rows while a pattern is typed in the box. Keeping both is
  not merely untidy — the name outlives the glob, so removing `history_*_date`
  would leave `history_reference_date` excluded on its own and the click would
  look ignored. Globs are never dropped, not even by wider globs: losing a
  pattern someone wrote by hand is worse than storing a redundant one.
- the add-on icon is now the WebUI brand mark. The sidebar drew a green square with
  the letters `WB`, a placeholder from before the project had artwork. `icon.png` is
  copied into the WebUI assets by the `Dockerfile` rather than duplicated under
  `rootfs/`, so the tile in the add-on store and the mark in the panel stay the same
  file. If the asset cannot be loaded the `WB` square comes back, so an older
  container shows a brand mark instead of a broken image.
- per-meter `exclude_fields`: glob patterns for decoded fields that should get no
  Home Assistant entity, comma- or space-separated (e.g.
  `consumption_at_history_*, history_*_date`). Empty publishes every field, which is
  what every earlier version did, so an upgrade changes nothing on its own. Prompted
  by a forum observation on the 1.5.45 behaviour: publishing every driver field is
  right for most meters, but a driver like `evo868` reports twelve monthly history
  readings plus twelve matching dates on every telegram, and a household with a
  dozen such meters drowns in entities. One pattern now replaces twenty-four of
  them. Excluding `status` also removes its problem `binary_sensor`, since a problem
  flag without the status it reports on is worse than neither. An excluded field is
  removed rather than merely skipped: the bridge publishes an empty retained config
  for it once, so entities created before the pattern was added disappear instead of
  lingering until they expire — with the consequence that the entity's recorder
  history goes with it. The patterns are rebuilt by `refresh_meter_files()`, which
  is also the soft-reload path, so editing a meter takes effect without restarting
  the container. The patterns are entered in the WebUI, in the **Add meter** modal
  and in **Driver…** for a meter that already exists, so the option lives next to
  the meters it applies to; the add-on Configuration tab still works but needs a
  restart, because Supervisor only writes `options.json` on add-on start.
- add-on logo (`logo.png`, 1482x160). Home Assistant draws `logo.png` at the top of
  the add-on page, above the name — with the file missing, the page showed the name
  alone while add-ons like InfluxDB show their wordmark. Supervisor reads it from the
  directory that holds `config.yaml`, the same place as `icon.png`. It is built from
  the icon's own palette and motifs — navy panel, water-meter dial, wifi arcs —
  rather than repeating the wordmark that the icon already contains. The panel is
  opaque on purpose: a transparent logo with white lettering disappears on the light
  Home Assistant theme.
  The proportions follow the frontend rather than the ~250x100 the documentation
  suggests. `supervisor-app-info.ts` renders the file with
  `img.logo { max-width: 100%; max-height: 40px }`, so height is the binding limit
  and the only thing that decides how large the name looks is the share of the file's
  height taken by the lettering. For reference the InfluxDB add-on logo is 300x69
  with content touching both edges, its wordmark filling 74% of the height — about
  29 px on screen. Two earlier attempts here spent that height on padding and a
  second text line and drew roughly 10 px. The type size is now fitted so the cap
  height is 60% of the canvas, giving about 24 px on screen; the file is wide
  (9.4:1) because the name is 17 characters against InfluxDB's 8. No behaviour
  change.

### Fixed
- parse the field catalog without a GNU sed extension (8decf21)
- drop exclude_fields entries another entry already covers (bb3adef)
- give the logo mark clearance inside the panel (df84b0e)
- fit the logo wordmark to the height the frontend allows (e5cd306)
- size the logo for how the add-on page renders it (d05dd2b)
- the `Description` attribute never appeared. The catalog parser split
  `--listfields` output with `sed -E 's/[[:space:]]{2,}/	/'`, which relies on GNU
  sed turning `	` in the replacement into a tab. The add-on image is Alpine and
  ships busybox sed, so the field names parsed into nonsense, nothing matched, and
  every entity silently kept the plain pass-through. Parsing is now done with bash
  parameter expansion, which depends on no sed dialect at all. The gap was in the
  tests as much as in the code: they injected `FIELD_CATALOG` directly and never
  ran `load_field_catalog`, so the only untested step was the one that broke. A
  case now feeds a stub reproducing the real column layout — padded names,
  descriptions with single spaces, a templated name and a field with no
  description — through the parser and the glob lookup.

## 1.5.45

### Added
- publish every driver field, split measurements from diagnostics (a8d357c)
- publish discovery entities for text fields, disabled by default (1a6fe07)
- ship an add-on icon instead of the generic placeholder (f0dbd8e)
- Discovery entities for the decoder's text fields, published disabled. Until now
  `emit_discovery_from_json` created an entity only for JSON fields of type
  `number`, plus the dedicated pair for a field named exactly `status`. A meter
  whose driver reports its state under a different name (`apatorna1`:
  `current_status`, `frame_status`, `historic_status`, plus `meter_datetime` and
  `historic_datetime`) therefore showed those values on the WebUI METERS tab but
  had no matching entity in Home Assistant — the data was reachable only through
  the entity attributes fed by `json_attributes_topic`. Every remaining string
  field now gets its own `sensor` config with `entity_category: diagnostic` and
  `enabled_by_default: false`, so Home Assistant registers it and lists it on the
  device page switched off; the user enables the ones they want. Numeric fields are
  untouched (same unit/device_class/state_class guessing, still enabled), and
  `status` keeps its existing text sensor plus `problem` binary sensor — it is now
  excluded from the generic loop so the two paths cannot publish to the same config
  topic. `enabled_by_default` is read by Home Assistant only when it first adds an
  entity to its registry, so upgrading changes nothing for entities that already
  exist.
- add-on icon (`icon.png`, 256x256). Home Assistant was drawing the generic puzzle
  placeholder because the repository carried no icon file at all; Supervisor reads
  `icon.png` from the directory that holds `config.yaml`. The source artwork is a
  rounded square sitting on an opaque black JPEG background, which would have shown
  up as a black tile on the light theme, so the corners are transparent in the PNG
  and the tile now matches both themes. No behaviour change.

### Changed
- Discovery now publishes **every** field the driver exposes, and splits entities by
  what they measure instead of by JSON type. A numeric field that Home Assistant can
  classify (`guess_device_class` returns a class) or that carries a consumption unit
  stays a plain measurement sensor; everything else — numbers with no class (record
  ages, error counters), text fields and fields the driver currently reports as
  `null` — is published with `entity_category: diagnostic` and
  `enabled_by_default: false`. The consumption-unit check (`is_consumption_unit`:
  m³, GJ, MJ, kWh, Wh, l) exists because `guess_device_class` deliberately returns
  an empty class for m³ on heat and cooling meters, and GJ/MJ have no Home Assistant
  device class at all — without it a heat meter's consumption would have been filed
  as a diagnostic. Motivated by a `hydrodigit` report: `fraud_date` and `leak_date`
  arrive as JSON `null` until the event occurs, so the type filter dropped them
  entirely; they now exist as diagnostic entities that stay `unavailable` until the
  meter fills them in. Only container values (`object`, `array`) and the meter's
  identity (`id`, `name`, `meter`, `media`, `timestamp`, `rssi`, `lqi`) are still
  skipped. NB the two flags behave differently on upgrade, deliberately: Home
  Assistant reads `enabled_by_default` only when it first adds an entity, so nothing
  you already have gets disabled, while `entity_category` is re-applied on every
  config update, so unclassified numeric fields created by an older version move
  into the device's Diagnostics section.

### Fixed
- treat hca and reactive/apparent energy as consumption units (a2c511c)
- heat cost allocator readings were filed as disabled diagnostics. `hca` — the unit
  of an `fhkvdataiii`-style allocator, and the only value such a device bills on —
  has no Home Assistant device class, so the measurement-versus-diagnostic split
  introduced in this cycle sent `current_hca` and `previous_hca` to the Diagnostics
  section with `enabled_by_default: false`, leaving the allocator with nothing but
  its two temperatures as ordinary sensors. Found on a live test instance replaying
  simulated telegrams. `is_consumption_unit` now also covers `hca`, plus `kVARh` and
  `kVAh`, which are cumulative billing quantities with no HA device class either.
  NB Home Assistant reads `enabled_by_default` only when it first adds an entity, so
  an allocator entity already created as disabled has to be enabled by hand once;
  the category change to a plain sensor applies on the next telegram.

## 1.5.44

### Added
- show the wM-Bus band (T1/C1/S1) a meter was received on (9d30fa6)

### Removed
- vendored snapshot of the upstream wmbusmeters add-on (`wmbusmeters-mqtt-stdin/`,
  267 files, 2.2 MB). It was imported as a reference in May 2026 and never wired
  into this add-on: the `Dockerfile` does not copy it into the image, no script or
  workflow reads it, and it was excluded from ShellCheck CI, so it could not affect
  behaviour. Its subsystems are all superseded — Home Assistant Discovery is
  generated at runtime from the decoded telegram by
  `rootfs/usr/bin/bridge-lib/09-discovery.sh` instead of from the 37 per-driver JSON
  templates, and the WebUI is served directly by `rootfs/usr/bin/webui.py` on the
  ingress port instead of by the bundled Flask/nginx/Ace stack. The snapshot also
  carried third-party assets (Ace editor, Bootstrap) with no origin or licence note,
  which this repository should not redistribute unattributed. No user-visible change.
  The files remain retrievable from git history at commit `07edb6c`.

## 1.5.43

### Fixed
- time out preview rows stuck in "pending" state (9f76b46)

## 1.5.42

### Added
- publish multi-arch manifest for standalone Docker image (d8851ce)

## 1.5.41

### Fixed
- graceful broker auth-failure — reconnect backoff + runtime WebUI banner (989552a)
- candidates silently dropped after factory reset (missing status_candidates.tsv) (93a5f7c)

## 1.5.40

### Added
- one-shot broker probe at Docker entrypoint startup (diagnose offline reason) (b53a5f5)
- working WebUI restart button in Docker standalone (SIGTERM to PID 1) (b497cca)
- surface run.sh broker-resolution failures as an actionable WebUI banner (e31ba43)
- real broker detection in mqtt_mode=auto (probe known broker add-ons) (528b415)

### Changed
- probe broker add-ons before the 60 s Supervisor-service wait in auto (28485c0)

### Fixed
- align default raw_topic to wmbus/+/telegram in Docker standalone (4f2d5c8)

## 1.5.39

### Added
- edit add-on options from WebUI Settings, generated from the schema (78e4b51)

## 1.5.38

### Added
- Status diagnostic entities for every meter that reports a `status` field: a
  text sensor with the raw status and a `binary_sensor` (`device_class: problem`)
  that turns on for any non-`OK` state. Both appear in the device's Diagnostics
  section and are removed together with the meter. The status text is passed
  through verbatim from wmbusmeters, so richer drivers expose more detail — e.g.
  `elf2` decodes the full heat-meter error flags (`DIFFERENTIAL_TEMPERATURE_TOO_LOW`,
  `TEMPORARY_ERROR`, …) while the older `elf` driver reports only the generic TPL
  status. Documented in README and docs/ (EN/PL/DE/CS/SK) and ARCHITECTURE.md.

## 1.5.37

### Added
- compare meter driver decodes on demand (98d448a)
- add factory reset that removes all meters and clears their HA entities (a2e713b)

### Fixed
- clarify driver compare modal layout (b9fcfd1)
- compare candidate drivers before adding meters (3224769)
- compare selected driver against wmbusmeters auto hint (67e32d4)
- keep compare modal from breaking WebGUI render (03f96c7)
- scope published-fields expander to action-enabled meter tables (d3fceee)
- keep built-in drivers and publish discovery before state (5fa0ce4)
- resolve preview id by LE-substring match on the per-telegram path (Diehl/izar) (dd3ffee)

## 1.5.36

### Added
- AES lock badge under meter id; validated key field in change-driver modal (9d09334)
- surface AES key problems for encrypted meters (roadmap task 4) (7c91d32)

### Fixed
- doctor checklist hides the hint on passing checks (f01ddaa)
- gate diffs the whole push range, not only the last commit (3258561)
- Discovery Doctor prefix check uses canary verification and honest unknown state (f448e7b)
- prefix check in Discovery Doctor also accepts the live HA birth signal (3ab1b78)

## 1.5.35

### Added
- decrypt issue-report analysis with the configured AES key (1a37d14)
- published-fields expander on the meters view (ecbded7)
- issue-report export, driver picker and post-add driver change (2d22724)
- per-field availability template in MQTT Discovery configs (afb096d)

### Fixed
- hold live table re-render while the pointer is over a table (9205126)
- pass prune python program via -c (stdin heredoc broke in production) (6adb814)
- add change-driver action to the configured-on-air table (264bca5)
- browsable driver select, input validation and modal click-close bug (1e206cf)
- lowercase meter id in izar fixture test (id match is case-sensitive) (9a5c3b5)
- pin wmbusmeters build to last known-good commit 8c35c4a1 (171e0d1)

## 1.5.34

### Added
- prune long-silent candidates from status_candidates.tsv (24h) (c8dc73c)
- sink no-reception candidates to the bottom + media-group dividers (909ea78)
- stable candidate sort — group by media, then telegram count, then id (71640fc)

### Fixed
- align candidate silent-detection with the age-adjusted UI counters (2ba28b0)

## 1.5.33

### Fixed
- Meters whose wmbusmeters driver was added after the add-on's options schema
  was frozen (notably Diehl/Izar `izarv2`) were rejected when saved (Supervisor
  HTTP 400 "value must be one of …"), so they fell back to a file-only write and
  silently disappeared on the next restart/upgrade. The `meters[].type` field is
  now a free string, so any current wmbusmeters driver is accepted.

### Added
- Opt-in Home Assistant entity verification (`verify_ha_entities`, off by
  default): the add-on can ask the HA Core API whether its discovery entities
  were actually created. Enabling it grants read-only HA Core API access
  (`homeassistant_api`). This brings the stable schema/permissions in line with
  the development build (promote now syncs config.yaml, so they no longer drift).

## 1.5.32

### Added
- adaptive per-meter status from its cadence; silence never red (b2477b0)

### Fixed
- keep reception counts continuous across candidate->meter promotion (2d4d8a8)

## 1.5.31

### Added
- Per-ESP reception quality for each configured meter: the dashboard now shows,
  per receiver, the reception % and the telegram count for a meter, sourced from
  the ESP's opt-in diagnostics (`meter_snapshot` and the more frequent
  `meter_window`). It populates within minutes and scales to any number of ESPs.
- Reception badges (the ESP flag and per-ESP reception %) shown in the reception
  column across all meter tables, stacked one per line, with a legend on the
  column header explaining what each marker means.
- Bulk removal of configured meters via per-row checkboxes and a toolbar action.

### Changed
- ESP devices silent for over 12 h are dropped from the "Connected ESP" list
  (e.g. after a topic_name rename), while a recently stopped ESP stays visible
  and still raises the "pulse stopped" verdict.

### Fixed
- Removed the RSSI signal-strength band: field testing showed RSSI is not
  trustworthy across boards, so reception % — not RSSI — is the quality signal.
- Corrected the "configured meters on air" panel subtitle: the 15m/60m counters
  come from the decode instance (primary wmbusmeters), not the parallel listen
  instance.
- Made the pipeline expand affordance readable (triple chevron).


## 1.5.30

### Added
- Always-on ESP radio-path status in the dashboard, independent of the ESP's
  `diagnostic_mode`. The ESP firmware now publishes, every 60 s, a health pulse
  (`wmbus/<device>/health`) and the set of meters it is configured for
  (`wmbus/<device>/meters`). The WebUI turns these into:
  - a per-ESP "radio alive / receiver hearing" verdict taken from the pulse — so
    it reflects that the receiver actually hears telegrams, not merely that the
    firmware's main loop runs — with an aggregate that names a stopped ESP instead
    of hiding it behind a healthy total, surfaced on both the workspace and the
    pipeline tile;
  - a "ESP" badge on meters and candidates the ESP is explicitly flagged for
    (`target_meter_id` / `highlight_meters`), so an ESP-vs-add-on configuration
    mismatch is visible at a glance.
  This works even with ESP diagnostics off, and stays honest-witness throughout:
  missing or stale data degrades to a neutral state and is never shown as a green
  "all good".

### Fixed
- "Pulse stopped" is distinguished from "firmware without the pulse": an ESP that
  was seen and then goes silent reports that it stopped (powered off / lost
  connection) instead of a misleading "update the ESP firmware".
- Severity ordering of the radio verdict is correct: a stopped pulse degrades the
  pipeline tile green → amber only while the ESP is otherwise online; a fully
  offline ESP source stays red rather than being softened to amber.
- The per-ESP radio health no longer overwrites the device STATUS column (which
  made every row read as "offline" while telegrams were arriving).
- A focused pipeline tile no longer freezes: the live-update DOM patch now
  preserves only focused form inputs, not buttons, so a tile keeps refreshing
  after it is clicked to open its workspace.
- The ESP health/meters subscribers no longer abort under `set -euo pipefail`
  when their status file does not exist yet, which previously stopped the file
  from ever being created on first run (so the meter-flag badge never appeared).


## 1.5.29

### Added
- MQTT→HA healthcheck: the add-on now detects when it publishes to a broker
  that Home Assistant does not consume (a common "my meters never appear in HA"
  cause). HA presence is reported honestly — confirmed on the native HA broker
  (`core-mosquitto` / `mqtt_mode=ha`) or via a seen `online` birth message — and
  the MQTT tile shows broker identity read from `$SYS` (Mosquitto / EMQX, native
  / external) with a diagnostics panel (software, version, connected clients,
  HA-on-broker, TLS support).
- Opt-in HA entity verification (`verify_ha_entities`): the add-on publishes a
  hidden diagnostic canary entity and asks the HA Core API whether it was
  actually created, giving a definitive verified / not-created verdict with an
  actionable reason in the HA panel, instead of inference. Uses `homeassistant_api`
  only when the option is enabled.
- Stale-data detection: a liveness heartbeat distinguishes "bridge alive but
  idle" from "bridge down". When the bridge stops updating, the dashboard shows
  a STALE badge, a banner, and greys the pipeline tiles rather than displaying a
  stale green snapshot.
- The ESP tile lists all active ESP devices, and the wmbusmeters panel shows the
  running wmbusmeters version.
- A dedicated zero-meter LISTEN instance keeps candidate manufacturer/identity
  visible even with meters configured.

### Changed
- `mqtt_mode=auto` now honours an explicitly configured `external_mqtt_host`
  over HA's own Mosquitto — if you configured an external broker, it is used.
- ESP online/offline is driven by live telegram flow as the primary signal;
  optional `diag/*` topics only refine it.

### Fixed
- Honest-witness corrections to the healthcheck: birth-message absence no longer
  raises a false "no HA on broker" alarm; a non-native broker without
  confirmation shows neutral "HA unconfirmed" instead of a green "published" lie;
  the canary is queried via the HA Template API (robust against entity_id
  slugification) rather than a guessed entity_id.
- The bridge waits for the HA MQTT service to return instead of FATAL-looping on
  a broker restart; the heartbeat and ESP / `$SYS` subscribers survive soft
  reloads; pipeline tiles grey out while stale and MQTT-wait log spam is thinned.
- Candidate/preview pipeline hardening: LISTEN reloads are coalesced with a
  trailing debounce to stop discovery churn; candidates are registered from the
  RAW path when meters are configured (closing a discovery dead zone); AES
  classification is preserved on the RAW path (no bogus preview for encrypted
  meters); full manufacturer names are filled from the FLAG code; a `BASH_REMATCH`
  unbound-variable crash and a decoded-JSON reload churn are fixed.
- The WebGUI no longer double-logs "Meter X saved" / "Search X" events.


## 1.5.28

### Added
- detect missing Home Assistant on the MQTT broker (MQTT→HA healthcheck) (eae89c7)


## 1.5.27

### Fixed
- The dashboard ESP pipeline tile could show a contradictory "Offline · N/min"
  state — reporting the receiver offline while telegrams were actively flowing
  through the bridge. The ESP online/silent/offline state was derived solely
  from `sourceDeviceObj.health`, which `webui.py` computes from
  `last_telegram_epoch` in `status_esp_telegram_devices.tsv`; that file is
  written by a separate `mosquitto_sub` in `bridge-lib/13-esp.sh`, so when that
  secondary subscriber lags or reconnects its epoch ages past the offline
  threshold even though the primary pipeline keeps receiving telegrams. Fixed in
  `rootfs/usr/share/wmbus-webui/assets/app.js` (`pipelineHeader`): a live
  telegram rate (`hasLiveRate`, i.e. `rate_current_min > 0`, which `webui.py`
  already zeroes once older than 90 s) now takes precedence for `espOnline` and
  `espSeen`, while the per-device `health` from the tracker TSV only refines the
  state when no live rate is available. Telegrams are the primary sign of life;
  the optional `diag/*` topics remain auxiliary. The per-ESP device list in the
  workspace panel still shows each device's tracker-based health.

### Changed
- The `media_water` label was simplified from "cold water" to "water" in the
  Polish, German, Czech and Slovak translations (`rootfs/usr/bin/i18n.py`), so
  the media name matches meters that report generic water rather than
  specifically cold water.


## 1.5.26

### Fixed
- Parallel LISTEN restarted roughly once per newly discovered candidate, so
  discovering many ids made the supervisor kill and respawn the pipeline ~15
  times in a row (visible as repeated "`.reload_listen` detected, killing
  pid=…" / "pipeline stopped, restarting") and it rarely stayed up long enough
  to decode a preview. Cause: `_request_listen_reload`
  (`bridge-lib/06-candidates.sh`) used a leading-edge cooldown of 10 s, so a new
  candidate arriving more than 10 s after the previous reload triggered an
  immediate reload; discovery of ~29 ids spans several replay cycles, so the
  per-candidate reloads never coalesced. Replaced with a trailing ("settle")
  debounce with a cap: each call stamps `.reload_listen_req`; a single
  background worker (guarded by the atomic `mkdir` of `.reload_listen_pending`)
  fires `.reload_listen` exactly once when either no new request has arrived for
  `RELOAD_SETTLE_SECONDS` (default 6 s, so a short discovery reloads promptly) or
  the worker has run for `RELOAD_MAXWAIT_SECONDS` (default 30 s, so a long burst
  is force-flushed and early candidates still decode). A sustained discovery
  burst now costs roughly one reload per 30 s plus one final settle reload
  instead of one reload per candidate. The supervisor restart loads every
  `meter-preview-<id>` file present on disk, so coalescing drops no candidate;
  the WebGUI manual preview toggle still touches `.reload_listen` directly
  (`webui.py`), bypassing this debounce, and stays immediately responsive.
  `bridge-lib/06-candidates.sh` only.
- AES-encrypted candidate (e.g. NES electricity `00089907`) wrongly showed
  "decoding…" forever and "not analysed" encryption instead of "requires AES",
  after the candidate-discovery fix started registering all manufacturers from
  the RAW path. Cause: the RAW path labelled the type from the DLL device-type
  byte (`map_device_type`), which carries no encryption info, so the
  "encrypted" marker was lost — `candidate_type_requires_aes` stopped matching,
  a preview file was created for a meter that can never decode without a key,
  and the encryption analysis went blank. Fixed in `bridge-lib/05-raw.sh`: a new
  `raw_is_encrypted()` reads the TPL CFG security mode for the common short
  header (CI=0x7A) and appends `encrypted` to the registered type, and the RAW
  registration guard now refuses to downgrade an existing `encrypted`
  classification to the bare device-type label. AES meters again skip preview
  creation and show "requires AES"; plain meters are unaffected and still
  decode. `bridge-lib/05-raw.sh` only.
- Manufacturer column showed only the bare 3-letter FLAG code (e.g. `BMT`)
  instead of the full vendor name (`BMT · BMETERS`) for a meter/candidate first
  seen while another meter was already configured. The full text comes only from
  the LISTEN `manufacturer:` block, which is not emitted once the parallel LISTEN
  has preview files loaded (it leaves "print all" mode), so such ids only ever
  had the RAW M-field code. A small confirmed FLAG-code -> vendor lookup
  (`mfct_name_from_code` in `05-raw.sh`: BMT, NES, SAP, QDS, TCH) now lets the RAW
  path fill the full `(CODE) Vendor` form, which the WebGUI compactor renders as
  `CODE · Vendor`. Unknown codes fall back to the bare code (no regression); the
  existing fill-only-when-empty-or-bare guard upgrades a previously stored bare
  code and never downgrades a full LISTEN name. `bridge-lib/05-raw.sh` only.
- New candidates were not discovered while one or more official meters were
  configured: with no meter the addon listed and decoded the whole replay
  corpus, but with a meter configured only candidates that already had a
  `meter-preview-<id>` file or arrived via the Diehl/SAP RAW special case
  appeared — every other id (e.g. Qundis qwaterv2) was never shown. Root cause:
  `status_raw_candidate_seen()` (`05-raw.sh`) registered a candidate from the RAW
  M-field only for Diehl/SAP (`mfct 0x304C`), assuming the LISTEN path supplies
  the rest. That holds in pure LISTEN mode, but with meters configured the
  primary pipeline runs in DECODE mode (inline candidate parser gated off) and
  the parallel LISTEN — loaded with preview files — leaves "print all telegrams"
  mode, so it never emits the analysis block for unmatched telegrams and new
  candidates are never seen. The RAW path now also registers non-Diehl
  manufacturers when `OFFICIAL_METERS_COUNT > 0`, so the candidate list still
  populates (and previews still decode) with meters configured. Pure LISTEN mode
  (no meters) is unchanged — non-Diehl ids are still left to the LISTEN parser to
  avoid the "auto / inne" clobber. The hardcoded `izarv2` fallback for device
  type `0x07` is now scoped to Diehl/SAP only, so a non-Diehl water meter (also
  type `0x07`, e.g. QDS/BMETERS) registered via the RAW path is no longer
  mislabelled as `izarv2`; LISTEN/decoded-JSON supplies its real driver. The
  existing concrete-driver guard keeps a real classification authoritative and
  prevents reception double-counting. `bridge-lib/05-raw.sh` only.
- Parallel LISTEN parser crashed with `BASH_REMATCH[1]: unbound variable` (under
  `set -u`) from the second telegram block onward, killing and restarting the
  candidate/preview pipeline. In `parse_listen_candidates()` the captured ID was
  read as `${BASH_REMATCH[1]}` *after* `_process_listen_text_block()` had already
  run its own `[[ =~ ]]` internally (via `candidate_update_manufacturer_text` /
  `emit_snippet_if_new`), which clears `BASH_REMATCH`. The match is now captured
  into a local immediately, before the flush call. `bridge-lib/11-listen.sh` only.
- Candidate preview values stayed stuck on "decoding..." while one or more
  official meters were configured, and recovered only after the meters were
  removed. Root cause: `status_candidate_seen_from_json()` (parallel LISTEN,
  added in `db2dfcc`) runs on every decoded preview telegram, but only when
  `OFFICIAL_METERS_COUNT > 0`. It relabels the candidate driver from the decoded
  JSON (e.g. `auto` -> `izarv2`), which rewrote the `meter-preview-<id>` file and
  triggered `_request_listen_reload`, killing and restarting the parallel LISTEN
  pipeline on every telegram. With a multi-meter replay the pipeline never
  stabilised, so previews never finished decoding. A user debug log confirmed
  both the reload churn (`LISTEN supervisor: .reload_listen detected, killing
  pid=...`) and that previews do decode once the driver settles (`unchanged, no
  reload triggered`). `status_candidate_seen()` now takes a 6th `reload`
  argument (default `true`, preserving the text/RAW callers) and the decoded-JSON
  path passes `reload=false`: the driver is still refreshed in the preview file
  for the next natural restart, but no immediate LISTEN reload is triggered, so
  the pipeline is no longer churned. `bridge-lib/06-candidates.sh` and
  `bridge-lib/11-listen.sh` only; preview values, TSV schema, preview states,
  text/RAW reload behaviour and `wmbusmeters` are unchanged.

### Reverted
- Reverted the dedicated zero-meter manufacturer-detection LISTEN instance
  (`bridge-lib/14-detect.sh`). A user reported that after the change, candidate
  preview values stopped decoding while an official meter was configured
  (they reappeared once the meter was removed), a regression that did not exist
  before. A file-level comparison against the pre-modularization monolithic
  `bridge.sh` confirmed the preview decode path (`run_once`,
  `parse_listen_candidates`, `_store_candidate_value`) is byte-identical, so the
  only behavioural difference was the newly added third concurrent
  `wmbusmeters` + `mosquitto_sub` instance. Reverting restores the known-good
  preview behaviour. The bare-vs-full manufacturer healing on the non-concurrent
  paths (`05-raw.sh`, `06-candidates.sh`, `11-listen.sh`) is retained; a
  non-interfering approach for the configured-meter manufacturer case will be
  revisited separately.


## 1.5.25

### Fixed
- Configured-meters-on-air panel showed a bare 3-letter manufacturer code
  (e.g. `NES`) instead of the compact display name
  (`NES · NORA ELK MALZ SAN ve TIC`) after upgrading from a pre-1.5.22
  installation, and the code never healed even after hundreds of telegram
  receptions. Two causes were addressed in `bridge-lib`:
  - `candidate_fill_manufacturer_code()` (RAW hex path, `05-raw.sh`) only
    filled column 9 of `status_candidates.tsv` when it was empty. A legacy
    bare 3-letter code left by an old installation is non-empty, so the
    write was skipped on every restart. It now also matches `/^[A-Z]{3}$/`
    so a legacy code is treated like an empty cell. Full-text names do not
    match the pattern and are never downgraded.
  - `_process_listen_text_block()` (parallel LISTEN, `11-listen.sh`) only
    wrote the manufacturer after an early `[[ -n id && -n driver ]]` guard.
    `wmbusmeters` omits the `driver:` line for telegrams it cannot decrypt
    or recognise, so the full manufacturer text captured by the LISTEN text
    path never reached the TSV. A new `candidate_update_manufacturer_text()`
    in `06-candidates.sh` now writes the full text form before the driver
    guard, overwriting only an empty or bare 3-letter column. It never
    creates rows and never touches reception stats or events.

## 1.5.24-dev

### Changed
- Maintenance refactor: split helper functions from the large
  `rootfs/usr/bin/bridge.sh` runtime script into sourced modules under
  `rootfs/usr/bin/bridge-lib/`. The refactor keeps `bridge.sh` as the
  Home Assistant/Docker entrypoint and leaves startup initialization,
  wrapper integration and `run_once` orchestration in `bridge.sh`.
- The extracted modules now group existing bridge logic by responsibility:
  logging/utilities, options parsing, atomic TSV helpers, status files, raw
  telegram helpers, candidate lifecycle, meter file generation and value
  selection, Home Assistant Discovery helpers/publishing, SEARCH, Parallel
  LISTEN, MQTT pipeline helpers and ESP subscribers.
- This development cycle is intended to be behaviour-preserving. WebUI status
  file formats, MQTT topics, Home Assistant Discovery identifiers, reload
  markers and generated `wmbusmeters` configuration are not intentionally
  changed by the modularization.

### Fixed
- Hardened bridge module loading so `bridge.sh` resolves `bridge-lib` from
  `${BASH_SOURCE[0]}` instead of `$0`, preserving execution through wrappers,
  direct script calls and PATH-based smoke tests.
- Updated the IZAR fixture test lookup so it validates the extracted meter
  helper in `bridge-lib/07-meters.sh` after the refactor.

## 1.5.22-dev

### Fixed
- Candidate `manufacturer` (column 9 of `status_candidates.tsv`) no longer
  stays empty when official meters are configured. Once a candidate has a
  `meter-preview-<id>` file, the parallel LISTEN instance decodes its
  telegrams to JSON — which carries no manufacturer name — and
  `status_candidate_seen_from_json()` updated the row without it, so
  persisted candidates (and the configured-meters panel that borrows the
  candidate's manufacturer) showed a blank `Producent`. Every raw telegram
  carries the wMBus M-field, so `status_raw_candidate_seen()` now decodes
  the 3-letter EN 13757 manufacturer code via the new
  `mfct_code_from_raw_hex()` and fills it into an existing candidate row
  through `candidate_fill_manufacturer_code()` only when the column is
  empty. The full text name from the LISTEN text path stays authoritative
  (a later text update still overwrites the bare code via
  `_upsert_candidate_row`), no candidate rows are created, and reception
  stats / events are untouched (no double counting). `bridge.sh` only.

## 1.5.21-dev

### Fixed
- Correct `total_m3` selection for IZAR meters: the bridge now prefers
  the current `total_m3` field over `last_month_total_m3` when both are
  present in the decoded JSON. Previously, the historical monthly value
  was selected over the live reading in some field-ordering situations.

- Preserve preview context after a candidate is added to the
  configuration: the cached preview value and state
  (`status_candidate_preview_state.tsv`) are now kept visible in the
  pending-meters panel until the first official DECODE telegram arrives,
  instead of being cleared immediately on pipeline reload.

- Self-heal orphaned `meter-preview-*` files: when a candidate is
  officially configured, the bridge now removes its
  `meter-preview-<id>` file and the `.preview_attempts/<id>` counter
  on every restart-loop iteration. A guard in
  `ensure_candidate_autodecode()` also prevents the file from being
  re-created for officially configured meters on subsequent telegrams.
  `status_candidate_values.tsv` and `status_candidate_preview_state.tsv`
  are deliberately preserved.

### Added
- Manual "Usuń podgląd" / Cancel preview button in the new SPA WebGUI:
  available in the candidates table, the pending-meters section, and the
  configured-meters-on-air panel whenever `preview_active` is true.
  Calls the existing `/api/cancel-preview` endpoint.

- Regression tests for IZAR current total selection, covering real
  user-reported HEX telegrams where `total_m3` and
  `last_month_total_m3` co-exist in the decoded output.

## 1.5.19-dev

### Fixed
- FU-008: Diehl/SAP (mfct 0x304C) RAW fallback no longer hardcodes
  `izarv2 / Water meter (0x07)` for every SAP telegram. The A/TYPE byte
  (raw[18:20]) is now read: type `0x07` keeps the unchanged izarv2 water
  path, any other type registers as `auto` + a mapped label via the new
  `map_device_type()` (known OMS types + `Unknown meter type (0xXX)`
  fallback, no full 0x00–0xFF table). Added a hard LISTEN-over-RAW
  priority: if the candidate already has a concrete (non-`auto`) driver
  from a real LISTEN classification, the RAW fallback returns without
  overwriting it — fixing the alternating overwrite race (e.g. non-water
  Diehl flapping auto → sharky → auto). bridge.sh only; IZAR water path
  and lowercase-ID handling unchanged.

## 1.5.18-dev

PRD §14 follow-up batch (FU-001, FU-002, FU-005). Verification-only
items FU-003 and FU-004 needed no code change (current behaviour already
correct; reference PRD updated).

### Fixed
- FU-001: unified the `search_tolerance_m3` default to `0.05` across all
  runtime and Docker fallbacks. `bridge.sh` used a stale `1` fallback in
  two spots (`json_get '.search_tolerance_m3' '1'` and
  `float_or_default "${SEARCH_TOLERANCE_M3}" "1"`) and
  `docker/entrypoint.sh` seeded the default `options.json` with `1`.
  Without an explicit value, Docker users (and anyone clearing the option)
  got a 20× wider match tolerance than the documented `0.05`, risking
  false matches in multi-dwelling buildings. `config.yaml` was already
  correct.

- FU-005: the "Restart add-on" button no longer silently fakes success in
  Docker standalone mode. Without a Supervisor API, `/api/restart-bridge`
  can only return a 400, yet the frontend swallowed the error, entered the
  "restarting" overlay and — because the WebUI process never actually went
  down — reported "Add-on restarted successfully". The handler now detects
  `meta.runtime === "docker"` and shows a clear instruction to run
  `docker restart <container>` on the host instead. New i18n key
  `restart_docker_manual` (EN/PL/DE/CS/SK). HA behaviour unchanged.

### Docs
- FU-002: corrected the published MQTT state/Discovery topic examples in
  all READMEs (EN/PL/DE/SK/CS). The topic uses the hardware serial
  (`.id`, e.g. `wmbusmeters/41553221/state`), not the user label — docs
  previously showed `wmbusmeters/cold_water_bathroom/state`. Discovery
  topic and `unique_id` now use `wmbus_<meter_id>`; the user label is kept
  only in the sensor `name`. Placeholders fixed: `<id>` → `<meter_id>`,
  `sensor/<id>_<field>` → `sensor/wmbus_<meter_id>/<field>`.

## 1.5.3-dev

Development snapshot ahead of the next stable cut. Bundles the
stable-track fixes already promoted to 1.5.1 / 1.5.2 plus a batch of
WebUI polish and an exhaustive unit-suffix table.

### Added
- `unit_from_key()` (WebUI) and full rewrite of `guess_unit()`
  (`bridge.sh`) with the exhaustive wmbusmeters field-suffix
  vocabulary. Longest suffixes are checked first so `_kwh`
  isn't shadowed by `_kw`, `_kvarh` by `_kvar`, `_m3h` by `_m3`,
  etc. New coverage includes `kVARh`/`kVAh`/`kVAR`/`kVA`, `J/h`,
  `GJ`/`MJ`, `dBm`, `hca`, `pct`/`ppm`, `bar`, `Pa`, `mol`, `min`,
  `rad`, `deg`, `kg`, `cd`, `K`, `°F` and the base units. Non-numeric
  meta suffixes (`utc`, `datetime`, `counter`, `factor`, `txt`, `nr`,
  `month`) explicitly emit no unit. In the WebUI the unit is shown
  with a small category emoji on the meter card.
- Dynamic meter-status label on the WebUI meter card (was always
  the static "Online"): `seen_15m > 0` → online (green), else
  `seen_60m > 0` → silent (amber), else offline (red).
  Uses `online_label` / `silent_label` / `offline_label` i18n keys.
- Restart button is back inside the pending-meters panel — earlier
  removal was reverted by user preference.

### Changed
- Carries every change from the 1.5.2 stable release: defensive
  `value_template` (`value_json.get(...) | default(none)`),
  `expire_after = 2 * avg_interval_s` (60 s rounded, 3600 s floor),
  `state_class: measurement` restricted to statistically meaningful
  `device_class` values, `device_class` for `m³` derived from
  the meter's reported `media`. See `wmbus_mqtt_bridge/CHANGELOG.md`
  for the full description.
- Carries every change from the 1.5.1 stable release: combined
  AI-development notice, ESPHome-pairing paragraph, mermaid radio
  list now lists CC1101/SX1276/SX1262, machine-translation
  disclaimers trimmed.

### CI
- Build workflow no longer rebuilds the image for text-only commits
  (`README.md`, `CHANGELOG.md` inside the addon folder, repo-root
  docs). Path filter narrowed to `rootfs/**`, `Dockerfile`,
  `config.yaml`, `translations/**` and the workflow file itself.
- New `sync-rootfs` workflow keeps `wmbus_mqtt_bridge/rootfs`,
  `Dockerfile` and `translations` in lockstep with the dev addon
  by auto-committing back to `dev` after every push that changes
  the dev runtime. Manual escape hatch is
  `scripts/promote-rootfs.sh`.

### Notes
- Versions `1.5.1-dev` and `1.5.2-dev` were not separately published —
  the dev branch moved straight from `1.5.0-dev` to `1.5.3-dev` while
  promoting incremental fixes to the stable channel.

---

## 1.5.0-dev

Development snapshot tracking the upcoming `1.5.0` stable release.
First version of the embedded WebUI — please report regressions via
GitHub Issues.

### Added
- **WebUI with Home Assistant Ingress** — new panel "wMBus Bridge" served on
  port 8099 via `hassio_api: true` + `ingress: true`, no extra port exposure.
  Backed by a Python service (`rootfs/usr/bin/webui.py`) supervised by s6
  (`rootfs/etc/services.d/wmbus_webui/run`).
- **Multi-language UI** — translation layer in `rootfs/usr/bin/i18n.py`
  covering Polish, English, German, Czech and Slovak. All UI strings are
  machine-generated and may contain errors in any language.
- **Multi-language documentation** under `docs/` — full PL/EN/DE/CS/SK
  versions of the README, linked from the main README. All docs are
  machine-generated.
- Combined AI / machine-generated-text notice in the README (PL/EN).

### Changed
- Add-on stage set to `experimental`.
- Default `search_tolerance_m3` lowered from `1` to `0.05` for a more accurate
  match window during meter discovery.
- Bridge runtime script (`rootfs/usr/bin/bridge.sh`) heavily extended to back
  the WebUI flows (status, candidates, controls).
- Dockerfile: base image bumped to `alpine:3.23`; `python3` added to the
  add-on stage for the WebUI; `webui.py` made executable on build.

### Notes
- Version `1.5.0` bumped manually; previous published release was `1.4.7`.

---

## 1.4.6

## Updated to version [2.0.0-444]
