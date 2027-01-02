official_meters_count_current() {
  local count
  count="$(cat "${STATUS_OFFICIAL_METERS_COUNT_FILE}" 2>/dev/null || echo "${OFFICIAL_METERS_COUNT:-0}")"
  [[ "${count}" =~ ^[0-9]+$ ]] || count=0
  printf '%s\n' "${count}"
}

_write_official_meters_count() {
  local count="${OFFICIAL_METERS_COUNT:-0}" tmp
  [[ "${count}" =~ ^[0-9]+$ ]] || count=0
  tmp="${STATUS_OFFICIAL_METERS_COUNT_FILE}.tmp"
  printf '%s\n' "${count}" > "${tmp}" 2>/dev/null \
    && mv "${tmp}" "${STATUS_OFFICIAL_METERS_COUNT_FILE}" 2>/dev/null || true
}

_select_primary_meter_value() {
  local json_line="$1"
  jq -r '
    [ "total_m3",
      "total_kwh",
      "total_wh",
      "total_energy_consumption_kwh",
      "total_volume_m3" ] as $canonical
    | (
        [ $canonical[] as $k
          | select((.[$k] | type) == "number")
          | [$k, .[$k]]
        ][0]
        // [ to_entries[]
          | select((.value|type)=="number")
          | select(.key|test("(^total|_m3$|kwh|wh$|energy|volume|_hca$)";"i"))
          | select(.key|test("(_ago_|_ago$|last_month|last_year|previous_month|previous_year|previous|prev|at_history|set_date|end_of_month|history|historic|billing|due_date|target|backflow|fraud|leak|tamper|alarm|production|tariff|partial|negative|reactive)";"i")|not)
          | [.key, .value]
        ][0]
      )
    | if . == null then empty else @tsv end
  ' <<<"${json_line}" 2>/dev/null | head -n 1 || true
}

