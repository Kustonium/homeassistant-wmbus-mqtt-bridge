> 🌐 [EN](README.en.md) | [**PL**](README.pl.md) | [DE](README.de.md) | [CS](README.cs.md) | [SK](README.sk.md)

# wMBus MQTT Bridge — dokumentacja użytkownika (PL)

> Przewodnik dla użytkownika: instalacja, dodawanie liczników, czytanie panelu,
> rozwiązywanie problemów. **Jak to działa w środku** (architektura, pliki
> runtime, soft-reload, kontrakt diagnostyki ESP) opisuje
> [`ARCHITECTURE.md`](ARCHITECTURE.md).

---

## Spis treści

1. [Co to robi](#1-co-to-robi)
2. [Wymagania](#2-wymagania)
3. [Szybki start — Home Assistant](#3-szybki-start--home-assistant)
4. [Szybki start — Docker standalone](#4-szybki-start--docker-standalone)
5. [WebUI — co widzisz](#5-webui--co-widzisz)
6. [Typowy workflow: od pustki do działającego licznika](#6-typowy-workflow-od-pustki-do-działającego-licznika)
7. [Filtr wartości — gdy słychać za dużo cudzych liczników](#7-filtr-wartości--gdy-słychać-za-dużo-cudzych-liczników)
8. [Opcje konfiguracji](#8-opcje-konfiguracji)
9. [Język interfejsu](#9-język-interfejsu)
10. [Rozwiązywanie problemów](#10-rozwiązywanie-problemów)
11. [Jak to działa głębiej](#11-jak-to-działa-głębiej)
12. [Licencja i projekty bazowe](#12-licencja-i-projekty-bazowe)

---

## 1. Co to robi

> **W jednym zdaniu:** dekoduje telegramy Wireless M-Bus (wodomierze, liczniki
> ciepła, prądu) **bez lokalnego dongla USB** — surowe ramki HEX dostarcza Ci
> dowolny zewnętrzny odbiornik (ESP32, gateway) przez MQTT.

- **Ty** masz odbiornik radiowy tam, gdzie jest zasięg (np. ESP32 z anteną).
- **Odbiornik** publikuje surowe ramki HEX do MQTT (`wmbus/<device>/telegram`).
- **Ten add-on** podpina się do brokera, dokarmia `wmbusmeters`, dekoduje i
  publikuje wynik z powrotem do MQTT + **Home Assistant Discovery**.

Efekt: **Twoje liczniki pojawiają się jako sensory w HA, bez żadnego sprzętu
radiowego po stronie HA.**

```mermaid
flowchart LR
  ESP["🛰️ ESP32 / gateway<br/>CC1101 · SX1276 · SX1262"] -->|"HEX → wmbus/+/telegram"| BROKER["📡 Broker MQTT"]
  BROKER -->|"subscribe"| ADDON["🧩 Ten add-on<br/>wmbusmeters + dashboard"]
  ADDON -->|"JSON + Discovery"| BROKER
  BROKER -.->|"sensory"| HA["🏠 Home Assistant"]
```

> 🤝 Typowo używany z firmware **[esphome-wmbus-bridge-rawonly](https://github.com/Kustonium/esphome-wmbus-bridge-rawonly)**
> (ESP32 + CC1101/SX1276/SX1262, publikuje RAW HEX). Oba projekty są niezależne —
> add-on przyjmuje hex z dowolnego źródła publikującego na `raw_topic`.

> 🌉 **Całościowo ESP (odbiornik radiowy) i ten add-on (dekoder) tworzą
> rozproszony _gateway wM-Bus → Home Assistant_** — radio stoi tam, gdzie jest
> zasięg, a dekodowanie (deszyfracja i zestaw driverów z przypiętego buildu
> `wmbusmeters`) działa na HA. W odróżnieniu od monolitycznych bramek wM-Bus (radio + dekoder w jednym
> pudełku) nie wymaga lokalnego dongla USB i skaluje się przez dostawianie
> tanich węzłów ESP.
>
> **Każdą połowę można też używać samodzielnie i są wymienne:** ESP karmi dowolny backend MQTT (Node-RED, własny skrypt, własny dekoder), a add-on dekoduje hex z dowolnego źródła na `raw_topic` (ten ESP, rtl-wmbus, inny gateway, narzędzie replay) — współpracują, ale żadna nie zależy od drugiej.

---

## 2. Wymagania

- **Broker MQTT** (Mosquitto, EMQX…) osiągalny z HA / z hosta.
- **Odbiornik** publikujący ramki HEX na `wmbus/<device>/telegram`.
- Home Assistant (tryb add-onu) **albo** Docker + compose (standalone).

> ⚠️ Nie instaluj równolegle oficjalnego add-onu `wmbusmeters` — ten projekt ma
> własną instancję i będą się dublować.

> 🧱 **Granica odpowiedzialności.** Projekt dostarcza dwóch klientów MQTT — firmware ESP (radio → MQTT) i ten add-on (MQTT → dekodowanie → HA); jego zakres kończy się na temacie MQTT. **Sam broker — uwierzytelnianie, ACL, TLS, ekspozycja sieciowa oraz ewentualny mostek broker-broker dla instalacji zdalnych/rozproszonych (lokalizacja A → internet → lokalizacja B) — jest odpowiedzialnością operatora.** Zalecane: trzymaj broker w LAN; do dostępu zdalnego użyj tunelu/VPN albo mostka brokera z TLS; nie wystawiaj portu 1883 ani WebUI (8099) wprost do internetu. Uwaga: dla liczników z AES payload pozostaje zaszyfrowany przez licznik end-to-end, niezależnie od transportu brokera.

> ⚠️ **Początkujący? Przeczytaj, zanim cokolwiek wystawisz.** **Nie** przekierowuj na domowym routerze portu brokera (1883) ani Home Assistanta do internetu — wystawiony broker może odczytać i wykorzystać ktokolwiek. Do dostępu z zewnątrz użyj gotowego, bezpiecznego rozwiązania: **Home Assistant Cloud (Nabu Casa)** albo dodatków **Tailscale** / **Cloudflare Tunnel**. Nie masz pewności? Zostaw wszystko w sieci domowej — add-on do działania nie potrzebuje internetu.

---

## 3. Szybki start — Home Assistant

1. **Dodaj repozytorium:** Settings → Add-ons → Add-on Store → ⋮ → Repositories:
   ```
   https://github.com/Kustonium/homeassistant-wmbus-mqtt-bridge
   ```
   Albo jednym kliknięciem: [![Add repository to my Home Assistant](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2FKustonium%2Fhomeassistant-wmbus-mqtt-bridge)
2. **Zainstaluj** „wMBus MQTT Bridge", kliknij **Start** (domyślnie `meters: []`
   → add-on wchodzi w **tryb LISTEN** i tylko nasłuchuje).
3. **Otwórz WebUI** (Info → OPEN WEB UI).
4. Wejdź w **ODBIERANE / SZUKAJ**, znajdź swój licznik wśród wykrytych
   kandydatów i kliknij **Dodaj** (modal: ID, sterownik, nazwa, opcjonalny klucz
   AES oraz wybór publikowanych pól — patrz niżej). Po zapisie pipeline
   przeładowuje się sam (bez restartu kontenera).

Pełny przebieg w [§6](#6-typowy-workflow-od-pustki-do-działającego-licznika).

---

## 4. Szybki start — Docker standalone

Dla wszystkich poza HA (DietPi, Ubuntu, Raspberry Pi OS, NAS…).

```bash
git clone https://github.com/Kustonium/homeassistant-wmbus-mqtt-bridge.git
mkdir -p /home/wmbus
cp -a homeassistant-wmbus-mqtt-bridge/docker/examples/* /home/wmbus/
cd /home/wmbus
docker compose pull
docker compose up -d
docker compose logs -f wmbus
```

Obraz `wmbus` jest wieloarchitekturowy (amd64 + aarch64) — `pull` sam ściąga
wariant pasujący do hosta, bez lokalnej kompilacji.

Konfiguracja w `./config/options.json` (referencja pól w [§8](#8-opcje-konfiguracji)):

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

Po edycji: `docker compose restart wmbus`. WebUI: wystaw port `8099` w
`docker-compose.yml` i otwórz `http://<host-ip>:8099/`.

> 💡 W Dockerze globalny przycisk **Restart** działa, jeśli kontener ma ustawioną
> politykę restartu (przykładowy plik Compose używa `restart: unless-stopped`).
> Bez niej przycisk zatrzyma kontener; uruchom go ponownie poleceniem
> `docker start <container>`.

---

## 5. WebUI — co widzisz

Dostępny w **5 językach** (EN/PL/DE/CS/SK) — przełącznik w prawym górnym rogu.

| Zakładka | Po co |
|---|---|
| **PANEL** | Dashboard: przepływ na żywo od każdej płytki ESP (własny kolor, antena, grubość linii = ramki/min) przez MQTT i wmbusmeters do HA (kliknięcie węzła pokazuje szczegóły) oraz kafelek każdego licznika; najechanie na licznik podświetla płytki, które go słyszą. Każda płytka pokazuje też pasmo, którego słucha (T1, C1, T1+C1, S1). Cztery kropki przy nazwie płytki to jej kontrolki (zakładka Płytki). |
| **LICZNIKI** | Twoje skonfigurowane liczniki: wartość, ostatni telegram, **ODBIÓR**. |
| **ODBIERANE / SZUKAJ** | Wykryci kandydaci + skonfigurowane w eterze; tu dodajesz/usuwasz liczniki i filtrujesz pokazane wartości. |
| **LOGI / LOGI ESP** | Zdarzenia runtime i diagnostyka odbiorników ESP. **Eksport (zanonimizowany)** w nagłówku każdej sekcji pobiera ten log z numerami liczników zamienionymi na 99000001, 99000002, … (także w hex ramek) oraz z zamazanymi kluczami, numerami seryjnymi, adresami IP/MAC i nazwami sieci; przeczytaj go przed udostępnieniem. |
| **ETER** | Jak gęsty jest eter wokół płytek wobec tej samej godziny we wcześniejsze dni tego samego typu. |
| **ANALIZATOR WIDMA** | Przemiata pasmo 868 MHz płytką z `spectrum_scanner: true` (SX1262, LR1121, CC1101): widmo, wodospad, wykryte nadajniki i ich odchyłka od kanału wM-Bus; dla licznika daleko od kanału gotowy YAML, żeby go odbierać. Nieaktywny, dopóki żadna płytka nie ma skanera. |
| **PŁYTKI** | Kafelek każdej płytki z ustawieniami, które pozwala zmieniać z dodatku (tryb nasłuchu, diagnostyka), cztery kontrolki stanu i diagnostyka każdej płytki. |
| **YAML PŁYTKI** | Składa konfigurację ESPHome dla nowej płytki odbiornika z gotowych zestawów komponentu albo dla własnej płytki (składaka): dowolny ESP32 z listy ESPHome z modułem radiowym. |
| **USTAWIENIA / O PROJEKCIE** | Aktywna konfiguracja, info. |

### Kolumna ODBIÓR (co oznaczają znaczki)

Najedź na **ⓘ** przy nagłówku ODBIÓR — masz legendę. W skrócie:

- **status + słupki** — czy licznik dochodzi: *online* / *spóźniony* / **cisza**.
  Próg jest **adaptacyjny** do rytmu danego licznika (jego średniego interwału).
  Długa cisza to stan **neutralny** (szary), nie czerwony alarm — licznik bywa
  cichy nocą/po wyjeździe/przy słabej baterii, więc nie krzyczymy alarmem.
- **📡 ESP** — licznik jest zaznaczony (highlight) na którymś ESP.
  Na liście słyszanych takie liczniki są na samej górze, w osobnej grupie.
- **📶 nazwa N% · liczba** — % odbioru i liczba telegramów **na danym ESP**
  (z opcjonalnej diagnostyki). Przy kilku ESP widać, który odbiornik łapie licznik
  i jak dobrze. Kolor: zielony ≥90 · bursztyn ≥50 · czerwony <50.

> Surowy % i liczba telegramów **nie są** miarą czułości płytek (licznik
> kumulatywny od startu, różne uptime). Realna czułość to **pokrycie** — które
> liczniki dana płytka w ogóle słyszy.

### Dodawanie / usuwanie liczników (ODBIERANE)

- Kandydaci bez AES dekodują się automatycznie — w kolumnie **Wartość** widać
  podgląd na żywo bez konfigurowania.
- **Dodaj** zapisuje licznik do konfiguracji i przeładowuje pipeline.
- **Porównaj** w modalu **Dodaj** lub **Driver…** dekoduje ostatni telegram dwoma
  driverami bez zapisywania zmian. Wybierz driver w polu **Sterownik**, wpisz
  klucz AES jeśli licznik jest szyfrowany i kliknij **Porównaj**. Lewa kolumna to
  driver zapisany albo auto-detekcja `wmbusmeters`, prawa kolumna to driver
  wybrany przez Ciebie. Zielone wiersze oznaczają dodatkowe pola, żółte — inną
  wartość; więcej pól **nie** znaczy automatycznie poprawnie, więc porównaj
  wartości z wyświetlaczem licznika.
- **Zgłoszenie…** używa zapisanego 32-znakowego klucza AES dla tego samego ID,
  jeśli taki klucz istnieje, dzięki czemu `wmbusmeters --analyze` może pokazać
  dane po deszyfracji. Sam klucz nigdy nie trafia do raportu, ale mogą znaleźć
  się w nim odczyty licznika — sprawdź raport przed publicznym wklejeniem.
- **Usuń zaznaczone** — zaznacz checkboxy i usuń kilka naraz (przycisk nad tabelą).

---

## 6. Typowy workflow: od pustki do działającego licznika

```mermaid
flowchart TD
  A["1️⃣ Start, meters=[]"] --> B["tryb LISTEN"]
  B --> C["ESP publikuje HEX<br/>→ kandydat widoczny"]
  C --> D{"Widać kandydata?"}
  D -- "tak (no AES)" --> E["2️⃣ Dodaj"]
  D -- "tak (AES)" --> F["2a. Dodaj + klucz HEX"]
  D -- "nie" --> G["Sprawdź ESP, broker,<br/>raw_topic, filter_hex_only"]
  E --> H["3️⃣ Zapis options.json<br/>+ przeładowanie pipeline"]
  F --> H
  H --> I["4️⃣ Po pierwszym telegramie<br/>licznik = Online na LICZNIKI"]
```

1. **Start** z `meters: []` → tryb LISTEN, w logach `No meters configured -> LISTEN MODE`.
2. **Dodaj** kandydata (bez AES — od razu; z AES — wpisz 32-znakowy klucz HEX).
   W tym samym modalu masz listę wszystkich pól, jakie driver potrafi zwrócić —
   każde z opisem z wmbusmeters i checkboxem. Odznacz to, czego nie chcesz jako
   encji, albo wpisz wzorce w polu **Pola do pominięcia**, np.
   `consumption_at_history_*`. Zostaw puste i publikowane jest wszystko, jak
   dotąd. Później zmienisz to przez **Driver…** przy dodanym liczniku — pamiętaj,
   że odznaczenie pola usuwa jego encję razem z zapisaną historią.
3. Zapis trafia do `options.json`, pipeline DECODE przeładowuje się **bez pełnego
   restartu kontenera**.
4. Po **następnym telegramie** tego licznika pojawia się on jako **Online** na
   LICZNIKI, a HA Discovery tworzy encje dla liczbowych pól zwróconych przez
   `wmbusmeters`, np. `total_m3`. Końcowy `entity_id` nadaje Home Assistant;
   bridge nie ustala go na sztywno.

Zanim przyjdzie pierwszy telegram, dashboard pokazuje sekcję **„czeka na pierwszy
telegram"**. Pełny restart dodatku jest tylko awaryjnym fallbackiem.

**Zmiana nazwy licznika.** Otwórz **Driver…** na skonfigurowanym liczniku i edytuj
pole **Nazwa**. Nazwa to jest to, co Home Assistant pokazuje jako nazwę urządzenia.
Zmiana nazwy jest bezpieczna dla historii: `unique_id` każdej encji powstaje z ID
licznika, a nie z nazwy, więc encje i ich zapisane dane zostają. Home Assistant nie
przelicza istniejącego `entity_id` przy zmianie nazwy — encja utworzona jako
`sensor.kuchnia_total_m3` zachowa to ID po przemianowaniu urządzenia na *Łazienka*,
zmienia się tylko wyświetlana nazwa. Dwa liczniki nie mogą mieć tej samej nazwy:
dekoder zapisuje jeden plik na nazwę, więc zapis jest odrzucany zamiast pozwolić,
by drugi licznik po cichu nadpisał pierwszy.

**Ile liczników realnie słyszy każda płytka?** Każda płytka ESP dostaje sensor
`wmbus <płytka> meters_heard`: liczbę różnych liczników usłyszanych od startu
dodatku, a w atrybutach sumę ze wszystkich płytek i procent pokrycia. Jest
zapisywany jak każdy inny pomiar, więc trafia do statystyk długoterminowych
i do InfluxDB/Grafany. To jest liczba, po której warto porównywać płytki —
procent odrzuconych ramek *poprawia się*, gdy płytka głuchnie, bo ramka,
której nie próbowała odebrać, nie liczy się jako odrzucona.

**Czy każda płytka jeszcze żyje?** Każda płytka ESP wysyłająca puls dostaje
też `binary_sensor.wmbus_<płytka>_online` (połączenie). Gaśnie po 10 minutach
bez pulsu — płytka jest wyłączona, straciła Wi-Fi lub MQTT albo się zawiesiła —
więc automatyzacja może Cię powiadomić. Gdy zatrzyma się sam dodatek, sensory
stają się niedostępne, zamiast udawać, że płytki działają. Zakładka Płytki
pokazuje wtedy płytkę jako alarm z opisem przyczyny, a Panel rysuje ją na czerwono.

**Niewspierany licznik?** Jeśli kandydat nigdy się nie dekoduje (nieznany driver
/ „unknown format signature"), użyj przycisku **Zgłoszenie…** w jego wierszu:
add-on buduje gotowy do wklejenia blok zgłoszenia do projektu wmbusmeters
(surowy telegram + wynik `wmbusmeters --analyze`). Telegram zawiera numer
seryjny licznika. Klucz AES nigdy nie jest dołączany; jeśli zapisany klucz
został użyty do analizy, zdekodowany wynik może zawierać odczyty licznika.

Dla licznika, którego nie zna jeszcze żaden sterownik, okno raportu oferuje tylko
**Zapytaj autora dodatku** (bez zgłoszenia do wmbusmeters: bez odczytów z
wyświetlacza nic tam jeszcze nie da): otwiera wypełnione pytanie w
Discussions dodatku (kategoria *Nowe liczniki / Unknown meters*). Co zebrać i
jak wypróbować nowy sterownik: [Licznik, którego wmbusmeters jeszcze nie
dekoduje](UNKNOWN_METER.pl.md).

Ten sam przycisk **Zgłoszenie…** jest w każdym wierszu widoku LICZNIKI, więc już
dodany licznik — taki, który dekoduje się, ale podaje pole błędnie albo mniej
pól, niż pokazuje jego wyświetlacz — zgłosisz bez usuwania go z konfiguracji.
To jest też sposób na podejrzenie surowej ramki skonfigurowanego licznika:
zgłoszenie zaczyna się właśnie od telegramu. Ramka pochodzi z bufora ostatnio
odebranych telegramów, więc po restarcie jest dostępna, gdy tylko licznik znów
nada.

---

## 7. Filtr wartości — gdy słychać za dużo cudzych liczników

Aktualny workflow w WebUI to pasek **Filtruj po wartości** w ODBIERANE / SZUKAJ:

1. Poczekaj, aż skonfigurowane liczniki lub kandydaci pokażą liczbę w kolumnie
   **Wartość**.
2. Wpisz odczyt z fizycznego wyświetlacza i tolerancję (domyślnie `0.05`).
3. Przeglądarka pozostawi wiersze mieszczące się w tolerancji i ukryje wiersze
   z inną albo brakującą wartością.

Filtr porównuje wyłącznie wartości już pokazane w WebUI. Nie uruchamia kolejnych
dekoderów, nie próbuje innych driverów i nie zmienia konfiguracji. Do zestawienia
dwóch driverów dla tej samej ramki służy osobno przycisk **Porównaj**.

Starszy backend `search_mode` nadal istnieje dla zastosowań zaawansowanych pod
ukrytą trasą `#search`. Po włączeniu LISTEN zapisuje tylko kandydatów zgłoszonych
jako nieszyfrowane wodomierze wraz z jednym sugerowanym driverem. Dopiero kolejny
restart ładuje zapisanych kandydatów jako tymczasowe liczniki i sprawdza liczbowe
pola, których nazwa zawiera `m3` albo `total_volume`. Mechanizm **nie** próbuje
wszystkich driverów. Tymczasowe liczniki SEARCH są wyłączone z HA Discovery.

---

## 8. Opcje konfiguracji

Z [`config.yaml`](../config.yaml).

### MQTT — wejście / wyjście

| Pole | Typ | Domyślnie | Opis |
|---|---|---|---|
| `raw_topic` | str | `wmbus/+/telegram` | Topic z surowymi HEX-ami. `+` = wildcard (nazwa ESP w diagnostyce) |
| `filter_hex_only` | bool | `true` | Ignoruj wiadomości niewyglądające jak HEX |
| `mqtt_mode` | enum | `auto` | `auto` (kolejność: `external_mqtt_host` jeśli wpisany → broker HA z usługi Supervisora → sonda znanych brokerów-add-onów `core-mosquitto`/`a0d7b954-emqx`, z danymi `external_mqtt_username/password` jeśli podane) / `ha` (wymuś HA) / `external` (zawsze zewnętrzny) |
| `external_mqtt_host/port/username/password` | str/int | `""` / `1883` / `""` / `""` | Broker zewnętrzny (gdy `external`) |

### Discovery i wyjście

| Pole | Typ | Domyślnie | Opis |
|---|---|---|---|
| `discovery_enabled` | bool | `true` | Publikuje HA Discovery |
| `discovery_prefix` | str | `homeassistant` | Prefix Discovery |
| `discovery_retain` | bool | `true` | Discovery jako retained |
| `state_prefix` | str | `wmbusmeters` | Prefix tematu wartości |
| `state_retain` | bool | `false` | Retained dla stanu |
| `verify_ha_entities` | bool | `false` | W trybie add-onu HA używa zadeklarowanego dla dodatku dostępu read-only do HA Core API, aby sprawdzić encję kontrolną. Docker nie ma tokenu Supervisora, więc ta weryfikacja jest tam niedostępna. |
| `esp_yaml_save_enabled` | bool | `false` | Dodaje w zakładce YAML płytki przycisk **Zapisz do ESPHome**: dodatek tworzy nowy plik w folderze `esphome` w Home Assistant i nigdy nie zmienia ani nie usuwa istniejącego. Niedostępne w Dockerze. Tylko do tego dodatek deklaruje prawo zapisu do folderu konfiguracji Home Assistanta (`map: homeassistant_config`); przy wyłączonej opcji niczego tam nie zapisuje. |

Każda encja z Discovery ma **availability template**: gdy w ostatnim telegramie
licznika brakuje danego pola (niektóre liczniki wysyłają naprzemiennie ramki
krótkie i pełne), encja pokazuje `unavailable` zamiast przestarzałej lub
fałszywej wartości — i wraca automatycznie przy następnym telegramie
zawierającym to pole. Niezależnie od tego auto-strojony `expire_after`
(ok. 2× zaobserwowany interwał nadawania licznika albo 1,5× jego najdłuższa cisza z ostatniej
doby, minimum 1 h) oznacza encje
jako `unavailable`, gdy licznik zamilknie - z wyjątkiem odczytów narastających
(`total_m3`, kWh, GJ i inne pola `total_increasing` oraz odczyty podzielników w `hca`): te trzymają ostatnią
wartość do następnego telegramu, więc licznik, który z harmonogramu milczy
wieczorami albo w weekendy, nie wypada z panelu Energia. Licznik, który pauzuje na noce albo weekendy, może zachować
wszystkie wartości: w jego panelu Pola zaznacz *Zachowuj ostatnie wartości,
gdy licznik milczy*. Ciszę licznika widać
w jego encji `status` (niżej); licznik bez pola `status` pokazuje ją tylko w
panelu dodatku (ostatni telegram, liczniki 15/60 min). Nie buduj automatyzacji
„licznik padł” na `total_m3`.

Poza liczbowymi sensorami pomiarowymi każdy licznik raportujący pole `status`
dostaje też dwie encje **diagnostyczne** (w sekcji *Diagnostyka* urządzenia):
`sensor` z surowym tekstem statusu oraz `binary_sensor` (`device_class:
problem`), który włącza się, gdy status jest inny niż `OK`. Tekst jest
przekazywany 1:1 z `wmbusmeters`, więc jego dokładna treść zależy od wybranego
drivera upstream.

Poza tym most publikuje konfigurację Discovery dla **każdego** pola zwróconego
przez driver i dzieli je według tego, co mierzą:

- pole, które Home Assistant potrafi sklasyfikować (zgadujemy `device_class`)
  albo które ma jednostkę zużycia — m³, GJ, MJ, kWh, Wh, l, hca, kVARh, kVAh,
  czyli także wielkości, dla których HA nie ma klasy: objętość na liczniku
  ciepła, energia cieplna w GJ/MJ, jednostki podzielnika kosztów oraz energia
  bierna i pozorna — zostaje zwykłym sensorem pomiarowym, włączonym;
- cała reszta zostaje encją **diagnostyczną** publikowaną jako **wyłączona**
  (`enabled_by_default: false`): liczby bez klasy (wiek odczytu, liczniki
  błędów), pola tekstowe (`current_status`, `meter_datetime`, …) oraz pola,
  które driver zwraca w danej chwili jako `null` (`fraud_date`, zanim wystąpi
  oszustwo). Home Assistant rejestruje taką encję i pokazuje ją na stronie
  urządzenia jako wyłączoną; włączasz te, które są Ci potrzebne.

Encji nie dostaje wyłącznie tożsamość licznika (`id`, `name`, `meter`, `media`,
`timestamp`, `rssi`, `lqi`) — jest już w nazwie urządzenia i w atrybutach encji.

Każda encja niesie też atrybut `Description` — opis pola napisany przez autora
drivera, pobrany z `wmbusmeters --listfields`. Stoi obok pól zdekodowanego
telegramu w atrybutach encji, więc nic z tego, co było wcześniej, nie ginie.

Home Assistant czyta `enabled_by_default` tylko przy pierwszym dodaniu encji,
więc aktualizacja nigdy nie wyłącza tego, co już masz. `entity_category` jest
natomiast stosowana przy każdej aktualizacji konfiguracji, więc pola liczbowe
bez klasy założone przez starszą wersję przenoszą się do sekcji *Diagnostyka*.

Ta sama zasada działa w drugą stronę: encja utworzona jako wyłączona pozostanie
wyłączona, dopóki nie włączysz jej na stronie urządzenia — nawet jeśli nowsza
wersja dodatku publikowałaby ją już jako zwykły sensor. Skasowanie urządzenia
nic tu nie da, bo Home Assistant przywraca usunięte encje razem ze stanem
włączenia, gdy tylko ten sam licznik zostanie ponownie wykryty; trzyma ten wpis
przez 30 dni. Włącz ją raz ręcznie, a zostanie włączona.

### RSSI per płytka odbiorcza (opcja włączana po stronie ESP)

Poziom sygnału nie jest częścią telegramu. Temat RAW niesie czysty HEX, więc
`wmbusmeters` nigdy nie widzi RSSI i nie ma czego zgłosić — płytka odbiorcza
musi opublikować tę wartość osobno. Publikacja jest **domyślnie wyłączona** i
nie jest opcją dodatku: włączasz ją w YAML-u firmware'u, w sekcji
`wmbus_radio`:

```yaml
wmbus_radio:
  publish_rssi: true
```

Płytka publikuje wtedy dla każdego zdekodowanego licznika:

```text
wmbus/<płytka>/rssi/<id_licznika>    payload: -52
```

Most trzyma tę wartość osobno dla każdej pary licznik **i** płytka, a następnie
dołącza ją do zdekodowanego telegramu jako `rssi_<płytka>_dbm`. Każda płytka
dostaje więc własną encję siły sygnału dla tego samego licznika. Encje trafiają
do sekcji **Diagnostyka** urządzenia i są włączone:

```json
{
  "rssi_lilygo_dbm": -52,
  "rssi_xiaoseed_dbm": -50
}
```

Tak ma być. Ten sam licznik może być słyszany przez dwie płytki, a jedna
scalona wartość po prostu skakałaby między nimi — liczba wyglądałaby na
wahający się sygnał, a nie na dwa odbiorniki. Dlatego nie ma wspólnego pola
`rssi_dbm`.

Most zapisuje wyłącznie wiarygodny pomiar: od -125 do -1 dBm. Firmware'owe
wartości „brak danych" są odrzucane, a nie publikowane jako odczyt; wartość
starsza niż pięć minut nie zostaje doklejona do świeżego telegramu — jeśli
któraś płytka przestanie publikować, jej encja staje się niedostępna, zamiast
zamarznąć na ostatniej liczbie.

Przy wyłączonej opcji nic nie przychodzi, żadne pole nie jest dodawane i żadna
encja nie powstaje.

### Starszy tryb SEARCH

| Pole | Typ | Domyślnie | Opis |
|---|---|---|---|
| `search_mode` | bool | `false` | Włącza ukryty starszy backend SEARCH opisany w [§7](#7-filtr-wartości--gdy-słychać-za-dużo-cudzych-liczników) |
| `search_expected_value_m3` | float | `0` | Oczekiwane wskazanie m³ |
| `search_tolerance_m3` | float | `0.05` | Tolerancja — w bloku nie zwiększaj |
| `search_delta_mode` / `search_min_delta_m3` | bool/float | `false` / `0.001` | (Eksperymentalne) porównanie delty |
| `search_topic` | str | `wmbus/search/candidates` | Topic wyników SEARCH publikowany bez retain |

### Debug

| Pole | Typ | Domyślnie | Opis |
|---|---|---|---|
| `loglevel` | enum | `normal` | `normal` / `verbose` / `debug` |
| `debug_every_n` | int | `0` | Co N-ty telegram dodatkowa diagnostyka |

### Liczniki — `meters[]`

| Pole | Typ | Wymagane | Opis |
|---|---|---|---|
| `id` | str | tak | Twoja etykieta licznika, używana w nazwach MQTT Discovery i generowanej konfiguracji |
| `meter_id` | str | tak | Numer seryjny licznika (HEX, z LISTEN) |
| `type` | str | tak | **Nazwa sterownika wmbusmeters** (np. `hydrodigit`, `amiplus`, `izarv2`) **lub `auto`/`other`**. Dowolny string — wmbusmeters waliduje sterownik przy dekodowaniu (świadomie nie enum, żeby nowe sterowniki nie były odrzucane). |
| `type_other` | str? | gdy `type=other` | Niestandardowa nazwa sterownika. `vendor_<format>` wybiera format, który dodatek dekoduje sam, bo wmbusmeters nie ma jeszcze dla niego sterownika; dziś `vendor_bmeters_hydroclima_v34` (podzielniki B METERS Hydroclima, wersja 0x34). Gdy aktualizacja wmbusmeters nauczy się formatu, dodatek sam przełączy takie liczniki na wmbusmeters. `calculated_fields` i `static_fields` nie działają dla tych liczników. |
| `key` | str? | gdy szyfrowany | 32-znakowy klucz AES (HEX) |
| `exclude_fields` | str? | nie | Wzorce (globy) pól, które mają **nie** dostać encji w Home Assistant — np. `consumption_at_history_*, history_*_date`. Oddzielane przecinkami lub spacjami; puste publikuje wszystkie pola. |
| `value_field` | str? | nie | Pole pokazywane jako wartość licznika na zakładce Liczniki (np. `total_m3`), wybierane w panelu Pola. Puste albo pole, którego telegram nie niesie jako liczby, oznacza wybór automatyczny. Tylko wyświetlanie: encje i MQTT się nie zmieniają. |
| `calculated_fields` | str? | nie | Dodatkowe pola liczone przez **wmbusmeters** z telegramu, rozdzielone średnikami, każde jako `nazwa=formuła` — np. `difftemp_c=flow_temperature_c - return_temperature_c`. Liczy dekoder; wynik jest zwykłym polem i dostaje encję jak każde inne. |
| `static_fields` | str? | nie | Stałe wartości doczepione do licznika, rozdzielone średnikami, każda jako `nazwa=wartość` — np. `location=kuchnia; apartment=12`. Dekoder wstawia je do telegramu **jako tekst** (`apartment=12` przyjdzie jako `"12"`), więc widać je w atrybutach encji i jako encje diagnostyczne: to etykieta, nie pomiar. |

Przed napisaniem formuły warto wiedzieć dwie rzeczy. Arytmetyka **pilnuje
jednostek**: `total_m3 / 2 counter` zadziała, a `total_m3 * 2` nie — goła liczba nie
ma jednostki i dekoder odrzuca taką formułę. Dodawanie pól o tej samej jednostce nie
wymaga niczego dodatkowego, np.
`difftemp_c=max_external_temperature_c - min_external_temperature_last_month_c`.
Formuła, której dekoder nie rozumie, kosztuje wyłącznie to jedno pole: napisze o tym
w logu, pole po prostu nie powstanie, a reszta licznika dekoduje się normalnie.

Nazwa pola liczonego nie jest dowolna: musi kończyć się jednostką, i to ona
przelicza wynik. Z tej samej formuły `difftemp_c` da °C, a `difftemp_f` da °F —
zmierzone na żywym telegramie: 11 °C wróciło jako `11`, `51.8` i `284.15` dla
nazw `_c`, `_f` i `_k`. Nazwa bez jednostki albo z nieznaną (`mojepole`,
`kopia_xyz`) jest odrzucana: dekoder pisze *„Could not extract a valid unit from
calculated field name"*, pole nie powstaje, a licznik dekoduje się dalej. Pól
stałych ta zasada nie dotyczy — tam każda nazwa jest dobra, bo nic nie jest
przeliczane.

Lista driverów w WebUI jest generowana z przypiętego buildu `wmbusmeters` i jego
źródeł XMQ. Korzystaj z tego katalogu zamiast ręcznej listy w dokumentacji.

Tabela pól w panelu drivera licznika pochodzi z `wmbusmeters --listfields` — to
pełny katalog drivera, a nie lista tego, co publikuje ta ścieżka. Dziesięć pól
wspólnych dla wszystkich driverów jest więc pokazanych jako wyszarzone i nie da
się ich zaznaczyć. `id`, `name`, `meter`, `media` i `timestamp` to tożsamość
licznika: zostają w nazwie urządzenia i w atrybutach encji, zamiast dostawać
własne encje. `timestamp_ut`, `timestamp_lt`, `timestamp_utc`, `device` i
`rssi_dbm` nigdy nie trafiają tutaj do JSON-a dekodera — trzy znaczniki czasu
istnieją wyłącznie dla formatów CSV/`fields`, a dwa ostatnie wypełnia radiowe
urządzenie odbiorcze, którego dekoder nie ma, gdy telegramy podaje mu się jako
HEX.

---

### Zakładka Środowisko radiowe (ETER)

Jak gęsty jest eter wokół Twoich płytek w porównaniu z tą samą godziną we
wcześniejsze dni tego samego typu: roboczy albo weekend, wybierany
automatycznie. Na stanowisku autora noc robocza to około 600 ramek na godzinę
na jednej płytce, a noc weekendowa około 3000, więc samo „ile ramek teraz”
bez takiego porównania niewiele mówi.

- **Werdykt:** zwykły ruch, ciszej albo gęściej niż zwykle, prawdopodobne
  kolizje (więcej ramek i więcej błędnych symboli 3z6), prawdopodobne
  zakłócenia (więcej błędnych symboli bez wzrostu ramek) albo „odbiega tylko
  <płytka>”. Zmiana na jednej płytce wskazuje na płytkę (antena, miejsce,
  konfiguracja), na wszystkich naraz na eter.
- **Mapa gęstości** tygodnia po godzinach, **tabela płytek** i **godziny, w
  których słychać dalekie liczniki** (ramki -90 dBm i słabsze).
- **Przełącznik pasm:** wszystkie pasma razem albo osobno T1, C1 lub S1.
  Widok pasma pokazuje tylko płytki, które teraz go słuchają; tabela płytek
  pokazuje też tryb nasłuchu każdej płytki. Pasma liczone są osobno od wersji
  1.6.21, więc widok pasma najpierw zbiera własne wartości typowe.

Wartości typowe potrzebują trzech wcześniejszych dni tego samego typu; do tego
czasu zakładka mówi, że zbiera dane. Odsetek błędnych symboli i werdykty kolizje/zakłócenia
wymagają `diagnostic_mode: normal` na ESP (podsumowanie co 60 s); przykładowe
konfiguracje mają go włączonego. Bez niego reszta zakładki działa na
odebranych ramkach, a tabela płytek pokazuje `diagnostic_mode` każdej płytki z
podpowiedzią przy tych, gdzie jest wyłączony. Liczby są trzymane per płytka
i godzina przez 15 dni w `/data/radio_env_hours.json` (kilka KB). Tylko
wyświetlanie: niczego nie zmienia w odbiorze.

### Zakładka Analizator widma (ANALIZATOR WIDMA)

Płytka z radiem SX1262, LR1121 albo CC1101 może zamiast odbierać przemiatać pasmo
868 MHz i pokazać, które częstotliwości są zajęte. Tak znajdziesz liczniki
nadające poza swoim kanałem, których zwykły odbiornik nigdy nie słyszy.

- Włącz go w YAML płytki (`wmbus_radio: spectrum_scanner: true`) i wgraj. Bez
  takiej płytki zakładka jest nieaktywna i podaje, które z Twoich płytek to
  potrafią (SX1276 nie; CC1101 wymaga komponentu ESP 1.45 lub nowszego). Na
  CC1101 filtr ma 58 kHz zamiast 29,3, więc nadajniki wyglądają na szersze.
- Wybierz płytkę, zakres (całe pasmo, T1/C1 albo S1/T2) i czas (1, 5 albo
  15 minut), potem **Start skanu**. W trakcie skanu ta płytka nie odbiera ramek;
  pozostałe odbierają normalnie. Po upływie czasu sama wraca do zwykłego odbioru.
- Wykres pokazuje maksimum (każdy zauważony nadajnik) i średnią (szum) z kanałami
  868,30 i 868,95 oraz tolerancją licznika ±52 kHz; wodospad pokazuje ostatnie
  5 minut. Dodatek trzyma 15 minut w pamięci.
- **Wykryte nadajniki**: częstotliwość, najbliższy kanał, odchyłka w kHz i ppm,
  ile sekund był widziany, maksymalny poziom i stan: w normie (±52 kHz), na
  granicy (±74 kHz, tolerancja odbiornika) albo poza kanałem. Dla licznika poza
  kanałem **YAML** podaje linie do dopisania w składni generatora YAML płytki,
  a **Otwórz w YAML płytki** wypełnia nimi generator. Płytka ustawiona na tę
  częstotliwość przestaje słyszeć zwykłe liczniki na 868,95, więc użyj drugiej.
- **Licznik**: który licznik to prawdopodobnie jest. Skaner niczego nie
  dekoduje; dodatek kojarzy jego błyski z ramkami, które Twoje inne płytki
  odebrały w tych samych sekundach (potrzebne metadane `/rx` z płytek). Numer
  pojawia się po co najmniej 3 zgodnych błyskach, poniżej z „?” i kandydatami.
  Licznik, którego żadna inna płytka nie słyszy (daleko poza kanałem), zostaje
  bez numeru.

### Zakładka YAML płytki (YAML PŁYTKI)

Składa konfigurację ESPHome dla nowej płytki odbiornika. Wybierz płytkę, nazwę
urządzenia, tryb nasłuchu, ile diagnostyki ma wysyłać i język jej logu, potem
**Generuj**. Skopiuj wynik do ESPHome w Home Assistant (albo pobierz plik),
sprawdź i wgraj.

- **Zapisz do ESPHome** (opcja `esp_yaml_save_enabled`, domyślnie wyłączona;
  wyróżniony blok w Ustawieniach): dodatek tworzy plik w folderze `esphome` w Home
  Assistant, więc płytka pojawia się w ESPHome i zostaje tylko **Install**. Nigdy
  nie zmienia ani nie usuwa istniejącego pliku: gdy nazwa jest zajęta, proponuje
  wolną. Potem wypisuje, czego brakuje w `secrets.yaml`; czyta z niego same nazwy.
  Nie dotyczy samej części radiowej (składak bez płytki z listy) ani Dockera.
  Bez folderu `esphome` w Home Assistant (ESPHome na innym komputerze albo brak
  ESPHome) dodatek nie proponuje zapisu; zostają **Kopiuj** i **Pobierz**.
- Płytki i każda dozwolona wartość pochodzą z samego komponentu, z wydania
  podanego w zakładce; wygenerowany YAML jest przypięty do tego wydania, więc
  nic, co zakładka proponuje, nie może być nieznane firmware, które go skompiluje.
- Wi-Fi i MQTT zostają wpisami `!secret`; zakładka podaje nazwy, których
  potrzebuje Twój `secrets.yaml` w ESPHome.
- „Dodaj przyczynę restartu, czas pracy i wolną pamięć” (domyślnie włączone)
  dodaje encje ESPHome `debug` i `uptime`, żeby niespodziewany restart dało się
  wyjaśnić z Home Assistant.
- **Częstotliwość (MHz)**: zostaw puste, a płytka użyje domyślnej dla trybu
  (868,95, S1 868,30). Wpisz ją tylko dla licznika, który nadaje poza zwykłym
  kanałem; `868,35` i `868.35` działają tak samo i trafiają do YAML jako
  `frequency: 868.35`. Tak ustawiona płytka przestaje słyszeć zwykłe liczniki na
  868,95, więc najlepiej użyj do tego drugiej płytki.
- **Długie ramki (`long_gfsk_packets`)**, tylko dla płytek z SX1262: włącz je
  tylko dla liczników wysyłających ponad ~150 bajtów, np. trójfazowego licznika
  prądu. Puste zostawia wartość z zestawu.
- Nie ma Twojej płytki wśród gotowych zestawów? Ostatnia pozycja listy, **Inna
  płytka ESP32 + moduł radiowy**, jest dla dowolnego ESP32 z podłączonym modułem
  radiowym. W polu **Twoja płytka ESP32** wpisz kawałek nazwy
  i wybierz płytkę z listy samego ESPHome (ponad 500 płytek z ESP32, S2, S3, C3,
  C5 albo C6), wpisz piny, do których podłączone jest radio, a dostaniesz całą
  konfigurację; można ją też zapisać do ESPHome. Lista nie mówi nic o pinach
  radia, a płytki z niej nie były sprawdzone z tym odbiornikiem, więc najpierw
  naciśnij **Validate**. Lista ESPHome jest sprawdzana co tydzień; nowe płytki
  przychodzą z aktualizacją dodatku.
  Konfiguracja ma przycisk **Restart** dla Home Assistant.
- Płytki nie ma na liście albo masz już konfigurację? Zostaw pole puste, a
  dostaniesz samą część radiową (MQTT, czas, SPI i `wmbus_radio`) do wklejenia na
  koniec tego YAML.
- **Sprawdzanie pinów**: ⛔ pin, który nie zadziała (nie istnieje, zajęty przez
  pamięć flash, tylko wejście tam, gdzie radio potrzebuje wyjścia), ⚠️ pin, który
  może działać, ale trzeba uważać (odczytywany przy starcie, USB, wgrywanie,
  dodatkowa pamięć). Niczego to nie blokuje, a jak naprawdę idą przewody, dodatek
  nie wie. Bez płytki z listy wybierz **układ ESP32**.

### Zakładka Płytki (dawniej Diagnostyka)

Na górze kafelek każdej płytki z ustawieniami, które płytka pozwala zmieniać z
dodatku. Na razie to tryb nasłuchu (T1, C1, oba, S1): kliknięcie wysyła go do
płytki, która zapisuje go we flashu i się restartuje (około 10 s), a kafelek
pokazuje potem tryb zgłoszony przez płytkę. S1 jest wyszarzone przy CC1101 i
oznaczone jako słabsze przy SX1262. „Wróć do YAML” kasuje zapisaną wartość.
Płytka, której firmware nie ogłasza ustawień (brak `<płytka>/diag/settings`),
ma wyszarzony kafelek z wyjaśnieniem; trzeba ją przebudować z aktualnym
komponentem. Pod kafelkami diagnostyka jak dotąd.

**Usuń płytkę.** Płytka, która milczy od 10 minut, dostaje przycisk **Usuń
płytkę**: dla sprzętu wymienionego albo przemianowanego. Dotąd taka płytka
wracała po każdym restarcie, bo broker MQTT pamięta jej ostatnie wiadomości.
Przycisk kasuje te wiadomości i encje płytki w Home Assistant; liczniki i inne
płytki zostają. Jeśli płytka znów zacznie nadawać, pojawi się sama.
Do tego czasu kafelek pokazuje, kiedy płytka była ostatnio słyszana, i jej
ostatnie znane ustawienia, bez przycisków: nie ma kto przyjąć zmiany.

**Więcej ustawień.** Z aktualnym firmware kafelek przełącza też diagnostykę
płytki (`diagnostic_mode`), siłę sygnału per licznik (`publish_rssi`), a
zależnie od układu wzmocnienie RX i długie ramki (SX1262) albo zatłoczony eter
(SX1276); pod każdym jedno zdanie, co daje. Działa to także przy wyłączonej
diagnostyce.

**Kontrolki.** Pod kafelkami cztery kontrolki każdej płytki, każda z pamięcią
ostatniej doby: **Żyje** (puls płytki co 60 s i restarty; jeden restart na dobę
to norma), **Radio** (przerwania z układu radiowego; długi ich brak przy żyjącej
płytce to głuche radio), **Nadąża** (przepełnienia FIFO i ucięte ramki, stracone,
bo odbiornik nie nadążył) i **Odbiór** (odrzucone ramki i błędne symbole 3 z 6 na
tle wcześniejszych dni tej płytki). Zielony to norma, żółty gorzej niż zwykle,
czerwony zdarzenie w ciągu doby, szary brak danych (płytka nie wysyła
podsumowań, `diagnostic_mode` wyłączony). Liczby widać tylko przy żółtej i
czerwonej kontrolce, szczegóły po najechaniu. Na płytce słuchającej S1 godzina
bez ramki to norma i nie zapala czerwonego. PANEL pokazuje te same kontrolki
jako cztery kropki przy nazwie płytki. Trzymane per płytka i godzina przez 7 dni
w `/data/board_lights_hours.json`; tylko wyświetlanie.

#### Zakładka Diagnostyka

Tabela per płytka: ramki, liczniki, zgubione zdarzenia, restarty w ostatniej
dobie i czas od ostatniej ramki, plus jeden stan na płytkę. Pod nią karta każdej
płytki ze szczegółami i wyjaśnieniem każdego ostrzeżenia zwykłym językiem.

Dwie rzeczy, pod które to powstało. **Luki w sekwencji**, które dowodzą, że
zdarzenie zginęło między ESP a dodatkiem — choć nie mówią, czy zawiniło radio,
MQTT, sieć czy subskrybent. Oraz **ciche restarty**: restart zeruje liczniki
płytki, więc bez osobnego zapisu kasuje własny ślad. Gdy restarty są oddalone
o mniej więcej 15 minut, zakładka mówi to wprost i nazywa prawdopodobną
przyczynę — domyślne `api.reboot_timeout` w ESPHome, które restartuje płytkę
zawsze, gdy nie jest podłączony żaden klient Native API. Odbiornik pracujący
tylko na MQTT nigdy takiego nie ma.

Strona wymaga firmware'u publikującego temat metadanych `rx`; płytki na starszym
firmwarze po prostu się nie pojawią.

Gdy firmware stempluje też ramki czasem odbioru, karta zyskuje wiersz **Zegar
ESP**: czy zegar płytki jest ustawiony i jak bardzo jej pojęcie o czasie odbioru
rozjeżdża się z czasem dodatku.

Gdy firmware publikuje też retained snapshot `<diag>/config`, karta zyskuje
sekcję **Konfiguracja** z każdym efektywnym ustawieniem i markerem — `default`,
`CHANGED` albo `set` — więc czytelnik widzi, z czym płytka realnie wystartowała,
bez pytania o YAML. Starszy firmware po prostu pomija tę sekcję; z pustego
tematu nie ma czego renderować.

### Eksport dowodów odbioru z ESP (`esp_rx_api_enabled`, domyślnie wyłączony)

Firmware publikujący strukturalne metadane odbioru na `wmbus/<płytka>/rx` pozwala
dodatkowi liczyć **rzeczywiste odbiory per licznik i per płytka**, zamiast opierać
się na procentach, które każda płytka wyliczała sama o sobie. Te procenty nie były
porównywalne między płytkami: płytka słysząca co drugą transmisję wyliczała dwa
razy dłuższy średni interwał i też pokazywała 100%.

Opcja **`esp_rx_api_enabled` jest domyślnie wyłączona** i nie zmienia niczego
w zbieraniu danych ani w zwykłym GUI. Włączenie robi dwie rzeczy:

- udostępnia `GET /api/esp-rx` przez uwierzytelniony Ingress WebUI — podsumowanie
  odbioru, ciągłość sekwencji per płytka i ograniczoną historię, z parametrami
  `limit` (1–10000), `since` i `until` (epoka UTC, `until` wyłącznie);
- dodaje przycisk **Download RX history** na stronie Odebrane / Szukaj, który
  zapisuje te same dane pod nazwą pliku ze znacznikiem UTC: ostatnie 2-48 godzin
  (`hours`), na ile sięga historia, albo całość. Plik jest wysyłany kawałkami, więc
  jego rozmiar nie obciąża pamięci.

`esp_rx_history_hours` (0, 12, 24, 48 lub 72, domyślnie 0) ustala długość
historii. Przy 0 to ostatnie 90-100 tysięcy ramek, czyli przy kilku płytkach tylko
kilka godzin; pozostałe wartości trzymają tyle godzin niezależnie od liczby płytek,
do ćwierci więcej przed każdym przycięciem (plik ma limit 1 GB, a 1 GB dysku zostaje
wolny, ale co najmniej 32 MB najnowszych ramek zostaje). Przy sześciu płytkach 48 godzin zajmuje około
180 MB, tuż przed przycięciem do około 220 MB (zmierzone). Dłuższa historia jest
odrzucana na karcie SD i eMMC, poniżej 2 GB RAM i poniżej 2 GB wolnego dysku; dodatek
zostaje wtedy przy domyślnym limicie i podaje powód w ustawieniach. Historia nie
trafia do kopii zapasowych Home Assistanta.

Przy domyślnie wyłączonej historii diagnostyki eksport nie zwraca surowych
telegramów, kluczy AES ani poświadczeń MQTT
i jest tylko do odczytu: pobranie nie skraca historii, nie zeruje liczników i nic
nie restartuje. Przy wyłączonej opcji endpoint odpowiada HTTP 404.

### Historia diagnostyki radiowej (`esp_diag_history_enabled`, domyślnie wyłączona)

Ta opcja jest przeznaczona do krótkiego, celowanego dochodzenia problemu toru RX,
np. gdy LR1121 odbiera FIFO, ale dekoder 3-z-6 odrzuca ramkę. Dodatek zachowuje do
10 000 wiadomości `fifo_sample` i `pipeline_drop` z `wmbus/<płytka>/diag/`, razem
z bajtami `raw`, RSSI, etapem odrzucenia i czasem odbioru przez dodatek. Są one
zwracane w osobnej tablicy `diagnostics_history` eksportu `/api/esp-rx`.

To nie jest zwykła historia odczytów: zawiera surowe dane radiowe i zajmuje miejsce
na dysku. Dlatego jest wyłączona domyślnie i nie trafia do normalnej historii RX.
Włącz ją razem z `esp_rx_api_enabled` tylko dla diagnozowanej płytki, a po badaniu
wyłącz.

Luki w sekwencji dowodzą, że jakieś zdarzenie zginęło gdzieś między ESP
a subskrybentem. Same z siebie **nie** mówią, czy przyczyną było radio, MQTT, sieć
czy subskrybent.

### Blok walk-by Qundis (`qds_walkby_enabled`, domyślnie wyłączony)

Liczniki Qundis pakują całą zawartość walk-by w jeden rekord producenta
(`0DFF5F`, 53 bajty) w ramkach CI=0x78. Od generacji 2026 ten rekord jest
szyfrowany **wewnątrz rekordu**, a nie na warstwie wM-Bus: takie ramki nie mają
nagłówka TPL, więc wM-Bus słusznie widzi je jako nieszyfrowane i nic nie oznacza
ich jako wymagających klucza.

Bez tej opcji dzieją się dwie złe rzeczy — opcja usuwa obie:

- **Losowe wartości ze `status: OK`.** Dekoder rozpoznaje rekord walk-by po
  jednym bajcie, a losowa zaszyfrowana treść trafia w niego raz na 256
  telegramów — czyli mniej więcej co osiem godzin na licznik. Wtedy czyta
  zaszyfrowane bajty jako liczbę. Na liczniku pokazującym 1,387 m³ daje to
  `15430.611`, co po cichu zatruwa statystyki długoterminowe Home Assistanta.
  Przy włączonej opcji rekord, którego nie da się zweryfikować, trafia do
  dekodera ze zmienionym kluczem, którego żaden sterownik nie łapie: odczyt
  przepada, zegar licznika nadal się aktualizuje.
- **Brak jakichkolwiek wartości, bez wyjaśnienia.** Jeśli klucz AES licznika
  jest skonfigurowany, dodatek sam odszyfrowuje blok i podaje dekoderowi
  czytelny rekord. Jeśli nie jest — log mówi to wprost, razem z wersją i typem
  licznika, polem CI oraz listą znalezionych rekordów.

**Chodzi o zwykły klucz AES licznika** — ten sam, którego używają jego zwykłe
ramki (CI=0x7A). Nie ma osobnego sekretu do walk-by; jeśli zwykłe ramki tego
licznika się odszyfrowują, to jest właśnie ten klucz. Zły klucz jest zgłaszany
jako zły i nigdy nie daje wartości zastępczej.

Przy wyłączonej opcji dekodowanie jest co do bajtu takie jak wcześniej, więc
instalacja bez liczników Qundis nic nie odczuwa. Patrz `docs/ARCHITECTURE.md`
§3.5.

### M-Bus przewodowy (magistrala szeregowa, domyślnie wyłączony)

Liczniki ciepła i wody często idą kablem, nie radiem: konwerter M-Bus master siedzi
na dwużyłowej magistrali i pokazuje się w systemie jako port szeregowy (USB, RS-232
albo RS-485). Dodatek potrafi taką magistralę odpytywać sam.

Wszystko dalej jest takie samo jak przy radiu — te same drivery, jednostki,
Discovery, pola liczone i stałe. Różni się tylko transport: liczniki się odpytuje
zamiast nasłuchiwać, i adresuje zamiast wykrywać.

Po pierwszej prawidłowej odpowiedzi licznik przewodowy pojawia się również w
**Panelu** i **Licznikach**. Kolumna źródła pokazuje `M-Bus · <alias magistrali>`
zamiast odznak ESP, pasma radiowego i jakości odbioru, a Panel dodaje rzeczywisty
potok przewodowy `licznik → master szeregowy → odpytujący wmbusmeters → MQTT + HA`.
Potok jest oznaczony jako aktywny dopiero po przyjęciu telegramu przez runtime, a
nie po samym włączeniu silnika.

**Dwa przełączniki, oba domyślnie wyłączone.** `mbus_tab_visible` tylko pokazuje
zakładkę, `mbus_enabled` uruchamia silnik. Przy obu wyłączonych nic się dla Ciebie
nie zmienia.

| Opcja | Znaczenie |
|---|---|
| `mbus_device` | port szeregowy; najlepiej ścieżka `/dev/serial/by-id/…` |
| `mbus_bus_alias` | nazwa magistrali w konfiguracji liczników (`MAIN`) |
| `mbus_baudrate` | 300–9600, zwykle 2400 |
| `mbus_poll_interval` | domyślny interwał wpisywany każdemu licznikowi bez własnego |
| `mbus_donotprobe_all` | zostaw włączone — patrz ostrzeżenie niżej |
| `mbus_device_serial` | wypełniane automatycznie przy wyborze portu; pozwala wykryć, że węzeł `/dev` należy już do innego sprzętu, zamiast po cichu go odpytywać |
| `mbus_loglevel` | `normal`, `verbose`, `debug` — dotyczy tylko instancji magistrali, niezależnie od głównego poziomu logu |
| `mbus_logtelegrams` | loguje każdą ramkę wymienioną z magistralą; przydatne, gdy licznik milczy, poza tym hałaśliwe |
| `mbus_ignoreduplicates` | odrzuca powtórzone identyczne telegramy przed dekodowaniem |
| `mbus_meters[]` | `id`, `address` (`p0`..`p250` albo 8 hex), `type`, `key`, `poll_interval`, `exclude_fields` |

**Dodatek nigdy nie skanuje portów, i to jest świadome.** Sondowanie oznacza
nadawanie, a na typowej maszynie z Home Assistant jeden z portów szeregowych to
koordynator Zigbee. Dekoder i tak nie potwierdzi właściwego konwertera — otwiera
urządzenie i melduje sukces — więc port zawsze wskazujesz Ty.

Wybraną magistralę możesz potem sprawdzić jawnie: **Sprawdź, czy magistrala żyje**
wysyła jeden broadcast testowy, **Skan adresów pierwotnych** przechodzi tylko podany
zakres (`p0`–`p250`), przechodząc cały zakres jednym kliknięciem, w ograniczonych
paczkach, z postępem i możliwością zatrzymania. W każdym wierszu pokazuje
zarówno potwierdzenie adresu, jak i diagnozę odpowiedzi z danymi, a **Odpytaj raz** pyta jeden
skonfigurowany adres pierwotny. Wszystkie trzy akcje są odrzucane podczas zwykłego
odpytywania, bo M-Bus ma jednego mastera. **„Odpytaj raz” służy tylko do
diagnostyki:** pokazuje surową odpowiedź, ale jej nie dekoduje, nie publikuje do
MQTT/Home Assistant i nie dodaje licznika do Pipeline. Do normalnej pracy zapisz
licznik, włącz silnik i kliknij **Zastosuj** — silnik odpytywania przeładowuje się
w kilka sekund, restart dodatku nie jest potrzebny. Wyjście dekodera
z tego regularnego silnika widać w **Konsoli magistrali**, która jest tylko do
odczytu i nie przyjmuje dowolnych bajtów do wysłania.

Pole **Driver** w tabeli liczników to lista wszystkich driverów dostarczonych w
bieżącym obrazie; pozycja **Inny…** na jej końcu zamienia je w pole tekstowe dla
drivera, którego lista nie ma. **Zapisz liczniki** odrzuca listę, w której nazwa
albo adres powtarza się dwa razy: jedna nazwa to dla dekodera jeden licznik, jeden
adres to jeden licznik na magistrali. `auto` może rozpoznać licznik,
lecz nie gwarantuje dobrania użytecznego drivera dla każdej odpowiedzi przewodowej;
gdy automatyczne dekodowanie nie daje wartości, wybierz driver z dokumentacji
licznika.
**Wykryj driver** wykonuje jedno odpytanie diagnostyczne i przekazuje otrzymaną
ramkę do analizatora we wbudowanym `wmbusmeters`. Sugestia wypełnia pole, ale
nigdy nie zapisuje się automatycznie: sprawdź ją i kliknij **Zapisz liczniki**.
Jeżeli analizator nie ma wiarygodnej sugestii, interfejs mówi o tym wprost zamiast
zgadywać.
Pipeline wyprowadza jednostkę z rzeczywistej nazwy zdekodowanego pola (na przykład
`_c` → `°C`, `_rh` → `RH%`), także dla driverów bez sumarycznego odczytu, które
korzystają z ogólnego numerycznego fallbacku.

**Pola** działa również dla licznika przewodowego. Wypisuje każde pole
ostatniego zdekodowanego telegramu i pozwala odrzucić te, które nie mają dostać
encji w Home Assistant — tymi samymi wzorcami `exclude_fields` co tor radiowy.

**W Dockerze** zmapuj konwerter jawnie:
`devices: ["/dev/serial/by-id/usb-…:/dev/ttyUSB0"]`. Nigdy `/dev:/dev`, nigdy
`privileged`.

**Zakładka mówi, dlaczego nic nie przychodzi.** Na magistrali zły adres, martwy
licznik, konwerter niezasilający linii i licznik mówiący innym protokołem wyglądają
z zewnątrz tak samo: nie pojawiają się encje. Karta stanu magistrali nazywa, który
to przypadek — per licznik, razem z chwilą ostatniej odpowiedzi każdego z nich:

- *Część liczników odpowiada* — magistrala działa, ale część skonfigurowanych
  liczników milczy; każdy z nich jest oznaczony *brak odpowiedzi od …*, pozostałe
  pokazują, kiedy ostatnio odpowiedziały. Skan adresów (przy wyłączonym
  odpytywaniu) pokaże, czy milczący nadaje obce albo uszkodzone ramki.
- *Brak odpowiedzi* — port jest otwarty, licznik pod tym adresem milczy. Adres,
  okablowanie albo konwerter, który nie zasila magistrali.
- *Uszkodzone ramki* — błędy sumy kontrolnej, najczęściej dwa liczniki na jednym
  adresie pierwotnym. Licznik odpowiadający dwoma różnymi id jest osobno oznaczany:
  dekoder nie zgłasza konfliktu, po prostu wypuszcza obie odpowiedzi, a Ty inaczej
  dostaniesz w Home Assistancie drugie urządzenie z jednego wpisu.
- *To nie jest ruch M-Bus* — bajty płyną, ale żaden nie ma kształtu ramki M-Bus.
  Typowe liczniki energii elektrycznej operatora (OSD) z portem optycznym albo
  RS-485 używają DLMS/COSEM (IEC 62056), inne Modbus RTU/TCP. Ten dodatek nie
  dekoduje żadnego z tych protokołów. Nie wyklucza to prawdziwego licznika energii
  z interfejsem M-Bus zgodnym z EN 13757, jeśli wmbusmeters ma dla niego driver.
  Samo złącze RS-485 nie oznacza M-Bus.
- *Na tym porcie jest inne urządzenie* — port wskazuje teraz inny sprzęt niż
  wybrany, więc odpytywanie jest odmawiane, zamiast trafić w czyjś koordynator
  Zigbee.

**Niesprawdzone na prawdziwej magistrali.** Protokół był testowany na symulatorze,
nie na prawdziwych licznikach — autor nie ma sprzętu M-Bus po kablu. Jeśli coś nie
działa, zgłoś issue; to jedyna droga, żeby to naprawić.

Widok **O projekcie** dokumentuje oba rzeczywiste potoki danych i wyświetla notę o
wsparciu AI. Kopia repozytorium znajduje się w [NOTICE.md](../NOTICE.md).

### Liczniki energii Tauron / KPL (Polska)

Te liczniki (producent `KPL`, np. Sanxing S34U28) wstawiają niestandardowy
przedrostek tam, gdzie norma wM-Bus przewiduje bajty potwierdzające udane
odszyfrowanie. Od wersji 3.1 wmbusmeters obsługuje to sam, sterownikiem
**`sanxing`**, który wybiera też automatyczne rozpoznanie.

Taki licznik skonfiguruj ze sterownikiem **`sanxing`** albo **`auto`**.

Skonfigurowany jako **`amiplus`** (tak mówiła ta instrukcja do wersji dodatku
1.6.8, gdy lokalna łatka pozwalała temu sterownikowi przyjąć te liczniki): przy
pierwszym odrzuceniu licznika przez wmbusmeters dodatek zapisuje go odtąd ze
sterownikiem `sanxing` i przeładowuje dekoder - mówi o tym linia w logu. Twoja
konfiguracja się nie zmienia. Pola i wartości są te same (sprawdzone na
rekordach prawdziwego licznika), `sanxing` dodaje `absolute_max_power_consumption_kw`
i `fabrication_no`; encje i ich historia zostają, bo są przypisane do numeru
licznika i nazwy pola.

## 9. Język interfejsu

5 języków (en/pl/de/cs/sk). Wybór: `?lang=pl` w URL → cookie `wmbus_lang` →
nagłówek `Accept-Language` → domyślnie `en`. Przełącznik w prawym górnym rogu.

---

## 10. Rozwiązywanie problemów

### „Telegramy docierają do brokera, ale w HA nie ma encji"

Uruchom **Discovery Doctor** (widok USTAWIENIA): checklista jednym kliknięciem
pokazuje bieżący stan MQTT bridge'a, ustawienia Discovery oraz liczbę retained
configów sensorów dla każdego skonfigurowanego licznika, razem z przykładowym
payloadem. Odebrany komunikat birth HA potwierdza właściwy broker i prefiks;
jego brak niczego nie rozstrzyga, bo ten komunikat nie zawsze jest retained.
Mocniejszym sprawdzeniem jest opcjonalna encja kontrolna przez HA Core API.
Okno ma również przycisk **Wymuś ponowne discovery**.

### „Czy dodatek zużywa kartę SD albo spowalnia dysk HDD?"

Dodatek co kilka sekund przepisuje swoje pliki stanu (kandydaci, odbiór per
płytka, liczniki). Od 1.5.78 trzyma je w pamięci RAM (`/tmp` w dodatku to tmpfs)
i zapisuje na dysk jako jeden plik `/data/runtime_state.tar`: co minutę na SSD
lub NVMe, co dziesięć minut na HDD, eMMC lub karcie SD, oraz przy zatrzymaniu
dodatku; przy starcie odtwarza je z tego pliku. Po zaniku zasilania może
brakować statystyk z ostatnich minut; liczników, kluczy i opcji to nie dotyczy.
Wykryty nośnik widać w WebUI: Panel → **wmbusmeters** → **Nośnik danych** (w
maszynie wirtualnej dysk wirtualny podaje to, co ustawi hypervisor).

### „Chcę zacząć od zera — usuń wszystkie liczniki"

W widoku USTAWIENIA przycisk **Wyzeruj add-on** usuwa WSZYSTKIE skonfigurowane
liczniki, kasuje ich encje w Home Assistant (publikuje puste retained configi
discovery, więc encje znikają) i czyści stan runtime (kandydaci, lista
ignorowanych, statystyki). Add-on wraca do stanu jak po instalacji. Operacja
jest nieodwracalna i wymaga potwierdzenia.

### „Chcę zmieniać opcje bez wychodzenia z WebUI"

Widok USTAWIENIA ma edytowalny formularz **Konfiguracja** dla opcji skalarnych
ze schematu add-onu, z opisem „po co są" przy każdej. Liczniki są zarządzane
osobno w ODBIERANE / SZUKAJ. Zapis trafia przez Supervisor API w trybie add-onu
HA, a w samodzielnym Dockerze
bezpośrednio do `/config/options.json`. Hasło MQTT jest tylko do zapisu (zostaw
puste, by zachować obecną wartość). Opcje rdzenne wchodzą w życie po pełnym
restarcie add-onu lub kontenera.

### „Mój licznik szyfruje telegramy — co dalej?"

Gdy LISTEN jawnie zgłosi szyfrowanie, kandydat ma odznakę **AES req.**. Bez
indywidualnego 128-bitowego klucza AES (32 znaki hex) jego payloadu nie da się
zdekodować. Skąd wziąć klucz: **zarządca
budynku / spółdzielnia**, **dostawca medium**, który rozlicza licznik, albo
**instalator licznika**. Licznik możesz dodać bez klucza i uzupełnić go później
przyciskiem **Driver…**. Gdy `wmbusmeters` wypisze rozpoznane ostrzeżenie o
brakującym lub błędnym kluczu, bridge zapisuje je i pokazuje odpowiedni czerwony
status przy liczniku. Po poprawieniu klucza pipeline się przeładowuje i czeka na
następny telegram.

### „Nie widzę żadnych telegramów" (RAW count = 0)
1. Odbiornik publikuje na `wmbus/<cokolwiek>/telegram`? Test: `mosquitto_sub -h <broker> -t 'wmbus/#' -v`.
2. Sprawdź rzeczywiste linie startowe: `MQTT: <host>:<port> topic=<raw_topic>` oraz `MQTT broker ready`.
3. Przy `filter_hex_only: true` payloady niebędące HEX-em albo mające nieparzystą długość są po cichu odrzucane przed licznikiem RAW. Jeśli ESP wysyła base64/JSON, zmień format nadawcy albo świadomie wyłącz filtr.
4. Broker osiągalny? Sprawdź błędy połączenia (`mqtt_mode`).

### „Dodałem licznik, ale nie pojawia się w LICZNIKI"
Pojawi się dopiero **po kolejnym telegramie** tego ID (od kilkudziesięciu s do
kilkunastu min). Jeśli dalej nie ma — sprawdź `meter_id`, sterownik, klucz AES i
logi.

### „Brakuje drivera w formularzu licznika"
Aktualny schemat zapisuje `type` jako dowolny string; nie ma stałego enum z
dozwolonymi driverami. Katalog WebUI powstaje z driverów wbudowanych i XMQ z
przypiętego buildu `wmbusmeters`, a build obrazu kończy się błędem, jeśli brakuje
wbudowanego drivera `izar`. Sprawdź aktywne opcje i wybierz driver ponownie z
tego katalogu.

### „Status pokazuje «cisza», nie czerwone «offline»"
Tak ma być (honest-witness): licznik jest pasywny, więc długa cisza jest
niejednoznaczna (noc/wyjazd/bateria) — pokazujemy neutralny stan, nie fałszywy
alarm. Próg liczy się z **rytmu danego licznika**, nie ze sztywnych 15/60 min.

### „Wartość tylko rośnie, nie jest chwilowa"
Jako wartość główną pokazujemy **stan licznika** (`total_m3`,
`total_energy_consumption_kwh`). Jeśli JSON dekodera zawiera `total_m3`, ale nie
zawiera pola chwilowego przepływu, bridge go nie tworzy. Aktualne/okresowe
zużycie policz w HA pomocnikiem **Utility Meter** (dobowy/
miesięczny, przeżywa restarty) lub **Derivative** (m³/h). `total_m3` jest
publikowane jako `device_class: water` + `state_class: total_increasing`, więc
wchodzi do statystyk wody/Energii HA.

### „Mam licznik szyfrowany, skąd klucz AES?"
Od dostawcy liczników (administrator budynku / dostawca wody/ciepła), z naklejki
lub dokumentacji. Bez klucza nie zdekodujesz szyfrowanych telegramów.

### „Dodaj licznik nic nie zrobił" (Docker)
Katalog `./config/` musi być **zapisywalny** (nie `:ro`). W logach po dodaniu
powinno być potwierdzenie zapisu do `options.json`. W razie czego `docker
restart <container>`.

---

## 11. Jak to działa głębiej

**Dlaczego dekodowanie na serwerze, a nie na ESP?** Projekty, które wbudowują
dekoder w firmware ESP, wpadają wciąż w te same klasy problemów: każdy nowy
model licznika wymaga aktualizacji firmware, każde wydanie ESPHome/toolchaina
może zepsuć kompilację wbudowanego dekodera, a cała flota urządzeń kończy
przypięta do starej wersji ESPHome tylko po to, żeby jeden komponent dalej się
kompilował. Tutaj ESP w ogóle nie wozi dekodera, więc:

- dodanie lub zmiana licznika to edycja w WebUI — **nigdy reflash**;
- aktualizacje ESPHome nie mogą zepsuć dekodowania — na chipie nie ma dekodera,
  który mógłby się zepsuć;
- klucze AES zostają na serwerze — ESP nigdy nie widzi materiału kryptograficznego;
- firmware jest identyczny dla każdego i nie rośnie wraz z liczbą liczników.

Uczciwy koszt: potrzebny jest stale działający host i broker MQTT — czyli to,
co instalacja Home Assistant i tak już ma. Pełne uzasadnienie, z tabelą klas
awarii, znajdziesz w
[`ARCHITECTURE.md`](ARCHITECTURE.md#why-decode-centrally).

Granica integracji z `wmbusmeters`, przepływ telegramu, model procesów, pliki
runtime, soft-reload, kontrakt ESP i dane panelu są opisane w
**[`ARCHITECTURE.md`](ARCHITECTURE.md)**. Budowanie, CI, aktualizacje dekodera i
granicę między repozytoriami dev i stable opisuje
**[`DEVELOPMENT.md`](DEVELOPMENT.md)**.

---

## Wsparcie

Rozwijany po godzinach, najlepiej, jak mogę (best effort), bez działalności gospodarczej i bez gwarancji: [SUPPORT_PL.md](../SUPPORT_PL.md).

## 12. Licencja i projekty bazowe

**GNU GPL-3.0.** Projekt zawiera i modyfikuje kod z `wmbusmeters-ha-addon`
(GPL-3.0); cały — w tym `webui.py`, `i18n.py`, przepisany `bridge.sh` — jest pod
GPL-3.0.

- **wmbusmeters** — https://github.com/wmbusmeters/wmbusmeters (Fredrik Öhrström, GPL-3.0)
- **wmbusmeters-ha-addon** — https://github.com/wmbusmeters/wmbusmeters-ha-addon (GPL-3.0)

Fork rozwijany przez **Kustonium**: wejście MQTT zamiast lokalnego dongla, WebUI
w 5 językach, LISTEN/ADD, filtrowanie wartości i porównywanie driverów.

Podziękowania dla **[pelik911](https://github.com/pelik911)** za ponad dobę telegramów z siedmiu podzielników B METERS Hydroclima i odczyty spisane z ich wyświetlaczy. Bez nich dodatek nie umiałby odczytać tego modelu ([dyskusja](https://github.com/Kustonium/homeassistant-wmbus-mqtt-bridge/discussions/180)).

---

Pytania / błędy → [GitHub Issues](https://github.com/Kustonium/homeassistant-wmbus-mqtt-bridge/issues).
