# Third-party notices

This project is distributed under GNU GPL v3.0. Some bundled files are covered
by their own compatible third-party licenses and notices.

## morphdom

Bundled file:

- `rootfs/usr/share/wmbus-webui/assets/morphdom.min.js`

Project:

- https://github.com/patrick-steele-idem/morphdom

License:

- MIT License

Copyright notice:

```text
The MIT License (MIT)

Copyright (c) Patrick Steele-Idem <pnidem@gmail.com> (psteeleidem.com)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## ESPHome Device Builder (board list)

Files:

- `rootfs/usr/share/wmbus-webui/esp-boards/boards.json`

Source:

- https://github.com/esphome/device-builder
- `esphome_device_builder/definitions/boards.index.json`, at the release named
  in the `tag` field of `boards.json`

Copyright:

- The ESPHome Authors

License:

- Apache License 2.0, full text in
  `rootfs/usr/share/wmbus-webui/esp-boards/LICENSE`

Changes (Apache License 2.0, section 4b):

- `boards.json` is not the original file. It is generated from it by
  `.github/scripts/update_esp_boards.py`: only boards with an ESP32, S2, S3, C3,
  C5 or C6 are kept, and of each board only the id, the name, the chip variant
  and the `board` value. Descriptions, pins, images and links are left out.

This project is not affiliated with or endorsed by ESPHome.

## Zigbee2MQTT

Zigbee2MQTT is not bundled in this repository.

The Dev WebUI workflow was inspired by the way Zigbee2MQTT separates the
browser frontend from backend state and live updates. Based on the current local
comparison against `zigbee2mqtt-master`, this repository does not include copied
Zigbee2MQTT source code or assets.

If copied or modified Zigbee2MQTT code/assets are ever introduced, their GPL-3.0
copyright notices, license text and modification notices must be preserved.
