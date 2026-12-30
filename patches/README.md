# Add-on-local patches to the pinned `wmbusmeters`

Patches applied to the pinned upstream checkout at image build time
(`Dockerfile` → `apply-local-patches.sh`), for behaviour that cannot be reached
through configuration.

**Upstream wins.** Every patch declares a signal that upstream has solved the
problem itself. When that signal appears, the patch is skipped and the build log
says so. When a patch no longer applies, the build **fails** instead of quietly
shipping without it — a weekly check proposes pin bumps, and a workaround that
evaporates while the release notes still imply it works is worse than no
workaround at all.

## 0001 — Tauron/KPL non-standard decrypt check bytes

**Status: retired, not applied to the current pin.** wmbusmeters handles these
meters itself since 3.1, with its `sanxing` driver, so with 3.1.1 (`80ea8218`)
the build log says "upstream now handles KPL itself -> skipping
0001-kpl-decrypt-check-bytes.patch". The patch is kept for a build from an older
pin; the rest of this section describes that case unless it says otherwise.

**Symptom.** A user with a Polish Tauron electricity meter (manufacturer flag
`KPL`, `0x2E0C`) supplies the correct AES key and gets no entities at all, plus:

```
WARNING!! decrypted content failed check, did you use the correct decryption key?
```

The key is fine. After a correct AES-CBC decryption this meter puts `60 9b`
where the standard puts the `2f2f` check bytes. `Telegram::potentiallyDecrypt()`
reads the mismatch as a wrong key, sets `decryption_failed`, `t.parse()` returns
false, and no field is ever extracted.

Note the diagnosis in that message is wrong for this case, and that is upstream's
bug independently of this patch: one sentence covers two different failures, and
it sends people to re-check a key that was never the problem.

**What the patch does.** In both AES-CBC paths (`AES_CBC_IV` and
`AES_CBC_NO_IV`), rewrites `60 9b` to `2f 2f` when — and only when — the
manufacturer is `KPL`.

**Why this is safe.** Those two bytes are consumed as protocol
(`addExplanationAndIncrementPos(pos, 2, …)`) a few lines further down and never
reach `parseDV()`, so rewriting them cannot destroy payload. The condition is
guarded by both the manufacturer and the exact byte pair, so no other meter can
be affected, and if the pair turns out not to be constant the patch simply stops
matching.

**Upstream signal (retirement).** Any one of these in the checkout:

- `MANUFACTURER_KPL`, `609b` or `sanxing` in `src/wmbus.cc`,
- `sanxing_609b` or `setSanxing609BDecode` in `src/driver_dynamic.cc` or
  `src/meters*.h`,
- a driver file named after `kpl`, `tauron` or `sanxing`.

`manufacturers.h` is deliberately *not* part of the signal: the `KPL` flag code
has been listed there for years - as "KPLC Power, Kenya" - with no telegram
handling attached.

**Driver.** Use `sanxing` or `auto`. Upstream accepts `60 9b` only for a driver
that asks for it (`transform_payload = buggy_sanxing_609B`), and `sanxing` is the
one that does. `amiplus`, the driver to use while the patch was applied, now
rejects these meters. A meter still configured as `amiplus` is written with
`sanxing` after its first rejection (`bridge-lib/07-meters.sh`).

**Evidence, and its limits.** While the patch was in use, no raw telegram was
available: it rested on a single third-party report (forum.arturhome.pl, thread
"Licznik S34U28 od Taurona") and on the fork `zelo66/wmbusmeterCustom`. Since
then upstream's `sanxing` test has brought real records from such a meter,
re-encrypted under a made-up key. On that frame 3.0.0 with this patch and
`amiplus` gives the same fields and values as 3.1.1 with `sanxing`, which adds
`absolute_max_power_consumption_kw` and `fabrication_no`. Two golden fixtures
guard it: `tests/fixtures/kpl` (constructed) and `tests/fixtures/sanxing/real`.
