import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { webcrypto } from "node:crypto";
import test from "node:test";

import { buildLayout, loadLayoutDefinition, normalizeLayerData } from "../src/layout_catalog.js";
import { calcCanvasGeometry } from "../src/layout_geometry.js";
import {
  CustomLayoutController,
} from "../src-mobile/custom_layouts.js";
import {
  createLayoutPresentation,
  createMobileLayoutCatalog,
  MobileLayoutViewerModel,
} from "../src-mobile/layout_viewer_model.js";

// Keyboard Helper-owned 42-key split layout; see tests/fixtures/README.md.
const splitLayout = JSON.parse(await readFile(new URL("./fixtures/layouts/split-layout-42.json", import.meta.url), "utf8"));

const comboSemantics = [
  { id: 1, positions: [1, 2], code: "Escape" },
  { id: 2, positions: [15, 16], code: "Return" },
  { id: 3, positions: [19, 20], code: "Return" },
  { id: 4, positions: [27, 28], code: "Backspace" },
  { id: 5, positions: [31, 32], code: "Backspace" },
  { id: 6, positions: [40, 41], code: "" },
  { id: 7, positions: [36, 37], code: "" },
];

test("split-layout combos keep their identities and coordinate aliases resolve to their positions", () => {
  assert.deepEqual(splitLayout.combos.map(({ id, positions, code }) => ({ id, positions, code })), comboSemantics);
  for (const combo of splitLayout.combos) {
    const first = splitLayout.keyPositions[combo.positions[0]];
    const second = splitLayout.keyPositions[combo.positions[1]];
    assert.deepEqual(combo.key1, { row: first.row, col: first.col }, `combo ${combo.id} key1`);
    assert.deepEqual(combo.key2, { row: second.row, col: second.col }, `combo ${combo.id} key2`);
  }
});

test("rotated 1.5u height retains the complete shared canvas bounds", () => {
  const geometry = calcCanvasGeometry(
    [{ row: 0, col: 0, h: 1.5, angle: 90 }],
    { w: 57, h: 45, gap: 10 },
  );
  assert.ok(Math.abs(geometry.originX - (-7.75)) < 1e-9);
  assert.ok(Math.abs(geometry.originY - 7.75) < 1e-9);
  assert.ok(Math.abs(geometry.width - 72.5) < 1e-9);
  assert.ok(Math.abs(geometry.height - 57) < 1e-9);
});

class MemoryAdapter {
  constructor(content) {
    this.available = true;
    this.content = content;
    this.records = [];
    this.selection = null;
  }
  async pickLayout() { return { cancelled: false, content: this.content }; }
  async listRecords() { return { records: this.records, diagnostics: [] }; }
  async readSelection() { return { selection: this.selection, diagnostic: null }; }
  async writeRecord(value) { this.records = [{ ...value }]; }
  async writeSelection(value) { this.selection = { ...value }; }
  async removeRecord(id) { this.records = this.records.filter((record) => record.id !== id); }
}

test("desktop external and mobile custom presentations of the split layout preserve geometry", async () => {
  const urlApi = {
    createObjectURL: () => "blob:split-layout-test",
    revokeObjectURL: () => {},
  };
  const external = await loadLayoutDefinition("split-layout-42", "/split-layout-42.json", {
    readExternal: async () => JSON.stringify(splitLayout),
    urlApi,
  });
  assert.equal(external.error, null);
  assert.ok(external.definition);

  const layers = normalizeLayerData(external.definition.keyLayers);
  const desktop = buildLayout(external.definition, layers.layers);
  const desktopGeometry = calcCanvasGeometry(external.definition.keyPositions, external.definition.keySize);

  const viewer = new MobileLayoutViewerModel({ definitions: {}, order: [] });
  const controller = new CustomLayoutController(viewer, new MemoryAdapter(JSON.stringify(splitLayout)), {
    bundledDefinitions: {},
    bundledOrder: [],
    defaultLayoutKey: "",
    crypto: webcrypto,
    randomUUID: () => "11111111-1111-4111-8111-111111111111",
    urlApi,
    Blob,
  });
  await controller.initialize();
  const imported = await controller.importLayout();
  assert.equal(imported.status, "imported");

  const mobile = viewer.snapshot().presentation;
  assert.ok(mobile);
  assert.deepEqual(mobile.keys.map(({ row, col, widthUnits, heightUnits, angle }) => ({
    row, col, w: widthUnits, h: heightUnits, angle,
  })), desktop.keys.map((key) => ({
    row: key.row,
    col: key.col,
    w: key.w ?? 1,
    h: key.h ?? 1,
    angle: key.angle ?? 0,
  })));
  assert.deepEqual(
    { width: mobile.width, height: mobile.height, origin: mobile.origin },
    { width: desktopGeometry.width, height: desktopGeometry.height, origin: { x: desktopGeometry.originX, y: desktopGeometry.originY } },
  );
  assert.deepEqual(
    viewer.catalog.definitions[`custom:${imported.record.id}`].combos.map(({ id, positions, code }) => ({ id, positions, code })),
    comboSemantics,
  );
});

test("custom catalog presentation accepts the split-layout definition without bundling it", () => {
  const catalog = createMobileLayoutCatalog({
    definitions: {},
    order: [],
    defaultLayoutKey: "",
    customRecords: [{ id: "22222222-2222-4222-8222-222222222222", definition: splitLayout }],
  });
  assert.deepEqual(catalog.layouts.map(({ source, custom }) => ({ source, custom })), [{ source: "custom", custom: true }]);
  assert.equal(catalog.layouts[0].name, "Corney (split) (Custom)");
  const presentation = createLayoutPresentation(catalog.definitions["custom:22222222-2222-4222-8222-222222222222"], 0);
  assert.equal(presentation.keys.length, 42);
  for (const index of [38, 39]) {
    assert.equal(presentation.keys[index].heightUnits, splitLayout.keyPositions[index].h ?? 1);
    assert.equal(presentation.keys[index].angle, splitLayout.keyPositions[index].angle);
  }
});
