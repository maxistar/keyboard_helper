# Golden product fixtures

These files are reviewed examples of supported Keyboard Helper metadata. Tests
should reuse them before inventing a private schema variant.

- `layouts/` contains minimal layouts that preserve the same positional,
  ordered-layer, code-derived self-test, combo/chord, BLE, and input-source
  shapes as production layouts.
  `layouts/split-layout-42.json` is a full-size 42-key split layout (combos, thumb fan,
  image legends, macOS/X11/Windows input-source sync) frozen from a real external layout. It is
  owned by Keyboard Helper and is intentionally not synchronized with any other project.
- `configs/` contains startup, external-layout, and intentionally invalid draft
  configurations.
- `ble/` contains transport-state examples and reviewed Keyboard Helper BLE v1 capability/event
  frames; no physical BLE device is required.
- `inline_layout_assets.mjs` provides reviewed text and image-bearing JSON fixtures for the shared
  inline asset format.
- `future/` reserves versioned locations for approved analytics, lesson, mobile,
  and BLE-event contracts. Files there are documentation until the owning
  OpenSpec change defines their runtime schema.

Changing a fixture is a contract change: update every consumer and keep the
invalid examples invalid for the documented reason.
