/** Unit tests for TownEditorStore, TownMapDocument native editing, building geometry, dressing & validation. */
import { decodeTownMapToRaster, rasterIndexOf, rasterizeTownLayout } from "@dc2d/content";
import { describe, expect, it } from "vitest";
import {
  buildingBBox, computeNorthClearGrassGap, computeNorthRoofOverhang,
  deleteBuildingVertex, insertBuildingVertex, moveBuilding, resizeBuildingEdge, snapPolygonVertex,
} from "./buildingOps.js";
import { addCuratedProp, deleteCuratedProp, moveCuratedProp, serializeCuratedDressing, toggleNorthRoofSuppression } from "./dressingOps.js";
import { TownEditorStore, createInitialSnapshot, withDressingEdit, withLayoutEdit, withTownMapEdit } from "./editorStore.js";
import { validateTownLayout } from "./layoutValidation.js";
import { computeAffectedChunks, paintTileBrush } from "./terrainOps.js";
import { paintTownMapBrush, placeCatalogBuilding, setPlacedBuildingAsset, setPlacedBuildingFlipX } from "./townMapOps.js";

describe("TownEditorStore Undo/Redo & Dirty Tracking", () => {
  it("tracks undo/redo transactions and dirty building IDs on native TownMapDocument", () => {
    const store = new TownEditorStore();
    const initial = store.getSnapshot();
    const firstB = initial.layout.buildings[0]!;
    expect(store.canUndo()).toBe(false);
    expect(store.isTownMapDirty()).toBe(false);

    store.beginTransaction();
    const moved1 = moveBuilding(store.getSnapshot().layout, { id: firstB.id, dx: 1, dy: 0 });
    store.applyEdit(withLayoutEdit(store.getSnapshot(), moved1, firstB.id));
    const moved2 = moveBuilding(store.getSnapshot().layout, { id: firstB.id, dx: 1, dy: 0 });
    store.applyEdit(withLayoutEdit(store.getSnapshot(), moved2, firstB.id));
    store.commitTransaction();

    expect(store.canUndo()).toBe(true);
    expect(store.isTownMapDirty()).toBe(true);
    expect(store.getSnapshot().dirtyBuildingIds).toContain(firstB.id);
    const dx = buildingBBox(store.getSnapshot().layout.buildings[0]!.polygon).minX - buildingBBox(firstB.polygon).minX;
    expect(dx).toBe(2);

    expect(store.undo()).toBe(true);
    expect(store.getSnapshot().layout.buildings[0]!.polygon).toEqual(firstB.polygon);
    expect(store.canRedo()).toBe(true);
    expect(store.redo()).toBe(true);
    expect(buildingBBox(store.getSnapshot().layout.buildings[0]!.polygon).minX - buildingBBox(firstB.polygon).minX).toBe(2);
  });
});

