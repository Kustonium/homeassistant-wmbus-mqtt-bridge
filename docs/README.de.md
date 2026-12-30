> 🌐 [EN](README.en.md) | [PL](README.pl.md) | [**DE**](README.de.md) | [CS](README.cs.md) | [SK](README.sk.md)

# wMBus MQTT Bridge — Benutzerhandbuch (DE)

> Ein benutzerorientierter Leitfaden: Installation, Zähler hinzufügen, Dashboard
> lesen, Fehlerbehebung. **Wie es intern funktioniert** (Architektur, Runtime-
> Dateien, Soft-Reload, ESP-Diagnosevertrag) steht in
> [`ARCHITECTURE.md`](ARCHITECTURE.md).

---

## Inhaltsverzeichnis

1. [Was es tut](#1-was-es-tut)
2. [Voraussetzungen](#2-voraussetzungen)
3. [Schnellstart — Home Assistant](#3-schnellstart--home-assistant)
4. [Schnellstart — Docker standalone](#4-schnellstart--docker-standalone)
5. [Die WebUI — was du siehst](#5-die-webui--was-du-siehst)
6. [Typischer Ablauf: von leer zu einem laufenden Zähler](#6-typischer-ablauf-von-leer-zu-einem-laufenden-zähler)
7. [Nach Wert filtern — wenn zu viele fremde Zähler zu hören sind](#7-nach-wert-filtern--wenn-zu-viele-fremde-zähler-zu-hören-sind)
8. [Konfigurationsoptionen](#8-konfigurationsoptionen)
9. [Sprache der Oberfläche](#9-sprache-der-oberfläche)
10. [Fehlerbehebung](#10-fehlerbehebung)
11. [Wie es unter der Haube funktioniert](#11-wie-es-unter-der-haube-funktioniert)
12. [Lizenz und Upstream](#12-lizenz-und-upstream)

---

## 1. Was es tut

> **In einem Satz:** Es dekodiert Wireless-M-Bus-Telegramme (Wasser-, Wärme- und
> Stromzähler) **ohne lokalen USB-Dongle** — die rohen HEX-Frames liefert ein
> beliebiger externer Empfänger (ESP32, Gateway) über MQTT.

- **Du** platzierst den Funkempfänger dort, wo Empfang ist (z. B. ein ESP32 mit Antenne).
- **Der Empfänger** veröffentlicht rohe HEX-Frames per MQTT (`wmbus/<device>/telegram`).
- **Dieses Add-on** verbindet sich mit dem Broker, speist `wmbusmeters`, dekodiert
  die Telegramme und veröffentlicht das Ergebnis zurück nach MQTT + **Home Assistant Discovery**.

Ergebnis: **Deine Zähler erscheinen als Sensoren in HA, ganz ohne Funkhardware auf der HA-Seite.**

```mermaid
flowchart LR
  ESP["🛰️ ESP32 / Gateway<br/>CC1101 · SX1276 · SX1262"] -->|"HEX → wmbus/+/telegram"| BROKER["📡 MQTT-Broker"]
  BROKER -->|"subscribe"| ADDON["🧩 Dieses Add-on<br/>wmbusmeters + Dashboard"]
  ADDON -->|"JSON + Discovery"| BROKER
  BROKER -.->|"Sensoren"| HA["🏠 Home Assistant"]
```

> 🤝 Üblicherweise mit der Firmware **[esphome-wmbus-bridge-rawonly](https://github.com/Kustonium/esphome-wmbus-bridge-rawonly)**
> verwendet (ESP32 + CC1101/SX1276/SX1262, veröffentlicht RAW HEX). Beide Projekte
> sind unabhängig — das Add-on nimmt Hex von jeder Quelle an, die auf `raw_topic` veröffentlicht.

> 🌉 **Als Ganzes bilden der ESP (RF-Empfänger) und dieses Add-on (Decoder)
> ein verteiltes _wM-Bus → Home-Assistant-Gateway_** — das Funkmodul steht dort,
> wo Empfang ist, das Dekodieren (Entschlüsselung und der Treibersatz des
> gepinnten `wmbusmeters`-Builds) auf HA läuft. Anders als monolithische wM-Bus-Gateways (Funk + Decoder in
> einer Box) braucht es keinen lokalen USB-Dongle und skaliert durch das
> Hinzufügen günstiger ESP-Knoten.
>
> **Jede Hälfte läuft auch eigenständig und ist austauschbar:** der ESP speist ein beliebiges MQTT-Backend (Node-RED, ein eigenes Skript, ein eigener Decoder), und das Add-on dekodiert Hex aus beliebiger Quelle auf `raw_topic` (dieser ESP, rtl-wmbus, ein anderes Gateway, das Replay-Tool) — sie kooperieren, aber keine hängt von der anderen ab.

---

## 2. Voraussetzungen

- Ein **MQTT-Broker** (Mosquitto, EMQX…), erreichbar von HA / vom Host.
- Ein **Empfänger**, der HEX-Frames auf `wmbus/<device>/telegram` veröffentlicht.
- Home Assistant (Add-on-Modus) **oder** Docker + compose (standalone).

> ⚠️ Betreibe nicht parallel das offizielle `wmbusmeters`-Add-on — dieses Projekt
> hat seine eigene Instanz und sie würden sich doppeln.

> 🧱 **Verantwortungsgrenze.** Dieses Projekt liefert zwei MQTT-Clients — die ESP-Firmware (Funk → MQTT) und dieses Add-on (MQTT → Dekodierung → HA); sein Geltungsbereich endet am MQTT-Topic. **Der Broker selbst — Authentifizierung, ACLs, TLS, Netzwerk-Exposition und ein etwaiges Broker-zu-Broker-Bridging für entfernte/verteilte Setups (Standort A → Internet → Standort B) — liegt in der Verantwortung des Betreibers.** Empfohlen: Broker im LAN halten; für Fernzugriff Tunnel/VPN oder Broker-Bridging mit TLS nutzen; Port 1883 und die WebUI (8099) nicht direkt ins Internet stellen. Hinweis: bei AES-verschlüsselten Zählern bleibt die Nutzlast vom Zähler Ende-zu-Ende verschlüsselt, unabhängig vom Broker-Transport.

> ⚠️ **Neu hier? Lies das, bevor du etwas exponierst.** Leite den Broker-Port (1883) oder Home Assistant **nicht** über deinen Heimrouter ins Internet weiter — ein exponierter Broker kann von jedem gelesen und missbraucht werden. Für Zugriff von außen nutze eine fertige, sichere Option: **Home Assistant Cloud (Nabu Casa)** oder die Add-ons **Tailscale** / **Cloudflare Tunnel**. Unsicher? Lass alles im Heimnetz — das Add-on braucht keinen Internetzugang.

---

## 3. Schnellstart — Home Assistant

1. **Repository hinzufügen:** Settings → Add-ons → Add-on Store → ⋮ → Repositories:
   ```
   https://github.com/Kustonium/homeassistant-wmbus-mqtt-bridge
   ```
   Oder mit einem Klick: [![Add repository to my Home Assistant](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2FKustonium%2Fhomeassistant-wmbus-mqtt-bridge)
2. **Installiere** „wMBus MQTT Bridge", klicke **Start** (mit dem Default
   `meters: []` geht das Add-on in den **LISTEN-Modus** und hört nur zu).
3. **Öffne die WebUI** (Info → OPEN WEB UI).
4. Gehe zu **EMPFANG / SUCHE**, finde deinen Zähler unter den erkannten Kandidaten
   und klicke **Hinzufügen** (Modal: ID, Treiber, Name, optionaler AES-Schlüssel
   und die Auswahl der zu veröffentlichenden Felder — siehe unten).
   Nach dem Speichern lädt sich die Pipeline selbst neu (kein Container-Neustart).

Vollständige Anleitung in [§6](#6-typischer-ablauf-von-leer-zu-einem-laufenden-zähler).

---

## 4. Schnellstart — Docker standalone

Für alles außerhalb von HA (DietPi, Ubuntu, Raspberry Pi OS, NAS…).

```bash
git clone https://github.com/Kustonium/homeassistant-wmbus-mqtt-bridge.git
mkdir -p /home/wmbus
cp -a homeassistant-wmbus-mqtt-bridge/docker/examples/* /home/wmbus/
cd /home/wmbus
docker compose pull
docker compose up -d
docker compose logs -f wmbus
```

Das `wmbus`-Image ist multi-arch (amd64 + aarch64) — `pull` lädt automatisch
die passende Variante für deinen Host, kein lokales Build-Toolchain nötig.

Konfiguration in `./config/options.json` (Feldreferenz in [§8](#8-konfigurationsoptionen)):

```json
{
  "raw_topic": "wmbus/+/telegram",
  "discovery_enabled": true,
  "state_prefix": "wmbusmeters",
  "mqtt_mode": "external",
  "external_mqtt_host": "192.168.1.10",
  "external_mqtt_port": 1883,
  "external_mqtt_username": "user",
  "external_mqtt_password": "pass",
  "meters": []
}
```

Nach dem Bearbeiten: `docker compose restart wmbus`. WebUI: Port `8099` in
`docker-compose.yml` freigeben und `http://<host-ip>:8099/` öffnen.

> 💡 In Docker funktioniert der globale **Neustart**-Button, wenn für den
> Container eine Neustart-Richtlinie gesetzt ist (die Beispiel-Compose-Datei
> nutzt `restart: unless-stopped`). Ohne diese Richtlinie stoppt der Button den
> Container; starte ihn mit `docker start <container>` erneut.

---

## 5. Die WebUI — was du siehst

Verfügbar in **5 Sprachen** (EN/PL/DE/CS/SK) — Umschalter oben rechts.

| Tab | Zweck |
|---|---|
| **PANEL** | Dashboard: Live-Fluss von jeder ESP-Platine (eigene Farbe, Antenne, Linienbreite = Frames/min) über MQTT und wmbusmeters zu HA (Knoten anklicken für Details) und eine Kachel je Zähler; Zeigen auf einen Zähler hebt die Platinen hervor, die ihn hören. Jede Platine zeigt auch das Band, das sie hört (T1, C1, T1+C1, S1). Die vier Punkte neben dem Platinennamen sind ihre Kontrollleuchten (Tab Platinen). |
| **ZÄHLER** | Deine konfigurierten Zähler: Wert, letztes Telegramm, **EMPFANG**. |
| **EMPFANG / SUCHE** | Erkannte Kandidaten + konfigurierte „on air"; hier Zähler hinzufügen/entfernen und angezeigte Werte filtern. |
| **LOGS / ESP-LOGS** | Runtime-Ereignisse und ESP-Empfänger-Diagnose. **Export (anonymisiert)** im Kopf jedes Abschnitts lädt dieses Log herunter: Zählernummern durch 99000001, 99000002, … ersetzt (auch im Frame-Hex), Schlüssel, Seriennummern, IP-/MAC-Adressen und Netzwerknamen unkenntlich; vor dem Teilen bitte durchlesen. |
| **FUNK** | Wie belebt die Funkumgebung um deine Platinen ist, verglichen mit derselben Stunde an früheren Tagen derselben Art. |
| **SPEKTRUMANALYSATOR** | Tastet das 868-MHz-Band mit einer Platine mit `spectrum_scanner: true` ab (SX1262, LR1121, CC1101): Spektrum, Wasserfall, gefundene Sender und ihre Abweichung vom wM-Bus-Kanal; für einen Zähler weit neben seinem Kanal das YAML, um ihn zu empfangen. Inaktiv, solange keine Platine den Scanner hat. |
| **PLATINEN** | Eine Kachel je Platine mit den Einstellungen, die das Add-on ändern darf (Empfangsmodus, Diagnose), vier Statusleuchten und die Diagnose jeder Platine. |
| **PLATINEN-YAML** | Erstellt die ESPHome-Konfiguration für eine neue Empfängerplatine aus den Vorlagen der Komponente, oder nur den Funkteil für eine eigene Platine (Eigenbau). |
| **EINSTELLUNGEN / ÜBER** | Aktive Konfiguration, Info. |

### Die Spalte EMPFANG (was die Badges bedeuten)

Fahre mit der Maus über das **ⓘ** neben der EMPFANG-Überschrift für eine Legende. Kurz:

- **Status + Balken** — ob der Zähler ankommt: *online* / *überfällig* / **still**.
  Die Schwelle ist **adaptiv** zum eigenen Rhythmus des Zählers (sein Durchschnitts-
  intervall). Längere Stille ist **neutral** (grau), kein roter Alarm — ein Zähler
  kann nachts / bei Abwesenheit / bei schwacher Batterie still sein, wir schlagen
  also keinen Fehlalarm.
- **📡 ESP** — der Zähler ist auf einem der ESPs markiert (highlight).
  In der Liste der gehörten Zähler stehen diese ganz oben in einer eigenen Gruppe.
- **📶 Name N% · Anzahl** — Empfang % und Telegramm-Anzahl **pro ESP** (aus der
  optionalen Diagnose). Bei mehreren ESPs siehst du, welcher Empfänger den Zähler
  hört und wie gut. Farbe: grün ≥90 · gelb ≥50 · rot <50.

> Rohwert % und Anzahl sind **kein** Maß für die Empfindlichkeit der Platine
> (kumulativer Zähler seit Boot, unterschiedliche Uptimes). Echte Empfindlichkeit
> ist **Abdeckung** — welche Zähler eine Platine überhaupt hört.

### Zähler hinzufügen / entfernen (EMPFANG)

- Kandidaten ohne AES werden automatisch dekodiert — die Spalte **Wert** zeigt eine
  Live-Vorschau ohne Konfiguration.
- **Hinzufügen** speichert den Zähler und lädt die Pipeline neu.
- **Vergleichen** im Modal **Hinzufügen** oder **Driver…** dekodiert das letzte
  Telegramm mit zwei Treibern, ohne Änderungen zu speichern. Wähle einen Treiber
  im Feld **Treiber**, gib bei verschlüsselten Zählern den AES-Schlüssel ein und
  klicke **Vergleichen**. Links steht der gespeicherte Treiber oder die
  Auto-Erkennung von `wmbusmeters`, rechts der ausgewählte Treiber. Grüne Zeilen
  sind zusätzliche Felder, gelbe Zeilen andere Werte; mehr Felder bedeuten **nicht**
  automatisch richtig — prüfe die Werte am Zählerdisplay.
- **Melden…** verwendet einen gespeicherten 32-stelligen AES-Schlüssel für
  dieselbe Zähler-ID, falls vorhanden. Dadurch kann `wmbusmeters --analyze`
  entschlüsselte Details anzeigen. Der Schlüssel selbst wird nie aufgenommen,
  Zählerstände können aber enthalten sein — prüfe den Bericht vor dem
  öffentlichen Posten.
- **Ausgewählte entfernen** — Checkboxen markieren und mehrere auf einmal entfernen
  (Button über der Tabelle).

---

## 6. Typischer Ablauf: von leer zu einem laufenden Zähler

```mermaid
flowchart TD
  A["1️⃣ Start, meters=[]"] --> B["LISTEN-Modus"]
  B --> C["ESP veröffentlicht HEX<br/>→ Kandidat sichtbar"]
  C --> D{"Kandidat sichtbar?"}
  D -- "ja (kein AES)" --> E["2️⃣ Hinzufügen"]
  D -- "ja (AES)" --> F["2a. Hinzufügen + HEX-Schlüssel"]
  D -- "nein" --> G["ESP, Broker,<br/>raw_topic, filter_hex_only prüfen"]
  E --> H["3️⃣ options.json speichern<br/>+ Pipeline-Reload"]
  F --> H
  H --> I["4️⃣ Nach dem ersten Telegramm<br/>Zähler = Online auf ZÄHLER"]
```

1. **Start** mit `meters: []` → LISTEN-Modus, Log zeigt `No meters configured -> LISTEN MODE`.
2. **Hinzufügen** eines Kandidaten (ohne AES — sofort; AES — den 32-Zeichen-HEX-Schlüssel eingeben).
   Dasselbe Modal listet jedes Feld, das der Treiber melden kann, jeweils mit der
   Beschreibung aus wmbusmeters und einer Checkbox. Hake ab, was keine Entität
   werden soll, oder trage Muster wie `consumption_at_history_*` unter **Felder
   überspringen** ein. Lässt du es leer, wird wie bisher alles veröffentlicht.
   Später änderst du das über **Driver…** am vorhandenen Zähler — beachte: ein
   abgewähltes Feld verliert seine Entität samt aufgezeichnetem Verlauf.
3. Das Speichern landet in `options.json` und die DECODE-Pipeline lädt **ohne
   vollständigen Container-Neustart** neu.
4. Nach dem **nächsten Telegramm** dieses Zählers erscheint er als **Online** auf
   ZÄHLER. HA Discovery erstellt Entitäten für die von `wmbusmeters` gelieferten
   numerischen Felder, zum Beispiel `total_m3`. Die endgültige HA-`entity_id`
   vergibt Home Assistant; die Bridge legt sie nicht fest.

Bis das erste Telegramm eintrifft, zeigt das Dashboard ein Panel **„wartet auf das
erste Telegramm"**. Ein voller Add-on-Neustart ist nur ein Notfall-Fallback.

**Zähler umbenennen.** Öffne **Driver…** bei einem konfigurierten Zähler und
bearbeite das Feld **Name**. Der Name ist das, was Home Assistant als Gerätename
anzeigt. Ein Umbenennen ist für die Historie unbedenklich: die `unique_id` jeder
Entität wird aus der Zähler-ID gebildet, nicht aus dem Namen — Entitäten und ihre
aufgezeichneten Daten bleiben erhalten. Home Assistant bildet eine bestehende
`entity_id` beim Umbenennen nicht neu — eine als `sensor.kueche_total_m3` angelegte
Entität behält diese ID, auch wenn das Gerät in *Bad* umbenannt wird; nur der
angezeigte Name folgt. Zwei Zähler dürfen nicht denselben Namen tragen: der Decoder
schreibt eine Datei pro Name, deshalb wird das Speichern abgelehnt, statt den ersten
Zähler stillschweigend überschreiben zu lassen.

**Wie viele Zähler hört eine Platine wirklich?** Jede ESP-Platine bekommt einen
Sensor `wmbus <Platine> meters_heard`: die Anzahl verschiedener Zähler seit dem
Start des Add-ons, mit der Gesamtzahl über alle Platinen und einem
Abdeckungsprozentsatz als Attribute. Er wird wie jeder Messwert aufgezeichnet
und landet damit in den Langzeitstatistiken und in InfluxDB/Grafana. Das ist
die Zahl, nach der man Platinen vergleichen sollte - der Anteil verworfener
Frames wird *besser*, wenn eine Platine taub wird, denn ein Frame, den sie nie
zu empfangen versucht hat, zählt auch nie als verworfen.

**Lebt jede Platine noch?** Jede ESP-Platine, die den Lebenspuls sendet,
bekommt zusätzlich `binary_sensor.wmbus_<Platine>_online` (Konnektivität). Er
geht nach 10 Minuten ohne Puls aus - die Platine ist ausgeschaltet, hat WLAN
oder MQTT verloren oder hängt -, damit eine Automation dich benachrichtigen
kann. Stoppt das Add-on selbst, werden die Sensoren nicht verfügbar, statt zu
behaupten, die Platinen liefen. Der Tab Platinen zeigt die Platine dann als
Alarm mit der Ursache, das Panel zeichnet sie rot.

**Nicht unterstützter Zähler?** Wenn ein Kandidat nie dekodiert wird (unbekannter
Treiber / „unknown format signature"), nutzen Sie den Button **Meldung…** in
seiner Zeile: das Add-on erstellt einen fertigen Issue-Block für das
wmbusmeters-Upstream-Projekt (Roh-Telegramm + `wmbusmeters --analyze`-Ausgabe).
Das Telegramm enthält die Seriennummer des Zählers; der AES-Schlüssel wird nie
beigefügt. Wird ein gespeicherter Schlüssel für die Analyse verwendet, kann die
entschlüsselte Ausgabe Zählerstände enthalten.

Für einen Zähler, den noch kein Treiber kennt, bietet das Berichtsfenster
nur **Den Add-on-Autor fragen** an (kein wmbusmeters-Issue: ohne Anzeigewerte
hilft es dort noch nicht): es öffnet eine ausgefüllte Frage in
den Discussions des Add-ons (Kategorie *Nowe liczniki / Unknown meters*). Was
zu sammeln ist und wie ein neuer Treiber ausprobiert wird (Englisch):
[A meter wmbusmeters cannot decode yet](UNKNOWN_METER.md).

Derselbe Button **Meldung…** steht in jeder Zeile von ZÄHLER, sodass sich ein
bereits hinzugefügter Zähler — einer, der zwar dekodiert, aber ein Feld falsch
oder weniger Felder als sein Display meldet — melden lässt, ohne ihn vorher zu
entfernen. Das ist zugleich der Weg, den Rohframe eines konfigurierten Zählers
zu sehen: die Meldung beginnt mit dem Telegramm selbst. Der Frame stammt aus
dem Ringpuffer der zuletzt empfangenen Telegramme und steht nach einem Neustart
zur Verfügung, sobald der Zähler wieder sendet.

---

## 7. Nach Wert filtern — wenn zu viele fremde Zähler zu hören sind

Der aktuelle WebUI-Ablauf ist die Leiste **Nach Wert filtern** unter EMPFANG / SUCHE:

1. Warte, bis konfigurierte Zähler oder Kandidaten einen numerischen Wert in der
   Spalte **Wert** anzeigen.
2. Gib den Stand vom physischen Display und eine Toleranz ein (Standard `0.05`).
3. Der Browser lässt Zeilen innerhalb der Toleranz sichtbar und blendet Zeilen
   mit abweichendem oder fehlendem Wert aus.

Der Filter vergleicht nur bereits in der WebUI angezeigte Werte. Er startet keine
weiteren Decoder, probiert keine anderen Treiber und ändert keine Konfiguration.
Für zwei Treiber auf demselben Frame dient separat **Vergleichen**.

Das ältere `search_mode`-Backend bleibt für fortgeschrittene Nutzung über die
versteckte Route `#search` erhalten. LISTEN speichert dabei nur als unverschlüsselte
Wasserzähler gemeldete Kandidaten mit ihrem einen vorgeschlagenen Treiber. Erst
ein weiterer Neustart lädt sie als temporäre Zähler und prüft numerische Felder,
deren Name `m3` oder `total_volume` enthält. Es werden **nicht** alle Treiber
probiert. Temporäre SEARCH-Zähler sind von HA Discovery ausgeschlossen.

---

## 8. Konfigurationsoptionen

Aus [`config.yaml`](../config.yaml).

### MQTT — Eingang / Ausgang

| Feld | Typ | Default | Beschreibung |
|---|---|---|---|
| `raw_topic` | str | `wmbus/+/telegram` | Topic mit den rohen HEX-Frames. `+` = Wildcard (ESP-Name in der Diagnose) |
| `filter_hex_only` | bool | `true` | Nachrichten ignorieren, die nicht wie HEX aussehen |
| `mqtt_mode` | enum | `auto` | `auto` (Reihenfolge: `external_mqtt_host`, falls gesetzt → HA-Broker aus dem Supervisor-Dienst → Probe bekannter Broker-Add-ons `core-mosquitto`/`a0d7b954-emqx`, mit `external_mqtt_username/password`, falls angegeben) / `ha` (HA erzwingen) / `external` (immer extern) |
| `external_mqtt_host/port/username/password` | str/int | `""` / `1883` / `""` / `""` | Externer Broker (bei `external`) |

### Discovery und Ausgabe

| Feld | Typ | Default | Beschreibung |
|---|---|---|---|
| `discovery_enabled` | bool | `true` | HA Discovery veröffentlichen |
| `discovery_prefix` | str | `homeassistant` | Discovery-Präfix |
| `discovery_retain` | bool | `true` | Discovery als retained |
| `state_prefix` | str | `wmbusmeters` | Präfix des Wert-Topics |
| `state_retain` | bool | `false` | Retained State |
| `verify_ha_entities` | bool | `false` | Im HA-Add-on-Modus den bereits deklarierten Lesezugriff auf die HA Core API zur Prüfung einer Canary-Entität verwenden. Docker hat kein Supervisor-Token; dort ist die Prüfung nicht verfügbar. |
| `esp_yaml_save_enabled` | bool | `false` | Fügt im Tab Platinen-YAML **In ESPHome speichern** hinzu: Das Add-on legt eine neue Datei im Ordner `esphome` von Home Assistant an und ändert oder löscht nie eine vorhandene. Unter Docker nicht verfügbar. Nur dafür deklariert das Add-on Schreibzugriff auf den Konfigurationsordner von Home Assistant (`map: homeassistant_config`); bei ausgeschalteter Option schreibt es dort nichts. |

Jede per Discovery angelegte Entität trägt ein **Availability-Template**: fehlt
ein Feld im letzten Telegramm des Zählers (manche Zähler senden abwechselnd
kurze und vollständige Rahmen), zeigt die Entität `unavailable` statt eines
veralteten oder falschen Werts — und erholt sich automatisch mit dem nächsten
Telegramm, das das Feld enthält. Unabhängig davon markiert ein automatisch
abgestimmtes `expire_after` (ca. 2× das beobachtete Sendeintervall des Zählers,
bzw. 1,5× seine längste Pause des letzten Tages, mindestens 1 h) Entitäten als `unavailable`, wenn der Zähler verstummt - außer
den Zählerständen (`total_m3`, kWh, GJ und andere `total_increasing`-Felder sowie Heizkostenverteiler-Werte in `hca`):
Sie behalten ihren letzten Wert bis zum nächsten Telegramm, damit ein Zähler,
der laut Zeitplan abends oder am Wochenende schweigt, nicht aus dem
Energie-Dashboard fällt. Ein Zähler, der nachts oder am Wochenende pausiert,
kann alle Werte behalten: in seiner Feld-Ansicht *Letzte Werte behalten, wenn
der Zähler schweigt* anhaken. Das Verstummen zeigt die `status`-Entität (unten); bei
einem Zähler ohne `status`-Feld nur das Panel des Add-ons (letztes Telegramm,
15/60-min-Zähler). Baue keine „Zähler ausgefallen“-Automation auf `total_m3`.

Über die numerischen Mess-Sensoren hinaus erhält jeder Zähler, der ein Feld
`status` meldet, zwei **Diagnose**-Entitäten (im Abschnitt *Diagnose* des
Geräts): einen `sensor` mit dem rohen Statustext und einen `binary_sensor`
(`device_class: problem`), der *an* ist, sobald der Status etwas anderes als
`OK` ist. Der Text wird unverändert von `wmbusmeters` übernommen; sein genauer
Inhalt hängt vom ausgewählten Upstream-Treiber ab.

Darüber hinaus veröffentlicht die Bridge eine Discovery-Konfiguration für
**jedes** Feld des Treibers und teilt sie danach auf, was sie messen:

- ein Feld, das Home Assistant klassifizieren kann (`device_class` wird
  geraten) oder das eine Verbrauchseinheit trägt — m³, GJ, MJ, kWh, Wh, l, hca,
  kVARh, kVAh, also auch die Größen, für die HA keine Klasse hat: Volumen am
  Wärmezähler, Wärmeenergie in GJ/MJ, Einheiten des Heizkostenverteilers sowie
  Blind- und Scheinenergie — wird ein normaler Mess-Sensor, aktiviert;
- alles andere wird eine **Diagnose**-Entität, **deaktiviert** veröffentlicht
  (`enabled_by_default: false`): Zahlen ohne Klasse (Alter des Eintrags,
  Fehlerzähler), Textfelder (`current_status`, `meter_datetime`, …) sowie
  Felder, die der Treiber aktuell als `null` meldet (`fraud_date`, solange es
  keinen Betrugsfall gab). Home Assistant registriert eine solche Entität und
  zeigt sie auf der Geräteseite ausgeschaltet an; du aktivierst die, die du
  brauchst.

Keine Entität erhält nur die Identität des Zählers (`id`, `name`, `meter`,
`media`, `timestamp`, `rssi`, `lqi`) — sie steckt bereits im Gerätenamen und in
den Entitätsattributen.

Jede Entität trägt zusätzlich das Attribut `Description` — den Text, den der
Treiberautor für dieses Feld geschrieben hat, aus `wmbusmeters --listfields`. Er
steht neben den dekodierten Telegrammfeldern in den Attributen, es geht also
nichts verloren, was vorher da war.

Home Assistant wertet `enabled_by_default` nur beim erstmaligen Anlegen einer
Entität aus, ein Update deaktiviert also nie etwas Bestehendes.
`entity_category` wird dagegen bei jeder Konfigurationsaktualisierung
angewendet, sodass numerische Felder ohne Klasse aus einer älteren Version in
den Abschnitt *Diagnose* wandern.

Dieselbe Regel gilt umgekehrt: eine deaktiviert angelegte Entität bleibt
deaktiviert, bis du sie auf der Geräteseite aktivierst — auch wenn eine neuere
Add-on-Version sie inzwischen als normalen Sensor veröffentlichen würde. Das
Löschen des Geräts hilft nicht, denn Home Assistant stellt entfernte Entitäten
samt Aktivierungszustand wieder her, sobald derselbe Zähler erneut erkannt wird;
dieser Eintrag bleibt 30 Tage erhalten. Einmal von Hand aktivieren genügt.

### RSSI je Empfangsplatine (optional, auf dem ESP aktiviert)

Der Signalpegel ist kein Bestandteil des Telegramms. Das RAW-Topic überträgt
reines Hexadezimal, `wmbusmeters` sieht also nie einen RSSI und kann keinen
melden — die Empfangsplatine muss ihn separat veröffentlichen. Diese
Veröffentlichung ist **standardmäßig aus** und keine Add-on-Option: Sie
aktivieren sie im YAML der Firmware, im Abschnitt `wmbus_radio`:

```yaml
wmbus_radio:
  publish_rssi: true
```

Die Platine veröffentlicht dann für jeden dekodierten Zähler:

```text
wmbus/<platine>/rssi/<zähler_id>    payload: -52
```

Die Bridge speichert diesen Wert je Zähler **und** je Platine und hängt ihn als
`rssi_<platine>_dbm` an das dekodierte Telegramm an. Jede Platine erhält damit
für denselben Zähler ihre eigene Signalstärke-Entität:

```json
{
  "rssi_lilygo_dbm": -52,
  "rssi_xiaoseed_dbm": -50
}
```

Das ist Absicht. Zwei Platinen können denselben Zähler hören, und ein einzelner
zusammengefasster Wert würde einfach zwischen ihnen springen — eine Zahl, die
wie ein schwankendes Signal aussieht statt wie zwei Empfänger. Deshalb gibt es
kein gemeinsames `rssi_dbm`.

Gespeichert wird nur ein plausibler Messwert: -125 bis -1 dBm. Die
„keine Daten"-Sentinels der Firmware werden verworfen statt als Messwert
veröffentlicht, und ein zwischengespeicherter Wert, der älter als fünf Minuten
ist, wird nicht an ein frisches Telegramm gehängt — hört eine Platine auf zu
senden, wird ihre Entität also nicht verfügbar, statt auf der letzten Zahl
einzufrieren.

Bleibt die Option aus, kommt nichts an, es wird kein Feld ergänzt und keine
Entität angelegt.

### Älterer SEARCH-Modus

| Feld | Typ | Default | Beschreibung |
|---|---|---|---|
| `search_mode` | bool | `false` | Aktiviert das versteckte ältere SEARCH-Backend aus [§7](#7-nach-wert-filtern--wenn-zu-viele-fremde-zähler-zu-hören-sind) |
| `search_expected_value_m3` | float | `0` | Erwarteter m³-Stand |
| `search_tolerance_m3` | float | `0.05` | Vergleichstoleranz — im Block nicht erhöhen |
| `search_delta_mode` / `search_min_delta_m3` | bool/float | `false` / `0.001` | (Experimentell) Delta-Vergleich |
| `search_topic` | str | `wmbus/search/candidates` | Topic der SEARCH-Ergebnisse ohne Retain |

### Debug

| Feld | Typ | Default | Beschreibung |
|---|---|---|---|
| `loglevel` | enum | `normal` | `normal` / `verbose` / `debug` |
| `debug_every_n` | int | `0` | Zusätzliche Diagnose alle N Telegramme |

> 💡 Alle obigen Optionen sind auch direkt in der WebUI unter **Einstellungen → Konfiguration** editierbar (mit einer Erklärung je Option); Kernoptionen wirken nach einem Add-on-Neustart.

### Zähler — `meters[]`

| Feld | Typ | Pflicht | Beschreibung |
|---|---|---|---|
| `id` | str | ja | Dein Zählerlabel für MQTT-Discovery-Namen und die generierte Konfiguration |
| `meter_id` | str | ja | Die Seriennummer des Zählers (HEX, aus LISTEN) |
| `type` | str | ja | **Der wmbusmeters-Treibername** (z. B. `hydrodigit`, `amiplus`, `izarv2`) **oder `auto`/`other`**. Ein freier String — wmbusmeters validiert den Treiber beim Dekodieren (bewusst kein Enum, damit neue Treiber nie abgelehnt werden). |
| `type_other` | str? | bei `type=other` | Eigener Treibername |
| `key` | str? | bei verschlüsselt | 32-Zeichen-AES-Schlüssel (HEX) |
| `exclude_fields` | str? | nein | Glob-Muster für Felder, die **keine** Home-Assistant-Entität bekommen sollen — z. B. `consumption_at_history_*, history_*_date`. Durch Kommas oder Leerzeichen getrennt; leer veröffentlicht alle Felder. |
| `value_field` | str? | nein | Das Feld, das im Tab Zähler als Wert des Zählers angezeigt wird (z. B. `total_m3`), gewählt im Feld-Panel. Leer, oder ein Feld, das das Telegramm nicht als Zahl enthält, nutzt die automatische Wahl. Nur Anzeige: Entitäten und MQTT ändern sich nicht. |
| `calculated_fields` | str? | nein | Zusätzliche Felder, die **wmbusmeters** aus dem Telegramm berechnet, durch Semikolon getrennt, je `name=formel` — z. B. `difftemp_c=flow_temperature_c - return_temperature_c`. Gerechnet wird im Decoder; das Ergebnis ist ein normales Feld und wird zur Entität wie jedes andere. |
| `static_fields` | str? | nein | Feste Werte für diesen Zähler, durch Semikolon getrennt, je `name=wert` — z. B. `location=kueche; apartment=12`. Der Decoder schreibt sie **als Text** ins Telegramm (`apartment=12` kommt als `"12"` an), sie erscheinen also in den Entitätsattributen und als Diagnose-Entitäten: ein Etikett, keine Messung. |

Zwei Dinge sind vorher gut zu wissen. Die Arithmetik **achtet auf Einheiten**:
`total_m3 / 2 counter` funktioniert, `total_m3 * 2` nicht — eine nackte Zahl hat
keine Einheit, und der Decoder weist die Formel ab. Felder gleicher Einheit zu
addieren braucht nichts Besonderes, z. B.
`difftemp_c=max_external_temperature_c - min_external_temperature_last_month_c`.
Eine Formel, die der Decoder nicht versteht, kostet nur dieses eine Feld: er meldet
es im Log, das Feld fehlt schlicht, und der Rest des Zählers wird normal dekodiert.

Der Name eines berechneten Feldes ist nicht frei wählbar: er muss auf eine
Einheit enden, und diese rechnet das Ergebnis um. Aus derselben Formel liefert
`difftemp_c` °C und `difftemp_f` °F — an einem echten Telegramm gemessen kamen
11 °C als `11`, `51.8` und `284.15` unter den Namen `_c`, `_f` und `_k` zurück.
Ein Name ohne Einheit oder mit einer unbekannten (`meinfeld`, `kopie_xyz`) wird
abgelehnt: der Decoder meldet *"Could not extract a valid unit from calculated
field name"*, das Feld entsteht nicht, und der Zähler dekodiert weiter. Für
konstante Felder gilt das nicht — dort ist jeder Name zulässig, da nichts
umgerechnet wird.

Die Treiberliste der WebUI wird aus dem festgelegten `wmbusmeters`-Build und
dessen XMQ-Quellen erzeugt. Nutze diesen Katalog statt einer manuellen Liste.

Die Feldtabelle im Treiberpanel des Zählers stammt aus
`wmbusmeters --listfields` — dem vollständigen Katalog des Treibers, nicht der
Liste dessen, was dieser Pfad veröffentlicht. Zehn Felder, die jeder Treiber
gemeinsam hat, werden deshalb ausgegraut angezeigt und lassen sich nicht
ankreuzen. `id`, `name`, `meter`, `media` und `timestamp` sind die Identität des
Zählers: Sie bleiben im Gerätenamen und in den Entitätsattributen, statt eigene
Entitäten zu werden. `timestamp_ut`, `timestamp_lt`, `timestamp_utc`, `device`
und `rssi_dbm` erreichen hier nie das JSON des Decoders — die drei Zeitstempel
existieren nur für die Ausgabeformate CSV/`fields`, und die letzten beiden füllt
ein empfangendes Funkgerät, das der Decoder nicht hat, wenn ihm Telegramme als
Hex übergeben werden.

---

### Tab Funkumgebung (FUNK)

Wie belegt der Funk um deine Platinen ist, verglichen mit derselben Stunde an
früheren Tagen derselben Art: Werktag oder Wochenende, automatisch gewählt.
Am Prüfstand des Autors trägt eine Werktagsnacht etwa 600 Frames pro Stunde auf
einer Platine, eine Wochenendnacht etwa 3000.

- **Bewertung:** normaler Betrieb, ruhiger oder belebter als üblich,
  wahrscheinlich Kollisionen (mehr Frames und mehr ungültige 3-aus-6-Symbole),
  wahrscheinlich Störungen (mehr ungültige Symbole ohne mehr Frames) oder „nur
  <Platine> weicht ab“.
- **Dichtekarte** der Woche nach Stunden, **Tabelle pro Platine** und die
  **Stunden, in denen ferne Zähler zu hören sind** (Frames -90 dBm und schwächer).
- **Bandumschalter:** alle Bänder zusammen oder T1, C1 bzw. S1 einzeln. Eine
  Bandansicht zeigt nur die Platinen, die dieses Band gerade hören; die
  Platinentabelle zeigt auch den Empfangsmodus jeder Platine. Bänder werden ab
  1.6.21 getrennt gezählt, eine Bandansicht sammelt also zuerst eigene
  typische Werte.

Typische Werte brauchen drei frühere Tage derselben Art. Die Symbolfehlerrate und die Bewertungen
Kollisionen/Störungen brauchen `diagnostic_mode: normal` am ESP; die
Beispielkonfigurationen haben es an. Ohne es funktioniert der Rest des Tabs, und
die Tabelle zeigt den `diagnostic_mode` jeder Platine. Die Zählungen liegen 15 Tage lang in
`/data/radio_env_hours.json` (einige KB). Nur Anzeige.

### Tab Spektrumanalysator (SPEKTRUMANALYSATOR)

Eine Platine mit SX1262-, LR1121- oder CC1101-Funkchip kann statt zu empfangen das
868-MHz-Band abtasten und zeigen, welche Frequenzen belegt sind. So findest du
Zähler, die neben ihrem Kanal senden und die ein normaler Empfänger nie hört.

- Im YAML der Platine einschalten (`wmbus_radio: spectrum_scanner: true`) und
  installieren. Ohne eine solche Platine bleibt der Tab inaktiv und nennt, welche
  deiner Platinen es könnten (SX1276 nicht; CC1101 braucht ESP-Komponente 1.45
  oder neuer). Auf einem CC1101 ist der Filter 58 kHz statt 29,3 kHz breit,
  Sender wirken daher breiter.
- Platine, Bereich (ganzes Band, T1/C1 oder S1/T2) und Dauer (1, 5 oder
  15 Minuten) wählen, dann **Scan starten**. Während des Scans empfängt diese
  Platine keine Telegramme; die anderen empfangen normal. Danach kehrt sie von
  selbst zum normalen Empfang zurück.
- Das Diagramm zeigt das Maximum (jeder gesehene Sender) und den Mittelwert
  (Rauschen) mit den Kanälen 868,30 und 868,95 und der Zählertoleranz ±52 kHz;
  der Wasserfall die letzten 5 Minuten. Das Add-on hält 15 Minuten im Speicher.
- **Gefundene Sender**: Frequenz, nächster Kanal, Abweichung in kHz und ppm,
  wie viele Sekunden gesehen, Höchstpegel und Status: in der Toleranz
  (±52 kHz), an der Grenze (±74 kHz, Empfängertoleranz) oder neben dem Kanal.
  Für einen Zähler neben seinem Kanal gibt **YAML** die Zeilen in der Syntax des
  Platinen-YAML-Generators, **Im Platinen-YAML öffnen** füllt den Generator
  damit. Eine so eingestellte Platine hört die üblichen Zähler auf 868,95 nicht
  mehr, nimm eine zweite.
- **Zähler**: welcher Zähler ein Sender wahrscheinlich ist. Der Scanner
  dekodiert nichts; das Add-on ordnet seine Blitze den Telegrammen zu, die deine
  anderen Platinen in denselben Sekunden empfangen haben (braucht die
  `/rx`-Metadaten der Platinen). Benannt ab 3 passenden Blitzen, darunter mit „?“
  und Kandidaten. Ein Zähler, den keine andere Platine hört (weit neben seinem
  Kanal), bleibt ohne Nummer.

### Tab Platinen-YAML (PLATINEN-YAML)

Erstellt die ESPHome-Konfiguration für eine neue Empfängerplatine. Platine,
Gerätename, Empfangsmodus, Umfang der Diagnose und Sprache des Logs wählen, dann
**Erzeugen**. Das Ergebnis in ESPHome in Home Assistant kopieren (oder
herunterladen), prüfen und installieren.

- **In ESPHome speichern** (Option `esp_yaml_save_enabled`, standardmäßig aus;
  hervorgehobener Block in den Einstellungen): Das Add-on legt die Datei im Ordner
  `esphome` von Home Assistant an, die Platine erscheint in ESPHome und es bleibt
  nur **Install**. Eine vorhandene Datei wird nie geändert oder gelöscht: Ist der
  Name vergeben, schlägt es einen freien vor. Danach nennt es die Einträge, die in
  `secrets.yaml` fehlen; es liest nur ihre Namen. Nicht für den Funkteil allein (Eigenbau ohne Platine aus der Liste) und
  nicht unter Docker.
  Ohne Ordner `esphome` in Home Assistant (ESPHome auf einem anderen Rechner oder
  gar nicht vorhanden) wird Speichern nicht angeboten; nutze **Kopieren** oder
  **Herunterladen**.
- Platinen und alle erlaubten Werte stammen aus der Komponente selbst, aus der
  im Tab genannten Version; das erzeugte YAML ist an diese Version gebunden.
- WLAN und MQTT bleiben `!secret`-Einträge; der Tab nennt die Namen, die deine
  ESPHome-`secrets.yaml` braucht.
- „Neustartgrund, Laufzeit und freien Speicher hinzufügen“ (standardmäßig an)
  fügt ESPHome-Entitäten `debug` und `uptime` hinzu.
- **Frequenz (MHz)**: leer lassen für den Standard des Modus (868,95, S1
  868,30). Nur für einen Zähler ausfüllen, der neben dem üblichen Kanal sendet;
  `868,35` und `868.35` funktionieren beide und werden als `frequency: 868.35`
  geschrieben. Eine so eingestellte Platine hört die üblichen Zähler auf 868,95
  nicht mehr, nimm dafür am besten eine zweite Platine.
- **Lange Telegramme (`long_gfsk_packets`)**, nur für SX1262-Platinen: nur für
  Zähler einschalten, die mehr als ~150 Byte senden, z. B. ein dreiphasiger
  Stromzähler. Leer behält den Wert der Vorlage.
- Deine Platine ist nicht unter den fertigen Sets? Der letzte Eintrag der Liste,
  **Andere ESP32-Platine + Funkmodul**, ist für jeden ESP32 mit angeschlossenem
  Funkmodul. Unter **Deine ESP32-Platine** einen Teil des Namens
  eingeben und aus der Liste von ESPHome wählen (über 500 Platinen mit ESP32, S2,
  S3, C3, C5 oder C6), die Pins des Funkmoduls eintragen, und es entsteht eine
  vollständige Konfiguration, die sich auch in ESPHome speichern lässt. Die Liste
  kennt keine Funk-Pins, und die Platinen wurden mit diesem Empfänger nicht
  getestet, also zuerst **Validate** drücken. Die Liste wird wöchentlich
  abgeglichen; neue Platinen kommen mit einem Add-on-Update.
  Die Konfiguration hat eine Schaltfläche **Restart** für Home Assistant.
- Platine nicht in der Liste oder schon eine Konfiguration vorhanden? Feld leer
  lassen, dann entsteht nur der Funkteil (MQTT, Zeit, SPI und `wmbus_radio`) zum
  Einfügen am Ende dieses YAML.
- **Pin-Prüfung**: ⛔ ein Pin, der nicht gehen kann (gibt es nicht, vom
  Flash-Speicher belegt, nur Eingang, wo das Funkmodul einen Ausgang braucht),
  ⚠️ einer, der gehen kann, aber Vorsicht braucht (beim Start gelesen, USB,
  Flashen, Zusatzspeicher). Sie blockiert nichts und weiß nicht, wie die Drähte
  liegen. Ohne Platine den **ESP32-Typ** wählen.

### Tab Platinen (früher Diagnose)

Oben eine Kachel je Platine mit den Einstellungen, die die Platine vom Add-on
ändern lässt: derzeit der Empfangsmodus (T1, C1, beide, S1). Ein Klick sendet
ihn an die Platine, die ihn im Flash speichert und neu startet (etwa 10 s).
Eine Platine ohne `<platine>/diag/settings` zeigt eine ausgegraute Kachel mit
dem Grund. Darunter die Diagnose wie bisher.

**Platine entfernen.** Eine Platine, die seit 10 Minuten schweigt, bekommt den
Knopf **Platine entfernen**, etwa nach einem Austausch oder einer Umbenennung.
Bisher kam sie nach jedem Neustart wieder, weil der MQTT-Broker ihre letzten
Nachrichten speichert. Der Knopf löscht diese Nachrichten und die Entitäten der
Platine in Home Assistant; Zähler und andere Platinen bleiben. Sendet die
Platine wieder, erscheint sie von selbst.
Bis dahin zeigt die Kachel, wann die Platine zuletzt gehört wurde, und ihre
letzten bekannten Einstellungen, ohne Knöpfe: Niemand nimmt eine Änderung an.

**Weitere Einstellungen.** Mit aktueller Firmware schaltet die Kachel auch die
Diagnose der Platine (`diagnostic_mode`), die Signalstärke je Zähler
(`publish_rssi`) und je nach Chip die RX-Verstärkung und lange Frames (SX1262)
oder die volle Funkumgebung (SX1276), jeweils mit einem Satz, was sie bewirkt.
Das geht auch bei ausgeschalteter Diagnose.

**Kontrollleuchten.** Unter den Platinenkacheln vier Leuchten je Platine, jede
mit dem Gedächtnis der letzten 24 Stunden: **Lebt** (Puls der Platine alle 60 s
und Neustarts; ein Neustart pro Tag ist normal), **Funk** (Interrupts vom
Funkchip; lange keine bei laufender Platine heißt Funk taub), **Hält mit**
(FIFO-Überläufe und abgeschnittene Frames, verloren, weil der Empfänger nicht
mitkam) und **Empfang** (verworfene Frames und ungültige 3-aus-6-Symbole im
Vergleich zu früheren Tagen der Platine). Grün ist normal, gelb schlechter als
üblich, rot ein Ereignis innerhalb des Tages, grau keine Daten (die Platine
sendet keine Diagnose-Zusammenfassung, `diagnostic_mode` aus). Zahlen stehen nur
neben gelben oder roten Leuchten, Details beim Überfahren mit der Maus. Bei einer
Platine auf S1 ist eine Stunde ohne Frame normal und macht keine Leuchte rot. Das
Panel zeigt dieselben Leuchten als vier Punkte neben dem Platinennamen. Je
Platine und Stunde 7 Tage lang in `/data/board_lights_hours.json`; nur Anzeige.

#### Diagnose-Tab

Eine Tabelle je Platine: Frames, Zähler, fehlende Ereignisse, Neustarts der
letzten 24 Stunden und Zeit seit dem letzten Frame, dazu ein Status je Platine.
Darunter je eine Karte mit Details und einer Klartext-Notiz zu jeder Warnung.

Zwei Dinge, für die das gebaut ist. **Sequenzlücken** belegen, dass ein Ereignis
zwischen ESP und Add-on verloren ging - nicht aber, ob Funk, MQTT, Netzwerk oder
Abonnent schuld war. Und **stille Neustarts**: ein Neustart setzt die Zähler
zurück und löscht damit seinen eigenen Beleg. Liegen die Neustarts etwa 15
Minuten auseinander, benennt der Tab die wahrscheinliche Ursache - ESPHomes
Standard `api.reboot_timeout`, der die Platine neu startet, sobald kein
Native-API-Client verbunden ist. Ein reiner MQTT-Empfänger hat nie einen.

Die Seite braucht Firmware, die das `rx`-Metadaten-Topic sendet; ältere Platinen
erscheinen schlicht nicht.

Stempelt die Firmware die Frames zusätzlich mit ihrer Empfangszeit, zeigt die
Karte eine **ESP-Uhr**-Zeile: ob die Uhr der Platine gesetzt ist und wie weit
ihre Empfangszeit von der des Add-ons abweicht.

Wenn die Firmware zusätzlich einen retained `<diag>/config`-Snapshot sendet,
bekommt die Karte einen Abschnitt **Konfiguration** mit jeder wirksamen
Einstellung und ihrer Markierung - `default`, `CHANGED` oder `set` - so sieht
der Leser, womit die Platine wirklich gestartet ist, ohne nach der YAML zu
fragen. Ältere Firmware lässt den Abschnitt einfach weg.

### Export der ESP-Empfangsnachweise (`esp_rx_api_enabled`, standardmäßig aus)

Firmware, die strukturierte Empfangsmetadaten auf `wmbus/<Platine>/rx`
veröffentlicht, erlaubt dem Add-on, **tatsächliche Empfänge pro Zähler und pro
Platine** zu zählen, statt sich auf Prozentwerte zu verlassen, die jede Platine
über sich selbst berechnet hat. Diese Prozentwerte waren zwischen Platinen nicht
vergleichbar: Wer nur jede zweite Sendung hört, errechnet auch ein doppelt so
langes Mittelintervall und zeigt trotzdem 100 %.

Die Option **`esp_rx_api_enabled` ist standardmäßig aus** und ändert nichts an der
Erfassung oder an der normalen Oberfläche. Eingeschaltet bewirkt sie zweierlei:

- `GET /api/esp-rx` über die authentifizierte Ingress-WebUI — Empfangsübersicht,
  Sequenzkontinuität je Platine und begrenzte Historie, mit `limit` (1–10000),
  `since` und `until` (UTC-Epoche, `until` exklusiv);
- eine Schaltfläche **Download RX history** auf der Seite Empfangen / Suche, die
  dieselben freigegebenen Daten unter einem UTC-Zeitstempel-Dateinamen speichert:
  die letzten 2-48 Stunden (`hours`), soweit die Historie reicht, oder alles. Die
  Datei wird stückweise gesendet, ihre Größe belastet den Speicher also nicht.

`esp_rx_history_hours` (0, 12, 24, 48 oder 72, Standard 0) legt die Länge der
Historie fest. Bei 0 sind es die letzten 90-100 Tausend Frames, mit mehreren
Platinen also nur wenige Stunden; die anderen Werte behalten so viele Stunden
unabhängig von der Zahl der Platinen, bis zu einem Viertel mehr vor jedem Kürzen
(die Datei ist auf 1 GB begrenzt, 1 GB Speicherplatz bleibt frei, mindestens 32 MB
der neuesten Frames bleiben aber erhalten). Mit sechs Platinen belegen
48 Stunden etwa 180 MB, kurz vor dem Kürzen bis etwa 220 MB (gemessen). Die längere Historie wird auf einer
SD-Karte oder eMMC, unter 2 GB RAM und unter 2 GB freiem Speicherplatz abgelehnt; das
Add-on bleibt dann beim Standard und nennt den Grund in den Einstellungen. Die
Historie wird nicht in Home-Assistant-Backups aufgenommen.

Der Export liefert **nie** RAW-Telegramme, AES-Schlüssel oder MQTT-Zugangsdaten und
ist nur lesend: Herunterladen kürzt die Historie nicht, setzt keine Zähler zurück
und startet nichts neu. Ist die Option aus, antwortet der Endpunkt mit HTTP 404.

Sequenzlücken belegen, dass irgendwo zwischen ESP und Abonnent ein Ereignis
verloren ging. Sie sagen für sich genommen **nicht**, ob Funk, MQTT, Netzwerk oder
Abonnent die Ursache war.

### Qundis-Walk-by-Block (`qds_walkby_enabled`, standardmäßig aus)

Qundis-Zähler packen ihre gesamte Walk-by-Nutzlast in einen einzigen
Herstellerdatensatz (`0DFF5F`, 53 Bytes) in CI=0x78-Telegrammen. Seit der
Generation 2026 ist dieser Datensatz **innerhalb des Datensatzes** verschlüsselt,
nicht auf der wM-Bus-Ebene: Solche Telegramme haben keinen TPL-Header, wM-Bus
meldet sie also zu Recht als unverschlüsselt, und nichts kennzeichnet sie als
schlüsselpflichtig.

Ohne diese Option gehen zwei Dinge schief; die Option behebt beide:

- **Zufällige Werte mit `status: OK`.** Der Dekoder erkennt einen
  Walk-by-Datensatz an einem einzigen Byte, das zufälliger verschlüsselter Inhalt
  in einem von 256 Telegrammen trifft — also etwa alle acht Stunden pro Zähler.
  Dann liest er die verschlüsselten Bytes als Zahl. Bei einem Zähler mit 1,387 m³
  ergibt das `15430.611` und verfälscht unbemerkt die Langzeitstatistik von Home
  Assistant. Mit eingeschalteter Option wird ein nicht überprüfbarer Datensatz
  mit geändertem Schlüssel an den Dekoder gegeben, sodass kein Treiber darauf
  passt: Der Messwert entfällt, die Zähleruhr wird weiterhin aktualisiert.
- **Gar keine Werte, ohne Erklärung.** Ist der AES-Schlüssel des Zählers
  konfiguriert, entschlüsselt das Add-on den Block selbst und übergibt dem
  Dekoder einen lesbaren Datensatz. Ist er es nicht, sagt das Log genau das —
  zusammen mit Version, Typ und CI des Zählers sowie den gefundenen Datensätzen.

**Gemeint ist der gewöhnliche AES-Schlüssel des Zählers** — derselbe, den seine
regulären Telegramme (CI=0x7A) bereits verwenden. Es gibt kein separates
Walk-by-Geheimnis: Wenn sich die regulären Telegramme dieses Zählers
entschlüsseln lassen, ist es genau dieser Schlüssel. Ein falscher Schlüssel wird
als solcher gemeldet und liefert niemals einen Ersatzwert.

Bei ausgeschalteter Option ist die Dekodierung Byte für Byte wie zuvor; eine
Installation ohne Qundis-Zähler ist also nicht betroffen. Siehe
`docs/ARCHITECTURE.md` §3.5.

### Drahtgebundener M-Bus (serieller Bus, standardmäßig aus)

Wärme- und Wasserzähler laufen oft über Kabel statt Funk: ein M-Bus-Master-Konverter
sitzt an einem Zweidrahtbus und meldet sich am Rechner als serielle Schnittstelle
(USB, RS-232 oder RS-485). Das Add-on kann einen solchen Bus selbst abfragen.

Alles Nachgelagerte bleibt wie beim Funk — dieselben Treiber, Einheiten, Discovery,
berechnete und konstante Felder. Nur der Transport unterscheidet sich: Zähler werden
abgefragt statt mitgehört und adressiert statt erkannt.

Nach der ersten gültigen Antwort erscheint ein kabelgebundener Zähler auch unter
**PANEL** und **ZÄHLER**. Die Quellspalte zeigt `M-Bus · <Bus-Alias>` statt ESP-,
Funkband- und Empfangskennzeichen, und das Dashboard ergänzt den tatsächlichen
kabelgebundenen Pfad `Zähler → serieller Master → abfragendes wmbusmeters → MQTT + HA`.
Dieser Pfad gilt erst nach einem vom Runtime akzeptierten Telegramm als aktiv, nicht
schon durch das Einschalten der Engine.

**Zwei Schalter, beide standardmäßig aus.** `mbus_tab_visible` zeigt nur den Tab,
`mbus_enabled` startet die Engine. Sind beide aus, ändert sich für Sie nichts.

| Option | Bedeutung |
|---|---|
| `mbus_device` | serielle Schnittstelle; bevorzugt ein `/dev/serial/by-id/…`-Pfad |
| `mbus_bus_alias` | Busname in der Zählerkonfiguration (`MAIN`) |
| `mbus_baudrate` | 300–9600, meist 2400 |
| `mbus_poll_interval` | Standardintervall für jeden Zähler ohne eigenes |
| `mbus_donotprobe_all` | eingeschaltet lassen — siehe Warnung unten |
| `mbus_device_serial` | wird beim Auswählen eines Ports automatisch gefüllt; erkennt, dass ein `/dev`-Knoten inzwischen zu anderer Hardware gehört, statt ihn stillschweigend abzufragen |
| `mbus_loglevel` | `normal`, `verbose`, `debug` — nur für die Bus-Instanz, unabhängig vom Haupt-Loglevel |
| `mbus_logtelegrams` | protokolliert jeden mit dem Bus ausgetauschten Frame; nützlich, wenn ein Zähler schweigt, sonst geschwätzig |
| `mbus_ignoreduplicates` | verwirft wiederholte identische Telegramme vor dem Dekodieren |
| `mbus_meters[]` | `id`, `address` (`p0`..`p250` oder 8 Hex), `type`, `key`, `poll_interval`, `exclude_fields` |

**Das Add-on scannt bewusst niemals Ports.** Sondieren heißt Senden, und auf einem
typischen Home-Assistant-Rechner ist eine der seriellen Schnittstellen ein
Zigbee-Koordinator. Der Decoder kann einen korrekten Konverter ohnehin nicht
bestätigen — er öffnet das Gerät und meldet Erfolg — deshalb wählen Sie den Port.

Den ausgewählten Bus können Sie anschließend ausdrücklich prüfen: **Prüfen, ob der
Bus lebt** sendet genau einen Test-Broadcast, **Primäradressen scannen** durchläuft nur
den gewählten Bereich (`p0`–`p250`) und durchläuft ihn mit einem Klick in begrenzten
Blöcken, mit Fortschrittsanzeige und jederzeit stoppbar. Je Zeile zeigt er sowohl
die Adressbestätigung als auch die Diagnose der Datenantwort; **Einmal abfragen**
fragt eine konfigurierte Primäradresse ab. Während die reguläre Abfrage läuft, werden
alle drei Aktionen abgewiesen, weil M-Bus nur einen Master hat. **„Einmal abfragen“
dient nur zur Diagnose:** Die Rohantwort wird angezeigt, aber nicht dekodiert, an
MQTT/Home Assistant veröffentlicht oder zur Pipeline hinzugefügt. Für den normalen
Betrieb speichern Sie einen Zähler, aktivieren die Engine und klicken auf
**Anwenden** — die Abfrage-Engine lädt binnen Sekunden neu, ein Neustart des
Add-ons ist nicht nötig. Die Ausgabe dieser regulären Engine bleibt in der
schreibgeschützten **Bus-Konsole** sichtbar; beliebige Bytes lassen sich dort nicht
senden.

Das Feld **Treiber** in der Zählertabelle ist eine Liste aller im aktuellen Image
enthaltenen Treiber; **Anderer…** am Ende macht daraus ein Textfeld für einen
Treiber, den die Liste nicht enthält. **Zähler speichern** lehnt eine Liste ab, in
der ein Name oder eine Adresse doppelt vorkommt: ein Name ist für den Decoder ein
Zähler, eine Adresse ein Zähler am Bus. `auto` kann einen
Zähler erkennen, wählt aber nicht für jede kabelgebundene Antwort garantiert einen
nützlichen Treiber; liefert die automatische Dekodierung keinen Wert, verwenden Sie
den in der Zählerdokumentation genannten Treiber.
**Treiber erkennen** führt eine Diagnoseabfrage aus und übergibt den empfangenen
Rahmen an den Analysator des mitgelieferten `wmbusmeters`. Ein Vorschlag füllt das
Feld, wird aber nie automatisch gespeichert: Prüfen Sie ihn und klicken Sie auf
**Zähler speichern**. Kann der Analysator keinen verlässlichen Vorschlag machen,
meldet die Oberfläche dies ausdrücklich, statt zu raten.
Pipeline leitet die angezeigte Einheit aus dem tatsächlichen Namen des dekodierten
Feldes ab (zum Beispiel `_c` → `°C`, `_rh` → `RH%`), auch bei Treibern ohne
kumulativen Zählerstand, die den allgemeinen numerischen Fallback verwenden.

**Felder** funktioniert auch für einen kabelgebundenen Zähler. Es listet jedes
Feld des zuletzt dekodierten Telegramms auf und lässt Sie die abwählen, die keine
Home-Assistant-Entität bekommen sollen — mit denselben `exclude_fields`-Mustern
wie der Funkweg.

**Unter Docker** binden Sie den Konverter explizit ein:
`devices: ["/dev/serial/by-id/usb-…:/dev/ttyUSB0"]`. Niemals `/dev:/dev`, niemals
`privileged`.

**Die Registerkarte sagt, warum nichts ankommt.** Am Bus sehen eine falsche Adresse,
ein toter Zähler, ein Konverter, der die Leitung nicht speist, und ein Zähler mit
einem anderen Protokoll von außen gleich aus: Es entstehen keine Entitäten. Die
Bus-Status-Karte benennt den Fall — pro Zähler, samt dem Zeitpunkt der jeweils
letzten Antwort:

- *Ein Teil der Zähler antwortet* — der Bus arbeitet, aber ein Teil der
  konfigurierten Zähler schweigt; jeder davon ist mit *keine Antwort seit …*
  markiert, die übrigen zeigen ihre letzte Antwort. Der Adressscan (Abfrage aus)
  zeigt, ob ein schweigender fremde oder beschädigte Rahmen sendet.
- *Keine Antwort* — der Port ist offen, der adressierte Zähler schweigt. Adresse,
  Verkabelung oder ein Konverter, der den Bus nicht speist.
- *Beschädigte Telegramme* — Prüfsummenfehler, meist zwei Zähler auf derselben
  Primäradresse. Ein Zähler, der mit zwei verschiedenen IDs antwortet, wird eigens
  markiert: Der Decoder meldet keinen Konflikt, er gibt einfach beides aus, und Sie
  bekämen sonst aus einem Eintrag ein zweites Gerät in Home Assistant.
- *Das ist kein M-Bus-Verkehr* — es fließen Bytes, aber keines hat die Form eines
  M-Bus-Telegramms. Typische Stromzähler des Versorgers mit optischer Schnittstelle
  oder RS-485 sprechen DLMS/COSEM (IEC 62056), andere Modbus RTU/TCP. Dieses Add-on
  dekodiert keines dieser Protokolle. Ein echter EN-13757-M-Bus-Stromzähler kann
  dennoch funktionieren, wenn wmbusmeters einen passenden Treiber besitzt. Ein
  RS-485-Anschluss allein bedeutet nicht M-Bus.
- *An diesem Port hängt ein anderes Gerät* — der Port zeigt jetzt auf andere Hardware
  als die ausgewählte, deshalb wird die Abfrage verweigert, statt in den
  Zigbee-Koordinator zu funken.

**Nicht an einem echten Bus verifiziert.** Das Protokoll wurde gegen einen Simulator
getestet, nicht gegen echte Zähler — der Autor besitzt keine drahtgebundene
M-Bus-Hardware. Funktioniert etwas nicht, melden Sie ein Issue; nur so lässt es sich
beheben.

Die Ansicht **ÜBER DAS PROJEKT** dokumentiert beide tatsächlichen Datenpfade und
zeigt den Hinweis zur KI-Unterstützung. Die Repository-Fassung steht in
[NOTICE.md](../NOTICE.md).

### Tauron-/KPL-Stromzähler (Polen)

Diese Zähler (Herstellerkennung `KPL`, z. B. Sanxing S34U28) setzen ein
nicht standardkonformes Präfix dorthin, wo der wM-Bus-Standard die Bytes vorsieht,
die eine gelungene Entschlüsselung bestätigen. wmbusmeters behandelt das seit 3.1
selbst, mit seinem Treiber **`sanxing`**, den auch die automatische Erkennung wählt.

Konfiguriere einen solchen Zähler mit dem Treiber **`sanxing`** oder **`auto`**.

Als **`amiplus`** konfiguriert (so stand es in dieser Anleitung bis Add-on 1.6.8,
als ein lokaler Workaround diesen Treiber die Zähler annehmen ließ): Beim ersten
Mal, wenn wmbusmeters den Zähler ablehnt, schreibt das Add-on ihn fortan mit
`sanxing` und lädt den Decoder neu - eine Zeile im Log sagt das. Deine
Konfiguration bleibt unverändert. Felder und Werte sind dieselben (geprüft an den
Datensätzen eines echten Zählers), `sanxing` ergänzt
`absolute_max_power_consumption_kw` und `fabrication_no`; die Entitäten und ihre
Historie bleiben, da sie an Zählernummer und Feldnamen hängen.

## 9. Sprache der Oberfläche

5 Sprachen (en/pl/de/cs/sk). Auswahl: `?lang=de` in der URL → Cookie `wmbus_lang`
→ `Accept-Language`-Header → Default `en`. Umschalter oben rechts.

---

## 10. Fehlerbehebung

### „Telegramme erreichen den Broker, aber keine Entitäten in HA"

Starten Sie den **Discovery Doctor** (Ansicht EINSTELLUNGEN): eine
Ein-Klick-Checkliste zeigt den aktuellen MQTT-Status der Bridge, die Discovery-
Einstellungen und die Anzahl retained Sensor-Configs je konfiguriertem Zähler,
einschließlich eines Beispiel-Payloads. Eine empfangene HA-Birth-Meldung ist ein
positiver Nachweis für Broker und Präfix; ihr Fehlen ist nicht beweiskräftig,
weil sie nicht immer retained ist. Die optionale Canary-Prüfung über die HA Core
API liefert den stärkeren Nachweis. Der Dialog enthält auch **Re-Discovery
erzwingen**.

### „Verschleißt das Add-on meine SD-Karte oder bremst es meine Festplatte?"

Das Add-on schreibt seine Statusdateien (Kandidaten, Empfang pro Board, Zähler)
alle paar Sekunden neu. Seit 1.5.78 liegen sie im RAM (`/tmp` ist im Add-on ein
tmpfs) und werden als eine Datei nach `/data/runtime_state.tar` gesichert: jede
Minute auf einer SSD oder NVMe, alle zehn Minuten auf einer HDD, eMMC oder
SD-Karte und beim Stoppen des Add-ons; beim Start werden sie daraus
wiederhergestellt. Nach einem Stromausfall können die Statistiken der letzten
Minuten fehlen; Zähler, Schlüssel und Optionen sind nicht betroffen. Das
erkannte Speichermedium zeigt die WebUI: Panel → **wmbusmeters** →
**Datenspeicher** (in einer virtuellen Maschine meldet die virtuelle Platte,
was der Hypervisor vorgibt).

### „Ich möchte neu anfangen — alle Zähler entfernen"

In der Ansicht EINSTELLUNGEN entfernt **Add-on zurücksetzen** ALLE
konfigurierten Zähler, löscht ihre Home-Assistant-Entitäten (es werden leere
retained Discovery-Configs veröffentlicht, sodass die Entitäten verschwinden)
und setzt den Laufzeitzustand zurück (Kandidaten, Ignorierliste, Statistiken).
Das Add-on kehrt in den Zustand nach der Installation zurück. Die Aktion ist
unumkehrbar und fragt vorher nach Bestätigung.

### „Ich möchte Optionen direkt in der WebUI ändern"

Das Formular **Konfiguration** wird für skalare Optionen aus dem Add-on-Schema
erzeugt; Zähler werden separat unter EMPFANG verwaltet. Im HA-Add-on-Modus
speichert es über die Supervisor API, in Standalone-Docker direkt nach
`/config/options.json`. Das MQTT-Passwort ist nur schreibbar; leer lassen behält
den aktuellen Wert. Kernoptionen wirken erst nach einem vollständigen Add-on-
oder Container-Neustart.

### „Mein Zähler verschlüsselt seine Telegramme — was nun?"

Wenn LISTEN Verschlüsselung ausdrücklich meldet, zeigt der Kandidat das Badge
**AES req.**. Ohne den individuellen 128-Bit-AES-Schlüssel (32 Hex-Zeichen)
kann seine Payload nicht dekodiert werden. Woher der
Schlüssel kommt: **Hausverwaltung / Genossenschaft**, der **Versorger**, der
den Zähler abrechnet, oder der **Installateur**. Sie können den Zähler ohne
Schlüssel hinzufügen und ihn später über den **Treiber…**-Button nachtragen.
Wenn `wmbusmeters` eine erkannte Warnung zu einem fehlenden oder ungültigen
Schlüssel ausgibt, speichert die Bridge sie und zeigt den entsprechenden roten
Status. Nach der Korrektur lädt die Pipeline neu und wartet auf das nächste
Telegramm.

### „Ich sehe keine Telegramme" (RAW count = 0)
1. Veröffentlicht der Empfänger auf `wmbus/<irgendetwas>/telegram`? Test: `mosquitto_sub -h <broker> -t 'wmbus/#' -v`.
2. Prüfe die tatsächlichen Startzeilen: `MQTT: <host>:<port> topic=<raw_topic>` und `MQTT broker ready`.
3. Bei `filter_hex_only: true` werden Nicht-HEX-Payloads und Payloads mit ungerader Länge vor dem RAW-Zähler still verworfen. Sendet der ESP base64/JSON, ändere das Senderformat oder deaktiviere den Filter bewusst.
4. Ist der Broker erreichbar? Verbindungsfehler prüfen (`mqtt_mode`).

### „Ich habe einen Zähler hinzugefügt, er erscheint aber nicht unter ZÄHLER"
Er erscheint erst **nach dem nächsten Telegramm** für diese ID (einige Sekunden bis
wenige Minuten). Wenn nicht — `meter_id`, Treiber, AES-Schlüssel und Logs prüfen.

### „Ein Treiber fehlt im Zählerformular"
Das aktuelle Schema speichert `type` als freien String und verwendet kein festes
Treiber-Enum. Der WebUI-Katalog wird aus den eingebauten und XMQ-Treibern des
festgelegten `wmbusmeters`-Builds erzeugt; der Image-Build schlägt fehl, wenn der
eingebaute Treiber `izar` fehlt. Prüfe die aktiven Optionen und wähle den Treiber
erneut aus diesem Katalog.

### „Der Status zeigt «still», nicht rotes «offline»"
Das ist beabsichtigt (Honest-Witness): ein Zähler ist passiv, längere Stille ist
also mehrdeutig (Nacht/Abwesenheit/Batterie) — wir zeigen einen neutralen Zustand,
keinen Fehlalarm. Die Schwelle ergibt sich aus dem **Rhythmus** jedes Zählers, nicht
aus festen 15/60 Min.

### „Der Wert wächst nur, er ist nicht momentan"
Der angezeigte Hauptwert ist der **Zählerstand** (`total_m3`,
`total_energy_consumption_kwh`). Enthält das Decoder-JSON `total_m3`, aber kein
Momentan-Durchfluss-Feld, erzeugt die Bridge keines. Berechne aktuellen/
periodischen Verbrauch in HA mit einem **Utility-Meter**-Helfer (täglich/
monatlich, übersteht Neustarts) oder **Derivative** (m³/h). `total_m3` wird als
`device_class: water` + `state_class: total_increasing` veröffentlicht und fließt so
auch in die HA-Wasser-/Energie-Statistik.

### „Mein Zähler ist verschlüsselt — woher den AES-Schlüssel?"
Vom Zähleranbieter (Hausverwaltung / Wasser-/Wärmeversorger), einem Aufkleber oder
der Zählerdokumentation. Ohne Schlüssel lassen sich verschlüsselte Telegramme nicht dekodieren.

### „Zähler hinzufügen hat nichts getan" (Docker)
Das `./config/`-Verzeichnis muss **schreibbar** sein (nicht `:ro`). Nach dem
Hinzufügen sollte das Log das Schreiben in `options.json` bestätigen. Notfalls
`docker restart <container>`.

---

## 11. Wie es unter der Haube funktioniert

**Warum wird auf dem Server dekodiert und nicht auf dem ESP?** Projekte, die
den Decoder in die ESP-Firmware einbetten, stoßen immer wieder auf dieselben
Problemklassen: Jedes neue Zählermodell erfordert ein Firmware-Update, jedes
ESPHome-/Toolchain-Release kann den Build des eingebetteten Decoders brechen,
und am Ende bleibt die gesamte Geräteflotte auf einer alten ESPHome-Version
gepinnt, nur damit eine Komponente weiter kompiliert. Hier trägt der ESP gar
keinen Decoder, daher:

- einen Zähler hinzufügen oder ändern = eine WebUI-Änderung — **nie ein Reflash**;
- ESPHome-Updates können das Dekodieren nicht brechen — auf dem Chip gibt es
  keinen Decoder, der brechen könnte;
- AES-Schlüssel bleiben auf dem Server — der ESP sieht nie Schlüsselmaterial;
- die Firmware ist für alle identisch und wächst nicht mit der Zahl der Zähler.

Der ehrliche Preis: Es braucht einen dauerhaft laufenden Host und einen
MQTT-Broker — was eine Home-Assistant-Installation ohnehin schon hat. Die
vollständige Begründung samt Tabelle der Fehlerklassen steht in
[`ARCHITECTURE.md`](ARCHITECTURE.md#why-decode-centrally).

Die Integrationsgrenze zu `wmbusmeters`, der Telegrammfluss, das Prozessmodell,
Runtime-Dateien, Soft-Reload, der ESP-Vertrag und der Dashboard-Status stehen in
**[`ARCHITECTURE.md`](ARCHITECTURE.md)**. Build, CI, Decoder-Upgrades und die
Grenze zwischen den Dev- und Stable-Repositories stehen in
**[`DEVELOPMENT.md`](DEVELOPMENT.md)**.

---

## 12. Lizenz und Upstream

**GNU GPL-3.0.** Dieses Projekt enthält und modifiziert Code aus
`wmbusmeters-ha-addon` (GPL-3.0); das Ganze — inkl. `webui.py`, `i18n.py`, dem neu
geschriebenen `bridge.sh` — wird unter GPL-3.0 verteilt.

- **wmbusmeters** — https://github.com/wmbusmeters/wmbusmeters (Fredrik Öhrström, GPL-3.0)
- **wmbusmeters-ha-addon** — https://github.com/wmbusmeters/wmbusmeters-ha-addon (GPL-3.0)

Ein von **Kustonium** entwickelter Fork: MQTT-Eingang statt lokalem Dongle, eine
WebUI in 5 Sprachen, LISTEN/ADD, Wertfilterung und Treibervergleich.

Dank an **[pelik911](https://github.com/pelik911)** für Telegramme von sieben Heizkostenverteilern B METERS Hydroclima aus mehr als einem Tag und die dazu notierten Displaywerte. Ohne sie könnte das Add-on dieses Modell nicht lesen ([Diskussion](https://github.com/Kustonium/homeassistant-wmbus-mqtt-bridge/discussions/180)).

---

Fragen / Fehler → [GitHub Issues](https://github.com/Kustonium/homeassistant-wmbus-mqtt-bridge/issues).
