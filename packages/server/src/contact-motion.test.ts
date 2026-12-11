import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Mesh, Vector3 } from "three";
import { entryRelief, travelElevation, wristTurn } from "../web/stage/contact-motion.js";
import { NeedleLayer, type NeedleSpec } from "../web/stage/needles.js";

const spec = (): NeedleSpec => ({ id: "contact", target: "sim", length: 0.04, diameterMm: 0.25,
  depthCm: 1.8, angleDeg: 35, azimuthDeg: 45, site: { p: new Vector3(0, 0.81, 0),
    n: new Vector3(0, 1, 0), uDir: new Vector3(1, 0, 0), vDir: new Vector3(0, 0, 1), bare: true } });

describe("contact mechanics in presentation space", () => {
  beforeEach(() => vi.stubGlobal("document", { createElement: () => ({ getContext: () => ({
    fillRect() {}, createRadialGradient: () => ({ addColorStop() {} }),
  }) }) }));
  afterEach(() => vi.unstubAllGlobals());

  it("leaves the full taper exposed throughout approach and across the surface", () => {
    const layer = new NeedleLayer(), needle = spec();
    layer.sync([needle], 0, true);
    const tip = layer.group.getObjectByName("needle-tip") as Mesh;
    const inside = layer.group.getObjectByName("internal-shaft") as Mesh;
    const shaft = layer.group.getObjectByName("external-shaft")!.children[0] as Mesh;
    for (const t of [0, 0.18, 0.45, 0.46, 0.47, 0.48, 0.6, 0.9, 1]) {
      layer.progress(needle.id, "insert", t);
      const { point, axis } = layer.grip(needle.id)!;
      const origin = tip.getWorldPosition(new Vector3());
      const axial = (p: Vector3) => p.sub(origin).dot(axis);
      const end = axial(tip.localToWorld(new Vector3(0, 0.0016, 0)));
      const first = axial(shaft.localToWorld(shaft.getVertexPosition(0, new Vector3())));
      if (inside.visible) {
        expect(axial(inside.localToWorld(new Vector3()))).toBeCloseTo(end, 8);
        expect(axial(inside.localToWorld(new Vector3(0, 1, 0)))).toBeCloseTo(first, 8);
      } else expect(first).toBeCloseTo(end, 8);
      expect(axial(point)).toBeCloseTo(needle.length + 0.0125, 8);
    }
    layer.clear();
  });

  it("projects the actual shaft onto the breathing surface and clears cues off skin", () => {
    const layer = new NeedleLayer(), needle = spec(), skin = needle.site;
    let rise = 0;
    skin.currentSurface = () => ({ ...skin, p: skin.p.clone().addScaledVector(skin.n, rise) });
    layer.sync([needle], 0, true);
    layer.progress(needle.id, "insert", 0.3);
    expect(layer.contact(needle.id)).toBeNull();
    layer.progress(needle.id, "insert", 1);
    const { point, axis } = layer.grip(needle.id)!;
    for (rise of [0, -0.001, 0.001]) {
      const at = layer.contact(needle.id)!;
      expect(at.relief).toBeGreaterThan(0);
      expect(at.point.y).toBeCloseTo(skin.p.y + rise, 9);
      expect(at.point.clone().sub(point).cross(axis).length()).toBeLessThan(1e-8);
    }
    skin.bare = false;
    expect(layer.contact(needle.id)).toBeNull();
    skin.bare = true;
    layer.sync([], 100, true);
    layer.progress(needle.id, "remove", 1, undefined, true);
    expect(layer.contact(needle.id)).toBeNull();
    layer.clear();
  });

  it("loads, yields and relaxes symmetrically in time without integration or a sign flip in air", () => {
    expect(entryRelief(-0.003, true, 0)).toBe(0);
    expect(entryRelief(0, false, 0)).toBe(0);
    expect(entryRelief(0.00065, false, 0)).toBeGreaterThan(entryRelief(0.005, false, 0));
    expect(entryRelief(0.00065, true, 0)).toBeLessThan(0);
    expect(entryRelief(0.02, false, 0.002)).toBeLessThan(entryRelief(0.02, false, -0.002));
    for (const end of [0, 1]) expect(travelElevation(55, end, true)).toBe(55);
    expect(travelElevation(55, 0.5, true)).toBeLessThan(55);
    expect(travelElevation(55, 0.5, false)).toBeGreaterThan(55);
  });

  it("takes up rotation without reversing beyond a quarter turn or winding the forearm indefinitely", () => {
    let previous = 0;
    for (let i = 1; i <= 200; i++) {
      const angle = i * Math.PI / 40;
      const turn = wristTurn(angle);
      expect(turn).toBeGreaterThanOrEqual(previous);
      expect(turn).toBeLessThanOrEqual(0.048);
      expect(wristTurn(-angle)).toBeCloseTo(-turn, 10);
      previous = turn;
    }
  });
});
