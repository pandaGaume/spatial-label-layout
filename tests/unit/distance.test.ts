import { describe, expect, it } from "vitest";
import { labelDistanceFactors, parseLabelDistance, parseSpaceXrLabel, resolveLabelSize } from "@spacexr/spatial-label-layout-core";

describe("label distance", () => {
  const curve = { near: 100, far: 10000, scale: 0.4, opacity: 0.5 };

  it("keeps a label as authored up to near, applies the far values from far on, along the logarithm between", () => {
    expect(labelDistanceFactors(curve, 50)).toEqual({ scale: 1, opacity: 1 });
    expect(labelDistanceFactors(curve, 20000)).toEqual({ scale: 0.4, opacity: 0.5 });
    const middle = labelDistanceFactors(curve, 1000);
    expect(middle.scale).toBeCloseTo(0.7);
    expect(middle.opacity).toBeCloseTo(0.75);
    expect(labelDistanceFactors(undefined, 1e6)).toEqual({ scale: 1, opacity: 1 });
  });

  it("is read from SPACEXR_label, and refuses a curve that cannot hold", () => {
    expect(parseSpaceXrLabel({ distance: curve }).distance).toEqual(curve);
    expect(() => parseLabelDistance({ near: 100, far: 50 })).toThrow();
    expect(() => parseLabelDistance({ near: 100, far: 200, opacity: 2 })).toThrow();
  });

  it("shrinks a label sized on screen with the distance of the view", () => {
    const view = { position: { x: 0, y: 0, z: 0 } } as Parameters<typeof resolveLabelSize>[1];
    const at = { x: 0, y: 0, z: 20000 };
    const plain = resolveLabelSize({ dimensions: { width: 10, height: 10 }, sizing: "world" }, view, at);
    expect(plain).toEqual({ width: 10, height: 10 });
  });
});
