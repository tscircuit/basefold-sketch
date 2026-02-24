import { describe, it, expect, beforeAll } from "bun:test"
import { createJscadModule } from "../src/manifold/create-jscad-module"
import type { BasefoldGeom3, BasefoldGeom2 } from "../src/manifold/manifold-geom"

type JscadModule = Awaited<ReturnType<typeof createJscadModule>>
let mod: JscadModule

beforeAll(async () => {
  mod = await createJscadModule()
})

describe("constraint-built 3D primitives", () => {
  it("cube volume", () => {
    const g = mod.primitives.cube({ size: 10 }) as BasefoldGeom3
    expect(g.volume()).toBeCloseTo(1000, 0)
    expect(g.genus()).toBe(0)
  })

  it("cuboid volume", () => {
    const g = mod.primitives.cuboid({ size: [3, 4, 5] }) as BasefoldGeom3
    expect(g.volume()).toBeCloseTo(60, 0)
  })

  it("cylinder volume", () => {
    const g = mod.primitives.cylinder({ radius: 3, height: 10 }) as BasefoldGeom3
    expect(g.volume()).toBeCloseTo(Math.PI * 9 * 10, 0)
  })

  it("sphere volume", () => {
    const g = mod.primitives.sphere({ radius: 5 }) as BasefoldGeom3
    const expected = (4 / 3) * Math.PI * 125
    expect(Math.abs(g.volume() - expected) / expected).toBeLessThan(0.05)
    expect(g.genus()).toBe(0)
  })

  it("torus volume", () => {
    const g = mod.primitives.torus({ innerRadius: 3, outerRadius: 5 }) as BasefoldGeom3
    const expected = 2 * Math.PI * Math.PI * 4 * 1
    expect(Math.abs(g.volume() - expected) / expected).toBeLessThan(0.15)
  })
})

describe("imperative 3D primitives", () => {
  it("geodesicSphere volume", () => {
    const g = mod.primitives.geodesicSphere({ radius: 5, frequency: 10 }) as BasefoldGeom3
    const expected = (4 / 3) * Math.PI * 125
    expect(Math.abs(g.volume() - expected) / expected).toBeLessThan(0.05)
  })

  it("ellipsoid volume", () => {
    const g = mod.primitives.ellipsoid({ radius: [5, 3, 2] }) as BasefoldGeom3
    const expected = (4 / 3) * Math.PI * 5 * 3 * 2
    expect(Math.abs(g.volume() - expected) / expected).toBeLessThan(0.05)
  })

  it("roundedCuboid", () => {
    const g = mod.primitives.roundedCuboid({ size: [10, 10, 10], roundRadius: 1 }) as BasefoldGeom3
    expect(g.polygons.length).toBeGreaterThan(0)
    expect(g.genus()).toBe(0)
  })

  it("roundedCylinder", () => {
    const g = mod.primitives.roundedCylinder({ radius: 5, height: 10, roundRadius: 1 }) as BasefoldGeom3
    expect(g.polygons.length).toBeGreaterThan(0)
  })

  it("cylinderElliptic", () => {
    const g = mod.primitives.cylinderElliptic({ height: 10, startRadius: [3, 5], endRadius: [3, 5] }) as BasefoldGeom3
    expect(g.polygons.length).toBeGreaterThan(0)
  })
})

describe("2D shapes", () => {
  it("polygon", () => {
    const g = mod.primitives.polygon({
      points: [[-5, -5], [5, -5], [5, 5], [-5, 5]] as [number, number][],
    }) as BasefoldGeom2
    expect(g.sides.length).toBeGreaterThan(0)
  })

  it("rectangle", () => {
    const g = mod.primitives.rectangle({ size: [10, 5] as [number, number] }) as BasefoldGeom2
    expect(g.sides.length).toBeGreaterThan(0)
  })

  it("circle", () => {
    const g = mod.primitives.circle({ radius: 5 }) as BasefoldGeom2
    expect(g.sides.length).toBeGreaterThan(0)
  })
})

describe("BasefoldGeom3 API", () => {
  it("volume, surfaceArea, genus", () => {
    const g = mod.primitives.cube({ size: 2 }) as BasefoldGeom3
    expect(g.volume()).toBeCloseTo(8, 0)
    expect(g.surfaceArea()).toBeCloseTo(24, 0)
    expect(g.genus()).toBe(0)
  })

  it("polygons for Three.js rendering", () => {
    const g = mod.primitives.cube({ size: 1 }) as BasefoldGeom3
    expect(g.polygons.length).toBe(12)
    for (const p of g.polygons) {
      expect(p.vertices.length).toBe(3)
    }
  })

  it("withColor", () => {
    const g = mod.primitives.cube({ size: 1 }) as BasefoldGeom3
    const colored = g.withColor([1, 0, 0])
    expect(colored.color).toEqual([1, 0, 0])
    expect(g.color).toBeUndefined()
  })
})