# The configured id a decoded telegram belongs to (configured_meter_id in
# bridge_ledger.py). The telegram's name is the meter file wmbusmeters matched,
# so it says which configured meter produced the JSON even when "id" is another
# number - a meter read through a radio module (Engelmann FAW: configured with
# the module's address, "id" is the water meter's own number), also when both
# numbers are configured. That id when exactly one configured meter carries the
# name, otherwise the JSON "id". Prints the id to use.
meter_configured_id() {
  local id="$1" name="$2" _k _hit="" _n=0
  if [[ -z "${name}" || ${#METER_NAME_BY_ID[@]} -eq 0 || "${METER_NAME_BY_ID[${id,,}]:-}" == "${name}" ]]; then
    printf '%s' "${id}"
    return 0
  fi
  for _k in "${!METER_NAME_BY_ID[@]}"; do
    if [[ "${METER_NAME_BY_ID[${_k}]}" == "${name}" ]]; then
      _hit="${_k}"
      _n=$((_n + 1))
    fi
  done
  if (( _n == 1 )); then
    printf '%s' "${_hit^^}"
  else
    printf '%s' "${id}"
  fi
}

status_meter_seen() {
  local json_line="$1"
  local id name meter media value_key value value_parts last_seen _id_raw
  # One jq for the four metadata fields (runs for every decoded telegram).
  # \x1f, not TAB: TAB is IFS whitespace, so an empty field would collapse
  # and shift the rest.
  IFS=$'\x1f' read -r _id_raw name meter media < <(
    jq -r '"\(.id // "")\u001f\(.name // "")\u001f\(.meter // .driver // "")\u001f\(.media // "")"' \
      <<<"${json_line}" 2>/dev/null || true
  ) || true
  id="$(normalize_meter_id "${_id_raw}")"
  [[ "${id}" =~ ^[0-9A-Fa-f]{8}$ ]] || return 0
  local _reported="${id}"
  id="$(meter_configured_id "${id}" "${name}")"
  # The number the telegram reported, when it is shown under another id
  # (note_reported_id in bridge_ledger.py).
  if [[ "${id}" != "${_reported}" ]]; then
    _tsv_upsert "$(dirname "${STATUS_METERS_FILE}")/status_meter_aliases.tsv" "${id}" \
      "${id}"$'\t'"${_reported}"$'\t'"$(date -Iseconds 2>/dev/null || date)"
  fi
  # The value is picked without the fields the user unticked
  # (exclude_fields): they are not published, so they are not the meter's
  # value either. The last JSON stored below stays whole for the Fields tab.
  local pick_line="${json_line}" _k _drop=()
  if [[ -n "${METER_EXCLUDE_FIELDS[${id,,}]:-}" ]]; then
    while IFS= read -r _k; do
      case "${_k}" in _|id|name|meter|media|timestamp|device_date_time|rssi|lqi) continue ;; esac
      field_excluded_for_meter "${id}" "${_k}" && _drop+=("${_k}")
    done < <(jq -r 'keys_unsorted[]' <<<"${json_line}" 2>/dev/null || true)
    if (( ${#_drop[@]} )); then
      pick_line="$(jq -c 'reduce $ARGS.positional[] as $k (.; del(.[$k]))' --args "${_drop[@]}" <<<"${json_line}" 2>/dev/null || printf '%s' "${json_line}")"
    fi
  fi
  value_parts="$(jq -rc '
    [to_entries[]
      | select((.value|type)=="number")
      | select(.key|test("^total_energy_consumption_tariff_[0-9]+_kwh$";"i"))
      | . as $entry
      | ($entry.key | capture("^total_energy_consumption_tariff_(?<tariff>[0-9]+)_kwh$";"i")) as $m
      | {label: ("T" + $m.tariff), key: $entry.key, value: $entry.value, order: ($m.tariff|tonumber)}
    ]
    | sort_by(.order)
    | map(del(.order))
    | if length > 0 then . else empty end
  ' <<<"${pick_line}" 2>/dev/null || true)"
  # Prefer the cumulative METER READING (what's shown on the meter's own
  # display) as the primary value — total_m3, total_energy_consumption_kwh,
  # etc. Consistent across media: water shows total_m3, electricity shows
  # total_energy_consumption_kwh (not the live kW draw). Exclude production,
  # raw tariff registers, partial/negative/reactive energy registers (nemo
  # lists total_active_partial_3phase_kwh = 0 before the positive total) and
  # fault/alarm counters on the first pass; if an
  # electricity meter only publishes consumption tariffs, sum them below.
  # The field the user picked in the Fields panel (value_field), when this
  # telegram carries it as a number; otherwise the automatic choice.
  value_key=""
  value=""
  local _vf="${METER_VALUE_FIELD[${id,,}]:-}"
  if [[ -n "${_vf}" ]]; then
    value="$(jq -r --arg k "${_vf}" 'if (.[$k]|type)=="number" then .[$k] else empty end' <<<"${pick_line}" 2>/dev/null || true)"
    [[ -n "${value}" ]] && value_key="${_vf}"
  fi
  [[ -n "${value_key}" ]] || IFS=$'\t' read -r value_key value < <(_select_primary_meter_value "${pick_line}") || true
  if [[ -z "${value_key}" ]]; then
    # Some electricity meters publish only per-tariff import registers. When
    # the aggregate total is missing, sum consumption tariffs and expose that
    # as the meter reading. Production tariffs remain excluded.
    IFS=$'\t' read -r value_key value < <(
      jq -r '
        [to_entries[]
          | select((.value|type)=="number")
          | select(.key|test("^total_energy_consumption_tariff_[0-9]+_kwh$";"i"))
          | .value] as $vals
        | if ($vals|length) > 0 then "total_energy_consumption_kwh\t\($vals|add)" else empty end
      ' <<<"${pick_line}" 2>/dev/null | head -n 1
    ) || true
  fi
  if [[ -z "${value_key}" ]]; then
    # This telegram carries NO cumulative total. Some electricity meters send
    # mostly instantaneous-only telegrams (current_power, voltage) and a total
    # only occasionally. Do NOT downgrade a meter that already showed a
    # total — reuse the last cumulative reading from the TSV so the value stays
    # the meter reading and does not flicker back to the live kW draw on every
    # power-only telegram. For electricity, never show live power as the meter
    # reading; leave the value empty until a cumulative total arrives. Other
    # media keep the historical instantaneous fallback.
    local prev_key prev_val prev_parts
    IFS=$'\t' read -r prev_key prev_val prev_parts < <(awk -F '\t' -v id="${id}" '$1==id {print $5 "\t" $6 "\t" $13; exit}' "${STATUS_METERS_FILE}" 2>/dev/null || true)
    # A vendor_ line is always the whole state of the meter (vendor_formats.py
    # merges its frames): a reading it lacks is one the meter no longer sends.
    if [[ "${meter}" == vendor_* ]]; then
      value_key=""
      value=""
    elif [[ -n "${prev_key}" ]] && ! field_excluded_for_meter "${id}" "${prev_key}" \
       && printf '%s' "${prev_key}" | grep -qiE '(^total|_m3$|kwh|wh$|energy|volume|_hca$)' \
       && ! printf '%s' "${prev_key}" | grep -qiE '(_ago_|_ago$|last_month|last_year|previous_month|previous_year|previous|prev|at_history|set_date|end_of_month|history|historic|billing|due_date|target|backflow|fraud|leak|tamper|alarm|production|tariff|partial|negative|reactive)'; then
      value_key="${prev_key}"
      value="${prev_val}"
      value_parts="${prev_parts}"
    else
      local media_lc meter_lc
      media_lc="$(printf '%s' "${media}" | tr '[:upper:]' '[:lower:]')"
      meter_lc="$(printf '%s' "${meter}" | tr '[:upper:]' '[:lower:]')"
      if [[ "${media_lc}" == *electric* || "${media_lc}" == *energy* || "${meter_lc}" == *electric* ]] \
         || jq -e 'any(to_entries[]; (.key | test("(energy|power|voltage|current).*(_kwh|_wh|_kw|_w|_v|_a)$"; "i")))' <<<"${pick_line}" >/dev/null 2>&1; then
        value_key=""
        value=""
      else
        value_key="$(jq -r '
          to_entries[]
          | select((.value|type)=="number")
          | select(.key|test("(_kw$|_w$|_m3h$|_l_h$|_c$|_rh$|_bar$)";"i"))
          | select(.key|test("(average|last_|previous|history|historic|minimum|maximum|min_|max_)";"i")|not)
          | .key
        ' <<<"${pick_line}" 2>/dev/null | head -n 1 || true)"
        if [[ -n "${value_key}" ]]; then
          value="$(jq -r --arg k "${value_key}" '.[$k] // empty' <<<"${pick_line}" 2>/dev/null || true)"
        else
          # Preserve the real JSON field name together with the fallback
          # numeric value. The WebUI derives units from suffixes such as _c,
          # _rh and _bar; replacing the key with the synthetic word "value"
          # displayed a correct number without its unit (e.g. piigth 23.52
          # instead of 23.52 °C).
          IFS=$'\t' read -r value_key value < <(
            jq -r 'to_entries[] | select((.value|type)=="number") | [.key, .value] | @tsv' <<<"${pick_line}" 2>/dev/null | head -n 1
          ) || true
        fi
      fi
    fi
  fi
  status_record_seen "${id}" "meter"
  last_seen="$(iso_now)"
  IFS=$'\t' read -r seen_count avg_interval_s seen_15m seen_60m < <(status_seen_stats "${id}" "meter")
  _tsv_upsert "${STATUS_METERS_FILE}" "${id}" \
    "$(printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s' "${id}" "${name}" "${meter}" "${media}" "${value_key}" "${value}" "${last_seen}" "published" "${seen_count}" "${avg_interval_s}" "${seen_15m}" "${seen_60m}" "${value_parts}")"
  # Keep the last full decoded JSON for the WebUI "published fields"
  # expander. jq -c output is a single line without raw tab characters,
  # so it is TSV-safe as the final column.
  _tsv_upsert "${STATUS_METER_LAST_JSON_FILE}" "${id}" \
    "$(printf '%s\t%s\t%s' "${id}" "${last_seen}" "${json_line}")"
  # A successfully decoded telegram proves the AES key (if any) works —
  # clear a previously recorded key problem for this meter.
  _tsv_remove_id "${STATUS_METER_KEY_PROBLEM_FILE}" "${id}"
}

# Key-problem detector for non-JSON wmbusmeters output lines. At the pinned
# wmbusmeters version a wrong or missing AES key prints one of:
#   "... no key to decrypt payload! Permanently ignoring telegrams from id: XXXXXXXX ..."
#   "... telegram mac check failed, did you use the correct decryption key? Permanently ignoring ... id: XXXXXXXX ..."
#   "... decrypted content failed check, did you use the correct decryption key? Permanently ignoring ... id: XXXXXXXX ..."
# and then PERMANENTLY ignores the meter until the pipeline restarts — the
# user sees a silent "no data" (upstream report pattern:
# wmbusmeters/wmbusmeters#1859). Record id + reason for the WebUI; cleared by
# the next successfully decoded JSON in status_meter_seen.
status_detect_key_problem() {
  local line="$1"
  local id reason
  [[ "${line}" == *"Permanently ignoring telegrams from id:"* ]] || return 0
  if [[ "${line}" == *"no key to decrypt"* ]]; then
    reason="key_missing"
  elif [[ "${line}" == *"correct decryption key"* ]]; then
    reason="key_invalid"
  else
    return 0
  fi
  id="${line##*Permanently ignoring telegrams from id: }"
  id="${id%% *}"
  id="$(normalize_meter_id "${id}")"
  [[ "${id}" =~ ^[0-9A-Fa-f]{8}$ ]] || return 0
  _tsv_upsert "${STATUS_METER_KEY_PROBLEM_FILE}" "${id}" \
    "$(printf '%s\t%s\t%s' "${id}" "${reason}" "$(iso_now)")"
  warn "key problem for meter ${id}: ${reason} (wmbusmeters ignores it until the next pipeline reload)"
  if [[ "${reason}" == "key_invalid" && "${line}" == *"mfct: (KPL)"* ]]; then
    _kpl_amiplus_rejected "${id}"
  fi
}

# Tauron/KPL meters (manufacturer KPL, Sanxing S34U28). Up to wmbusmeters
# 3.0.0 they decoded as amiplus only through the add-on's local patch 0001,
# and the README told users to configure amiplus. From 3.1 upstream decodes
# them with its own sanxing driver - same fields and values, measured on a
# real meter's records (tests/fixtures/sanxing/real) - the patch retires, and
# amiplus fails with "decrypted content failed check". Entities are keyed on
# id + field, so moving the driver keeps them and their history.
#
# The switch is made on wmbusmeters' own word, not guessed up front: when it
# rejects a KPL meter whose meter file says amiplus, the id goes into
# METER_KPL_SANXING_FILE once and the pipeline reloads; refresh_meter_files
# then writes sanxing for it. A wrong key under sanxing fails again, but the id
# is listed by then, so there is one reload at most, never a loop. The user's
# options.json is not changed.
_kpl_sanxing_listed() {
  [[ -n "${METER_KPL_SANXING_FILE:-}" && -f "${METER_KPL_SANXING_FILE}" ]] || return 1
  awk -F '\t' -v id="${1^^}" 'toupper($1) == id { f = 1 } END { exit !f }' "${METER_KPL_SANXING_FILE}"
}

_kpl_amiplus_rejected() {
  local id="$1" f
  [[ -n "${METER_KPL_SANXING_FILE:-}" ]] || return 0
  _kpl_sanxing_listed "${id}" && return 0
  f="$(grep -lix "id=${id,,}" "${METER_DIR}"/meter-* 2>/dev/null | head -n 1)"
  [[ -n "${f}" ]] && grep -qx "driver=amiplus" "${f}" || return 0
  printf '%s\t%s\n' "${id}" "$(iso_now)" >> "${METER_KPL_SANXING_FILE}"
  warn "meter ${id}: Tauron/KPL meter rejected with driver amiplus; this wmbusmeters decodes KPL with sanxing - switching the meter to sanxing and reloading"
  touch "${BASE}/.reload_pipeline" 2>/dev/null || true
}

# NB refresh_meter_files() fills METER_EXCLUDE_FIELDS, which is declared next to
# the function that reads it in 08-discovery-helpers.sh. Rebuilding it here means
# the reload path refreshes the filter too, so editing a meter takes effect
# without a container restart and there is no second cache to invalidate.

# Turn the user's "name=formula;name=formula" string into the calculate_ lines
# wmbusmeters expects in a meter file, dropping entries that are not shaped like
# a field definition. Prints the lines; the caller redirects them into the file,
# so nothing here may write to stdout except those lines — warnings go to the
# log through warn(), which does not.
#
# The arithmetic itself belongs to the decoder (config.cc accepts calculate_ in
# a meter config file and hands it to the formula engine); the bridge only has
# to stop dropping the user's line when it regenerates the file.
build_calculated_field_lines() {
  _build_field_spec_lines "$1" "$2" "calculate_" "calculated_fields"
}

# Constant fields the user attaches to a meter (field_<name>=<value> upstream).
# The decoder copies the value into the JSON verbatim and always as a string:
# `json_apartment=12` comes back as "apartment":"12". Values may contain spaces,
# which is why entries are semicolon separated like the formulas.
build_static_field_lines() {
  _build_field_spec_lines "$1" "$2" "field_" "static_fields"
}

_build_field_spec_lines() {
  local spec="$1" id="$2" out_prefix="$3" option="$4" entry name formula
  local IFS=';'
  for entry in ${spec}; do
    entry="${entry#"${entry%%[![:space:]]*}"}"
    entry="${entry%"${entry##*[![:space:]]}"}"
    [[ -n "${entry}" ]] || continue
    name="${entry%%=*}"
    formula="${entry#*=}"
    # A newline would let one entry inject an unrelated key into the file.
    if [[ "${entry}" != *"="* || "${entry}" == *$'\n'* ]]; then
      warn "${option} for ${id}: '${entry}' is not name=value -> skipped"
      continue
    fi
    name="${name//[[:space:]]/}"
    formula="${formula#"${formula%%[![:space:]]*}"}"
    formula="${formula%"${formula##*[![:space:]]}"}"
    if [[ ! "${name}" =~ ^[a-z][a-z0-9_]*$ ]]; then
      warn "${option} for ${id}: field name '${name}' is not [a-z][a-z0-9_]* -> skipped"
      continue
    fi
    if [[ -z "${formula}" ]]; then
      warn "${option} for ${id}: '${name}' has an empty value -> skipped"
      continue
    fi
    # A formula that reads its own name ("total_m3=total_m3 + 1 m3") is applied
    # twice by wmbusmeters 3.1.1 for most drivers: 6.408 came back as 8.408
    # (wmbusmeters/wmbusmeters issue 2237). Passed on all the same, because a few
    # drivers do compute it once; the user has to know.
    if [[ "${out_prefix}" == "calculate_" && " ${formula//[^A-Za-z0-9_]/ } " == *" ${name} "* ]]; then
      warn "${option} for ${id}: the formula of '${name}' uses its own name, wmbusmeters may apply it twice -> use a new name, e.g. corrected_${name}"
    fi
    printf '%s%s=%s\n' "${out_prefix}" "${name}" "${formula}"
  done
}

# Next to bridge.sh, found from this file (the tests source it alone).
METER_FILES_TOOL="${METER_FILES_TOOL:-${BRIDGE_SCRIPT_DIR:-${BASH_SOURCE[0]%/*}/..}/wmbus_meters.py}"

# The decode pipeline's meter files, by wmbus_meters.py refresh (one process
# instead of about ten jq runs per meter): the same files, warnings and log
# lines. What this shell keeps comes back one line each, fields separated by
# 0x1F (0x1E for a newline in a value): the variables, the exclude patterns
# per id and the SEARCH phase, written here by write_search_status because it
# reads this shell's SEARCH counters. METER_FILES_IN_PYTHON=false, or no
# result from it, runs the bash function below.
# shellcheck disable=SC2034
refresh_meter_files() {
  if [[ "${METER_FILES_IN_PYTHON:-true}" == "true" ]] && command -v python3 >/dev/null 2>&1; then
    local _out _k _a _b _rc=""
    # --name=value: a value starting with "-" must not read as an option.
    _out="$(python3 "${METER_FILES_TOOL}" refresh --options="${OPTIONS_JSON}" --meter-dir="${METER_DIR}" \
      --search-candidates-file="${SEARCH_CANDIDATES_FILE:-}" --search-mode="${SEARCH_MODE:-false}" \
      --search-expected="${SEARCH_EXPECTED_VALUE_M3:-0}" --search-tolerance="${SEARCH_TOLERANCE_M3:-}" \
      --kpl-sanxing-file="${METER_KPL_SANXING_FILE:-}" \
      --external-meter-dir="${EXTERNAL_METER_DIR:-}" \
      --external-drivers-status="${STATUS_CUSTOM_DRIVERS_FILE:-}" \
      --vendor-meter-dir="${VENDOR_METER_DIR:-}" \
      --vendor-status="${STATUS_VENDOR_FORMATS_FILE:-}" \
      --vendor-formats-dir="${VENDOR_FORMATS_DIR:-}" \
      --loglevel="${LOGLEVEL:-}")"
    METER_EXCLUDE_FIELDS=()
    METER_VALUE_FIELD=()
    METER_NAME_BY_ID=()
    OFFICIAL_METERS_COUNT=0
    EXTERNAL_METERS_COUNT=0
    VENDOR_METERS_COUNT=0
    SEARCH_USING_TEMP_METERS="false"
    while IFS=$'\x1f' read -r _k _a _b; do
      _b="${_b//$'\x1e'/$'\n'}"
      case "${_k}" in
        set)
          case "${_a}" in
            OFFICIAL_METERS_COUNT|EXTERNAL_METERS_COUNT|VENDOR_METERS_COUNT|SEARCH_USING_TEMP_METERS|SEARCH_TEMP_METERS_LOADED) printf -v "${_a}" '%s' "${_b}" ;;
          esac ;;
        exclude) METER_EXCLUDE_FIELDS["${_a}"]="${_b}" ;;
        value) METER_VALUE_FIELD["${_a}"]="${_b}" ;;
        name) METER_NAME_BY_ID["${_a}"]="${_b}" ;;
        search) write_search_status "${_a}" "${_b}" ;;
        rc) _rc="${_a}" ;;
      esac
    done <<< "${_out}"
    if [[ -n "${_rc}" ]]; then
      _write_official_meters_count
      return 0
    fi
    warn "wmbus_meters.py refresh gave no result -> writing the meter files in bash"
  fi
  _refresh_meter_files_bash
}

