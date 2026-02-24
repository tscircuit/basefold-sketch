import { describe, it, expect, beforeAll } from "bun:test"
import { createJscadModule } from "../src/manifold/create-jscad-module"
import type { BasefoldGeom3, BasefoldGeom2 } from "../src/manifold/manifold-geom"

type JscadModule = Awaited<ReturnType<typeof createJscadModule>>
let mod: JscadModule

beforeAll(async () => {
  mod = await createJscadModule()
})

describe("booleans", () => {
  it("union two cubes", () => {
    const a = mod.primitives.cube({ size: 10 })
    const b = mod.primitives.cube({ size: 5 })
    const u = mod.booleans.union(a, b) as BasefoldGeom3
    expect(u.polygons.length).toBeGreaterThan(0)
    expect(u.volume()).toBeGreaterThanOrEqual(1000 - 1)
  })

  it("union array", () => {
    const a = mod.primitives.cube({ size: 10 })
    const b = mod.primitives.cube({ size: 5 })
    const u = mod.booleans.union([a, b]) as BasefoldGeom3
    expect(u.polygons.length).toBeGreaterThan(0)
  })

  it("subtract", () => {
    const cube = mod.primitives.cube({ size: 10 })
    const sphere = mod.primitives.sphere({ radius: 3 })
    const result = mod.booleans.subtract(cube, sphere) as BasefoldGeom3
    expect(result.volume()).toBeLessThan(1000)
    expect(result.volume()).toBeGreaterThan(0)
  })

  it("subtract preserves color", () => {
    const cube = mod.colors.colorize([1, 0, 0], mod.primitives.cube({ size: 10 }))
    const sphere = mod.primitives.sphere({ radius: 3 })
    const result = mod.booleans.subtract(cube, sphere) as BasefoldGeom3
    expect(result.color).toEqual([1, 0, 0])
  })
})

describe("transforms", () => {
  it("translate cube", () => {
    const cube = mod.primitives.cube({ size: 10 })
    const moved = mod.transforms.translate([5, 0, 0], cube) as BasefoldGeom3
    for (const poly of moved.polygons) {
      for (const v of poly.vertices) {
        expect(v[0]).toBeGreaterThanOrEqual(-0.01)
      }
    }
  })

  it("translate 2D", () => {
    const rect = mod.primitives.rectangle({ size: [10, 5] as [number, number] })
    const moved = mod.transforms.translate([5, 5, 0], rect) as BasefoldGeom2
    expect(moved.sides.length).toBeGreaterThan(0)
  })

  it("rotate", () => {
    const cube = mod.primitives.cube({ size: 10 })
    const r = mod.transforms.rotate([0, 0, Math.PI / 4], cube) as BasefoldGeom3
    expect(r.polygons.length).toBeGreaterThan(0)
  })

  it("rotateX/Y/Z", () => {
    const cube = mod.primitives.cube({ size: 10 })
    expect((mod.transforms.rotateX(Math.PI / 4, cube) as BasefoldGeom3).polygons.length).toBeGreaterThan(0)
    expect((mod.transforms.rotateY(Math.PI / 4, cube) as BasefoldGeom3).polygons.length).toBeGreaterThan(0)
    expect((mod.transforms.rotateZ(Math.PI / 4, cube) as BasefoldGeom3).polygons.length).toBeGreaterThan(0)
  })
})

describe("extrusions", () => {
  it("extrudeLinear polygon", () => {
    const poly = mod.primitives.polygon({
      points: [[-5, -5], [5, -5], [5, 5], [-5, 5]] as [number, number][],
    })
    const result = mod.extrusions.extrudeLinear({ height: 5 }, poly) as BasefoldGeom3
    expect(result.volume()).toBeCloseTo(500, 0)
  })

  it("extrudeLinear circle", () => {
    const circ = mod.primitives.circle({ radius: 5 })
    const result = mod.extrusions.extrudeLinear({ height: 10 }, circ) as BasefoldGeom3
    const expected = Math.PI * 25 * 10
    expect(Math.abs(result.volume() - expected) / expected).toBeLessThan(0.01)
  })

  it("extrudeRotate", () => {
    const poly = mod.primitives.polygon({
      points: [[3, -1], [5, -1], [5, 1], [3, 1]] as [number, number][],
    })
    const result = mod.extrusions.extrudeRotate({ angle: Math.PI * 2, segments: 32 }, poly) as BasefoldGeom3
    expect(result.volume()).toBeGreaterThan(0)
  })
})

describe("colors", () => {
  it("colorize 3D", () => {
    const cube = mod.primitives.cube({ size: 10 })
    const c = mod.colors.colorize([1, 0, 0], cube) as BasefoldGeom3
    expect(c.color).toEqual([1, 0, 0])
  })

  it("colorize 2D", () => {
    const rect = mod.primitives.rectangle({ size: [10, 5] as [number, number] })
    const c = mod.colors.colorize([0, 0, 1], rect) as BasefoldGeom2
    expect(c.color).toEqual([0, 0, 1])
  })
})

describe("hulls", () => {
  it("hull two cubes", () => {
    const a = mod.primitives.cube({ size: 2 })
    const b = mod.transforms.translate([10, 0, 0], mod.primitives.cube({ size: 2 }))
    const result = mod.hulls.hull(a, b) as BasefoldGeom3
    expect(result.volume()).toBeGreaterThan(8)
  })

  it("hullChain", () => {
    const a = mod.primitives.cube({ size: 2 })
    const b = mod.transforms.translate([5, 0, 0], mod.primitives.cube({ size: 2 }))
    const c = mod.transforms.translate([10, 0, 0], mod.primitives.cube({ size: 2 }))
    const result = mod.hulls.hullChain(a, b, c) as BasefoldGeom3
    expect(result.volume()).toBeGreaterThan(0)
  })
})

describe("maths", () => {
  it("mat4.create", () => {
    expect(mod.maths.mat4.create()).toEqual([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
  })

  it("bezier", () => {
    const curve = mod.maths.bezier.create([0, 0, 1, 1])
    expect(mod.maths.bezier.valueAt(0, curve)).toBeCloseTo(0, 5)
    expect(mod.maths.bezier.valueAt(1, curve)).toBeCloseTo(1, 5)
  })
})

describe("geometries", () => {
  it("geom2.fromPoints", () => {
    const g = mod.geometries.geom2.fromPoints(
      [[0, 0], [10, 0], [10, 10], [0, 10]] as [number, number][],
    ) as BasefoldGeom2
    expect(g.sides.length).toBeGreaterThan(0)
  })
})