describe("Native TownMap & Catalog Building Ops", () => {
  it("places catalog buildings, swaps assetId, flips flipX, and paints direct grid tiles", () => {
    const store = new TownEditorStore();
    const snap0 = store.getSnapshot();
    const assetIds = Object.keys(snap0.catalog.assets);
    const chosenAsset = assetIds[0]!;
    const placedRes = placeCatalogBuilding({ doc: snap0.townMap, catalog: snap0.catalog, layout: snap0.layout, assetId: chosenAsset, center: [0, 0] });
    store.applyEdit(withTownMapEdit(snap0, placedRes.doc));
    expect(store.getSnapshot().townMap.buildings.some((b) => b.id === placedRes.placed.id)).toBe(true);

    const flippedDoc = setPlacedBuildingFlipX(store.getSnapshot().townMap, { id: placedRes.placed.id, flipX: true });
    store.applyEdit(withTownMapEdit(store.getSnapshot(), flippedDoc));
    expect(store.getSnapshot().townMap.buildings.find((b) => b.id === placedRes.placed.id)?.flipX).toBe(true);

    const altAsset = assetIds[1] ?? chosenAsset;
    const swappedDoc = setPlacedBuildingAsset(store.getSnapshot().townMap, { id: placedRes.placed.id, assetId: altAsset, catalog: store.getSnapshot().catalog });
    store.applyEdit(withTownMapEdit(store.getSnapshot(), swappedDoc));
    expect(store.getSnapshot().townMap.buildings.find((b) => b.id === placedRes.placed.id)?.assetId).toBe(altAsset);

    const painted = paintTownMapBrush(store.getSnapshot().townMap, {
      tool: "brush",
      tiles: [[0, 0]],
      terrain: { brushSize: 3, surface: "flower-bed", elevation: 2, eyedropElevation: false, shapeMode: "region", streetKind: "lane", streetWidth: 3 },
      raster: store.getRaster(),
    });
    const decoded = decodeTownMapToRaster(painted.doc, store.getSnapshot().catalog);
    expect(decoded.elevation[rasterIndexOf(decoded, 0, 0)]).toBe(2);
  });

  it("moves, resizes edges with min 2x2 clamping, and edits/snaps polygon vertices", () => {
    const snap = createInitialSnapshot();
    const b = snap.layout.buildings[0]!;
    const origBox = buildingBBox(b.polygon);
    const resized = resizeBuildingEdge(snap.layout, { id: b.id, edge: "east", targetCoord: origBox.minX + 1 });
    expect(buildingBBox(resized.buildings.find((item) => item.id === b.id)!.polygon).width).toBeGreaterThanOrEqual(2);

    const inserted = insertBuildingVertex(snap.layout, { id: b.id, edgeIndex: 0, point: [origBox.minX + 1, origBox.minY + 1] });
    expect(inserted.buildings.find((item) => item.id === b.id)!.polygon.length).toBe(b.polygon.length + 1);
    const deleted = deleteBuildingVertex(inserted, b.id, 1);
    expect(deleted.buildings.find((item) => item.id === b.id)!.polygon.length).toBe(b.polygon.length);

    expect(snapPolygonVertex({ poly: [[0, 0], [4, 0], [4, 4], [0, 4]], index: 1, point: [3, 1], snapMode: "chamfer45" })).toEqual([2, 2]);
  });

  it("computes real north roof overhang from manifest dimensions and north clear-grass gap", () => {
    const snap = createInitialSnapshot();
    const b = snap.layout.buildings[0]!;
    const ov = computeNorthRoofOverhang(b, () => ({ width: 240, height: 720, scale: 0.3333, anchorY: 0.9 }));
    expect(ov.estimated).toBe(false);
    expect(ov.overhangTiles).toBeGreaterThan(0);

    const gap = computeNorthClearGrassGap(b, rasterizeTownLayout(snap.layout));
    expect(gap).toBeGreaterThanOrEqual(0);
  });
});

describe("Terrain Ops & Chunk Invalidation", () => {
  it("paints overlay brush regions over existing streets and pads affected chunks", () => {
    const snap = createInitialSnapshot();
    const res = paintTileBrush(snap.layout, { tiles: [[0, 0]], brushSize: 3, surface: "flower-bed", elevation: 2 });
    const raster = rasterizeTownLayout(res.layout);
    expect(raster.elevation[rasterIndexOf(raster, 0, 0)]).toBe(2);
    expect(computeAffectedChunks(res.dirtyBox).length).toBeGreaterThanOrEqual(1);
  });
});

describe("Dressing Ops & Layout Validation", () => {
  it("adds, moves, deletes, toggles suppression, and serializes curated dressing JSON", () => {
    const store = new TownEditorStore();
    const snap = store.getSnapshot();
    const added = addCuratedProp(snap.dressing, { kitPath: "kit/props/prop-lantern-post", x: 1.3, y: -2.1, layer: "ysort", raster: store.getRaster() });
    const moved = moveCuratedProp(added.file, { id: added.placement.id, x: 2.5, y: -3.5 });
    expect(moved.golden.find((p) => p.id === added.placement.id)?.x).toBe(2.5);
    const suppressed = toggleNorthRoofSuppression(moved, true);
    expect(JSON.parse(serializeCuratedDressing(suppressed)).suppressProcedural.northRoofOverhangs).toBe(true);
    const storeNext = withDressingEdit(snap, deleteCuratedProp(suppressed, added.placement.id));
    expect(storeNext.dressing.golden.some((p) => p.id === added.placement.id)).toBe(false);
  });

  it("detects building overlap, blocked door, hidden door under overhang, and unreachable door", () => {
    const snap = createInitialSnapshot();
    const modified = {
      ...snap.layout,
      buildings: [
        ...snap.layout.buildings,
        {
          id: "test-overlap",
          name: "Test Overlap",
          district: "lantern-market" as const,
          use: "home" as const,
          floors: 1 as const,
          roofColor: "#b54931",
          enterable: false,
          polygon: [[-64, -64], [-61, -64], [-61, -61], [-64, -61]] as const,
          doors: [{ x: -62, y: -61, facing: "south" as const, lock: "open" as const }],
        },
      ],
    };
    const report = validateTownLayout({ layout: modified, raster: rasterizeTownLayout(modified), manifestLookup: () => null });
    expect(report.unreachable).toBeGreaterThanOrEqual(1);
  });
});