# shellcheck disable=SC2034
_refresh_meter_files_bash() {
  rm -f "${METER_DIR}/meter-"* 2>/dev/null || true
  # External drivers are routed only by wmbus_meters.py; here their meters
  # are skipped, never written where the main wmbusmeters would end on them.
  if [[ -n "${EXTERNAL_METER_DIR:-}" ]]; then
    rm -f "${EXTERNAL_METER_DIR}/meter-"* 2>/dev/null || true
  fi
  EXTERNAL_METERS_COUNT=0
  if [[ -n "${VENDOR_METER_DIR:-}" ]]; then
    rm -f "${VENDOR_METER_DIR}/meter-"* 2>/dev/null || true
  fi
  VENDOR_METERS_COUNT=0

  METER_EXCLUDE_FIELDS=()
  METER_NAME_BY_ID=()
  OFFICIAL_METERS_COUNT=0
  local configured_count=0
  if [[ -f "${OPTIONS_JSON}" ]] && jq -e '.meters and (.meters|length>0)' "${OPTIONS_JSON}" >/dev/null 2>&1; then
    configured_count="$(jq -r '.meters|length' "${OPTIONS_JSON}")"
  fi
  SEARCH_USING_TEMP_METERS="false"

  if [[ "${configured_count}" -eq 0 && "${SEARCH_MODE}" == "true" && "${SEARCH_EXPECTED_VALUE_M3}" != "0" ]]; then
    local cached_count
    cached_count="$(create_search_meter_files_from_cache)"
    if [[ "${cached_count}" =~ ^[0-9]+$ && "${cached_count}" -gt 0 ]]; then
      SEARCH_USING_TEMP_METERS="true"
      SEARCH_TEMP_METERS_LOADED="${cached_count}"
      warn "No user meters configured -> SEARCH MODE (temporary cached candidates=${cached_count}, expected=${SEARCH_EXPECTED_VALUE_M3} m3, tolerance=${SEARCH_TOLERANCE_M3} m3)."
      warn "SEARCH MODE uses cached candidates from ${SEARCH_CANDIDATES_FILE}. Remove that file or disable search_mode to return to pure LISTEN MODE."
      write_search_status "search" "loaded_temp_meters"
    else
      warn "No meters configured -> SEARCH DISCOVERY MODE."
      warn "SEARCH MODE needs decoded JSON values, but there are no cached candidates yet."
      warn "The bridge will collect id+driver candidates first. Let it run long enough to hear meters; restart later to decode cached candidates and compare m3 values."
      write_search_status "collecting" "no_cached_candidates"
    fi
  elif [[ "${configured_count}" -eq 0 ]]; then
    warn "No meters configured -> LISTEN MODE (will log DLL-ID + suggested driver)."
    write_search_status "listen" "listen_mode"
  else
    local loaded_count=0
    local meter_json file friendly_name driver driver_other mid_raw key mid exclude_fields value_field calculated_fields calculated_lines static_fields static_lines
    while IFS= read -r meter_json; do
      friendly_name="$(echo "${meter_json}" | jq -r '.id // "meter"')"
      driver="$(echo "${meter_json}" | jq -r '.type // "auto"')"
      driver_other="$(echo "${meter_json}" | jq -r '.type_other // empty')"
      mid_raw="$(echo "${meter_json}" | jq -r '.meter_id // empty')"
      key="$(echo "${meter_json}" | jq -r '.key // empty')"
      # Accept commas as separators too — a human writing a list of patterns
      # reaches for them, and options.json holds a single string.
      exclude_fields="$(echo "${meter_json}" | jq -r '.exclude_fields // empty' | tr ',' ' ')"
      [[ "${exclude_fields}" == "null" ]] && exclude_fields=""
      # no_expire travels as a token among the patterns (METER_NO_EXPIRE_TOKEN).
      if [[ "$(echo "${meter_json}" | jq -r '.no_expire // false')" == "true" ]]; then
        exclude_fields="${exclude_fields:+${exclude_fields} }${METER_NO_EXPIRE_TOKEN}"
      fi
      calculated_fields="$(echo "${meter_json}" | jq -r '.calculated_fields // empty')"
      static_fields="$(echo "${meter_json}" | jq -r '.static_fields // empty')"
      value_field="$(echo "${meter_json}" | jq -r '.value_field // empty')"

      if [[ -z "${key}" || "${key}" == "null" ]]; then
        key=""
      elif [[ ! "${key}" =~ ^[A-Fa-f0-9]{32}$ ]]; then
        warn "Invalid key for '${friendly_name}' -> skipping (expected empty or 32 hex chars, got: '${key}')"
        continue
      fi

      [[ -z "${driver}" || "${driver}" == "null" ]] && driver="auto"

      if [[ "${driver}" == "other" ]]; then
        if [[ -z "${driver_other}" || "${driver_other}" == "null" ]]; then
          warn "type=other but type_other is empty for '${friendly_name}' -> skipping"
          continue
        fi
        driver="${driver_other}"
      fi

      if [[ "${driver}" == external_* ]]; then
        warn "meter '${friendly_name}' uses external driver ${driver}, but external drivers need the Python meter writer -> skipping"
        continue
      fi
      if [[ "${driver}" == vendor_* ]]; then
        warn "meter '${friendly_name}' uses vendor format ${driver}, but vendor formats need the Python meter writer -> skipping"
        continue
      fi

      mid="$(normalize_meter_id "${mid_raw}")"
      if [[ -z "${mid}" ]]; then
        warn "Invalid meter_id for '${friendly_name}' -> skipping (got: '${mid_raw}')"
        continue
      fi

      if [[ "${driver}" == "amiplus" ]] && _kpl_sanxing_listed "${mid}"; then
        log "meter: ${friendly_name} id=${mid}: Tauron/KPL meter, driver amiplus -> sanxing (see _kpl_amiplus_rejected)"
        driver="sanxing"
      fi

      if [[ -n "${exclude_fields}" && "${exclude_fields}" != "null" ]]; then
        METER_EXCLUDE_FIELDS["${mid,,}"]="${exclude_fields}"
      fi
      if [[ "${value_field}" =~ ^[A-Za-z0-9_]+$ ]]; then
        METER_VALUE_FIELD["${mid,,}"]="${value_field}"
      fi
      METER_NAME_BY_ID["${mid,,}"]="${friendly_name}"

      # Built before the redirect below: build_calculated_field_lines warns
      # about malformed entries, and a warning emitted inside the block would
      # be redirected into the meter file itself.
      calculated_lines=""
      if [[ -n "${calculated_fields}" && "${calculated_fields}" != "null" ]]; then
        calculated_lines="$(build_calculated_field_lines "${calculated_fields}" "${mid}")"
      fi
      static_lines=""
      if [[ -n "${static_fields}" && "${static_fields}" != "null" ]]; then
        static_lines="$(build_static_field_lines "${static_fields}" "${mid}")"
      fi

      loaded_count=$((loaded_count + 1))
      file="$(printf '%s/meter-%04d' "${METER_DIR}" "${loaded_count}")"
      {
        echo "name=${friendly_name}"
        # wmbusmeters matches the telegram address case-sensitively in
        # lowercase. meter_id is kept UPPERCASE for display, so lowercase it
        # in the config file — otherwise ids with hex letters (e.g. izar
        # 2156B4C2) never match and the meter silently doesn't decode, even
        # though the file loads. Numeric-only ids were unaffected.
        echo "id=${mid,,}"
        if [[ -n "${key}" ]]; then
          echo "key=${key}"
        fi
        if [[ "${driver}" != "auto" ]]; then
          echo "driver=${driver}"
        fi
        if [[ -n "${static_lines}" ]]; then
          printf '%s\n' "${static_lines}"
        fi
        if [[ -n "${calculated_lines}" ]]; then
          printf '%s\n' "${calculated_lines}"
        fi
      } > "${file}"

      if [[ -n "${METER_EXCLUDE_FIELDS[${mid,,}]:-}" ]]; then
        log "meter: ${friendly_name} id=${mid} driver=${driver} exclude_fields=${METER_EXCLUDE_FIELDS[${mid,,}]}"
      else
        log "meter: ${friendly_name} id=${mid} driver=${driver}"
      fi
    done < <(jq -c '.meters[]' "${OPTIONS_JSON}" 2>/dev/null || true)
    OFFICIAL_METERS_COUNT="${loaded_count}"
    if [[ "${loaded_count}" -gt 0 ]]; then
      write_search_status "configured" "official_meters_configured"
    else
      warn "Configured meters exist in options.json, but none produced a valid wmbusmeters meter file -> LISTEN MODE."
      write_search_status "listen" "configured_meters_invalid"
    fi
  fi

  # Persist after every refresh so all long-lived subshells see the current mode.
  _write_official_meters_count
}
