/**
 * Creates a JSCADModule-compatible adapter backed by manifold-3d, with
 * constraint-built primitives using basefold-sketch shapes.
 *
 * Usage:
 *   import { createJscadModule } from "@basefold/sketch"
 *   const module = await createJscadModule()
 *   // module.primitives.cube({ size: 10 })  → BasefoldGeom3
 *
 * Only @basefold/sketch depends on manifold-3d. Consumers depend on
 * @basefold/sketch only.
 */

import { Sketch } from "../Sketch"
import * as shapes from "../shapes"
import { sketchToCrossSection } from "./extrude"
import { BasefoldGeom3, BasefoldGeom2 } from "./manifold-geom"

// ---------------------------------------------------------------------------
// WASM singleton (dynamic import keeps manifold-3d truly optional)
// ---------------------------------------------------------------------------

let _wasm: any = null

export async function initManifold(): Promise<any> {
  if (_wasm) return _wasm
  const Module = (await import("manifold-3d")).default
  _wasm = await Module()
  _wasm.setup()
  return _wasm
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function normalizeSize(
  size: number | [number, number, number],
): [number, number, number] {
  if (typeof size === "number") return [size, size, size]
  return size
}

function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI
}

function deduplicatePoints(points: [number, number][]): [number, number][] {
  if (points.length < 2) return points
  const eps = 1e-10
  const result: [number, number][] = [points[0]!]
  for (let i = 1; i < points.length; i++) {
    const prev = result[result.length - 1]!
    const curr = points[i]!
    const dx = curr[0] - prev[0]
    const dy = curr[1] - prev[1]
    if (dx * dx + dy * dy > eps) {
      result.push(curr)
    }
  }
  if (result.length > 1) {
    const first = result[0]!
    const last = result[result.length - 1]!
    const dx = last[0] - first[0]
    const dy = last[1] - first[1]
    if (dx * dx + dy * dy <= eps) {
      result.pop()
    }
  }
  if (result.length < 3) {
    throw new Error(
      "Polygon must have at least 3 distinct points after deduplication",
    )
  }
  return result
}

function binomial(n: number, k: number): number {
  if (k === 0 || k === n) return 1
  let result = 1
  for (let i = 0; i < k; i++) {
    result = (result * (n - i)) / (i + 1)
  }
  return result
}

function unwrapCrossSection(geometry: any): any {
  if (Array.isArray(geometry)) {
    if (geometry.length === 1) return unwrapCrossSection(geometry[0])
    const sections = geometry.map((g: any) => unwrapCrossSection(g))
    let result = sections[0]
    for (let i = 1; i < sections.length; i++) {
      result = result.add(sections[i])
    }
    return result
  }
  if (geometry._crossSection) return geometry._crossSection
  if (geometry._manifold) {
    return geometry._manifold.project()
  }
  throw new Error("Cannot extract cross-section from geometry")
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

export async function createJscadModule() {
  const wasm = await initManifold()
  const { Manifold, CrossSection } = wasm

  // -----------------------------------------------------------------------
  // Sketch helpers — shapes have correct initial geometry so no solver
  // call is needed for fully-specified shapes.
  // -----------------------------------------------------------------------

  function sketchExtrude(
    buildFn: (s: InstanceType<typeof Sketch>) => void,
    height: number,
    center = true,
  ): BasefoldGeom3 {
    const sketch = new Sketch()
    buildFn(sketch)
    const cs = sketchToCrossSection(sketch, wasm as any)
    return new BasefoldGeom3(
      cs.extrude(height, undefined, undefined, undefined, center),
    )
  }

  function sketchRevolve(
    buildFn: (s: InstanceType<typeof Sketch>) => void,
    degrees = 360,
    segments?: number,
  ): BasefoldGeom3 {
    const sketch = new Sketch()
    buildFn(sketch)
    const cs = sketchToCrossSection(sketch, wasm as any)
    return new BasefoldGeom3(cs.revolve(segments, degrees))
  }

  // -----------------------------------------------------------------------
  // Module
  // -----------------------------------------------------------------------

  return {
    // =====================================================================
    // PRIMITIVES
    // =====================================================================
    primitives: {
      // ----- Constraint-built primitives -----

      cube({ size }: { size: number | [number, number, number] }) {
        const [sx, sy, sz] = normalizeSize(size)
        return sketchExtrude((s) => {
          s.add(new shapes.Rectangle({ name: "face", width: sx, height: sy }))
        }, sz)
      },

      cuboid({ size }: { size: number | [number, number, number] }) {
        const [sx, sy, sz] = normalizeSize(size)
        return sketchExtrude((s) => {
          s.add(new shapes.Rectangle({ name: "face", width: sx, height: sy }))
        }, sz)
      },

      cylinder({ radius, height }: { radius: number; height: number }) {
        return sketchExtrude((s) => {
          s.add(new shapes.Circle({ name: "profile", radius }))
        }, height)
      },

      sphere({ radius, segments }: { radius: number; segments?: number }) {
        // Semicircle profile → revolve 360°
        const n = Math.max(8, segments || 32)
        const halfN = Math.ceil(n / 2)
        const points: [number, number][] = []

        for (let i = 0; i <= halfN; i++) {
          const angle = -Math.PI / 2 + Math.PI * (i / halfN)
          points.push([
            radius * Math.cos(angle),
            radius * Math.sin(angle),
          ])
        }

        const cs = new CrossSection([points])
        return new BasefoldGeom3(cs.revolve(n))
      },

      torus({
        innerRadius,
        outerRadius,
        innerSegments,
        outerSegments,
      }: {
        innerRadius: number
        outerRadius: number
        innerSegments?: number
        outerSegments?: number
        innerRotation?: number
        outerRotation?: number
        startAngle?: number
      }) {
        const tubeR = (outerRadius - innerRadius) / 2
        const centerR = (innerRadius + outerRadius) / 2
        const cs = CrossSection.circle(tubeR, innerSegments || 0)
        const translated = cs.translate([centerR, 0])
        return new BasefoldGeom3(translated.revolve(outerSegments || 0))
      },

      // ----- Imperative primitives -----

      geodesicSphere({
        radius,
        frequency,
      }: {
        radius: number
        frequency: number
      }) {
        return new BasefoldGeom3(Manifold.sphere(radius, frequency * 4))
      },

      ellipsoid({ radius }: { radius: [number, number, number] }) {
        const [rx, ry, rz] = radius
        const maxR = Math.max(rx, ry, rz)
        return new BasefoldGeom3(
          Manifold.sphere(maxR, 0).scale([rx / maxR, ry / maxR, rz / maxR]),
        )
      },

      roundedCuboid({
        size,
        roundRadius,
      }: {
        size: number | [number, number, number]
        roundRadius: number
      }) {
        const [sx, sy, sz] = normalizeSize(size)
        const r = Math.min(roundRadius, sx / 2, sy / 2, sz / 2)
        if (r <= 0) {
          return new BasefoldGeom3(Manifold.cube([sx, sy, sz], true))
        }
        const hx = sx / 2 - r
        const hy = sy / 2 - r
        const hz = sz / 2 - r
        const corners: any[] = []
        for (const dx of [-1, 1]) {
          for (const dy of [-1, 1]) {
            for (const dz of [-1, 1]) {
              corners.push(
                Manifold.sphere(r, 16).translate(dx * hx, dy * hy, dz * hz),
              )
            }
          }
        }
        return new BasefoldGeom3(Manifold.hull(corners))
      },

      roundedCylinder({
        radius,
        height,
        roundRadius,
      }: {
        radius: number
        height: number
        roundRadius: number
      }) {
        const r = Math.min(roundRadius, radius, height / 2)
        if (r <= 0) {
          return new BasefoldGeom3(
            Manifold.cylinder(height, radius, -1, 0, true),
          )
        }
        const segs = 8
        const points: [number, number][] = []
        for (let i = 0; i <= segs; i++) {
          const angle = -Math.PI / 2 + (Math.PI / 2) * (i / segs)
          points.push([
            radius - r + r * Math.cos(angle),
            -height / 2 + r + r * Math.sin(angle),
          ])
        }
        for (let i = 0; i <= segs; i++) {
          const angle = (Math.PI / 2) * (i / segs)
          points.push([
            radius - r + r * Math.cos(angle),
            height / 2 - r + r * Math.sin(angle),
          ])
        }
        points.push([0, height / 2])
        points.push([0, -height / 2])
        const cs = new CrossSection([points])
        return new BasefoldGeom3(cs.revolve())
      },

      cylinderElliptic({
        height,
        startRadius,
        endRadius,
      }: {
        height: number
        startRadius?: [number, number]
        endRadius?: [number, number]
        startAngle?: number
        endAngle?: number
      }) {
        const sr = startRadius || [1, 1]
        const er = endRadius || sr
        const avgStartR = (sr[0] + sr[1]) / 2
        const avgEndR = (er[0] + er[1]) / 2
        const m = Manifold.cylinder(height, avgStartR, avgEndR, 0, true)
        if (sr[0] !== sr[1]) {
          const ratio = sr[1] / sr[0]
          return new BasefoldGeom3(m.scale([1, ratio, 1]))
        }
        return new BasefoldGeom3(m)
      },

      // ----- 2D shapes -----

      polygon({ points }: { points: [number, number][] }) {
        return new BasefoldGeom2(
          new CrossSection([deduplicatePoints(points)], "EvenOdd"),
        )
      },

      rectangle({ size }: { size: [number, number] }) {
        return new BasefoldGeom2(CrossSection.square(size, true))
      },

      circle({ radius }: { radius: number }) {
        return new BasefoldGeom2(CrossSection.circle(radius))
      },
    },

    // =====================================================================
    // BOOLEANS
    // =====================================================================
    booleans: {
      union(...argsOrArray: any[]) {
        let geoms: any[]
        if (
          argsOrArray.length === 1 &&
          Array.isArray(argsOrArray[0])
        ) {
          geoms = argsOrArray[0]
        } else {
          geoms = argsOrArray
        }
        if (geoms.length === 0) {
          return new BasefoldGeom3(Manifold.cube([0, 0, 0], true))
        }
        if (geoms.length === 1) return geoms[0]
        let result = geoms[0]._manifold
        for (let i = 1; i < geoms.length; i++) {
          result = result.add(geoms[i]._manifold)
        }
        return new BasefoldGeom3(result)
      },

      subtract(base: any, others: any) {
        const otherArray = Array.isArray(others) ? others : [others]
        let result = base._manifold
        for (const o of otherArray) {
          result = result.subtract(o._manifold)
        }
        return new BasefoldGeom3(result, base._color)
      },
    },

    // =====================================================================
    // TRANSFORMS
    // =====================================================================
    transforms: {
      translate(vector: [number, number, number], object: any) {
        if (object._manifold) {
          return new BasefoldGeom3(
            object._manifold.translate(vector),
            object._color,
          )
        }
        if (object._crossSection) {
          return new BasefoldGeom2(
            object._crossSection.translate([vector[0], vector[1]]),
            object._color,
          )
        }
        throw new Error("translate: unsupported geometry type")
      },

      rotate(angles: any, object: any) {
        const a = Array.isArray(angles)
          ? angles
          : [angles.x, angles.y, angles.z]
        const deg: [number, number, number] = [
          radToDeg(a[0]),
          radToDeg(a[1]),
          radToDeg(a[2]),
        ]
        if (object._manifold) {
          return new BasefoldGeom3(
            object._manifold.rotate(deg),
            object._color,
          )
        }
        if (object._crossSection) {
          return new BasefoldGeom2(
            object._crossSection.rotate(deg[2]),
            object._color,
          )
        }
        throw new Error("rotate: unsupported geometry type")
      },

      rotateX(angle: number, object: any) {
        if (object._manifold) {
          return new BasefoldGeom3(
            object._manifold.rotate([radToDeg(angle), 0, 0]),
            object._color,
          )
        }
        return object
      },

      rotateY(angle: number, object: any) {
        if (object._manifold) {
          return new BasefoldGeom3(
            object._manifold.rotate([0, radToDeg(angle), 0]),
            object._color,
          )
        }
        return object
      },

      rotateZ(angle: number, object: any) {
        if (object._manifold) {
          return new BasefoldGeom3(
            object._manifold.rotate([0, 0, radToDeg(angle)]),
            object._color,
          )
        }
        if (object._crossSection) {
          return new BasefoldGeom2(
            object._crossSection.rotate(radToDeg(angle)),
            object._color,
          )
        }
        return object
      },
    },

    // =====================================================================
    // EXTRUSIONS
    // =====================================================================
    extrusions: {
      extrudeLinear(
        { height, twistAngle, twistSteps }: any,
        geometry: any,
      ) {
        const cs = unwrapCrossSection(geometry)
        const twistDeg = twistAngle ? radToDeg(twistAngle) : undefined
        return new BasefoldGeom3(cs.extrude(height, twistSteps, twistDeg))
      },

      extrudeRotate({ angle, segments }: any, geometry: any) {
        const cs = unwrapCrossSection(geometry)
        const angleDeg = radToDeg(angle)
        return new BasefoldGeom3(cs.revolve(segments || 0, angleDeg))
      },

      extrudeRectangular({ size, height }: any, geometry: any) {
        const cs = unwrapCrossSection(geometry)
        const offsetCs = cs.offset(size)
        return new BasefoldGeom3(offsetCs.extrude(height))
      },

      extrudeHelical({ height }: any, geometry: any) {
        const cs = unwrapCrossSection(geometry)
        console.warn(
          "manifold backend: extrudeHelical is approximated as linear extrusion with twist",
        )
        return new BasefoldGeom3(cs.extrude(height || 10))
      },

      project(_options: any, geometry: any) {
        if (geometry._manifold) {
          return new BasefoldGeom2(geometry._manifold.project())
        }
        throw new Error("project: unsupported geometry type")
      },

      extrudeFromSlices(_options: any, _baseSlice: any) {
        throw new Error(
          "manifold backend: extrudeFromSlices is not yet supported",
        )
      },
    },

    // =====================================================================
    // COLORS
    // =====================================================================
    colors: {
      colorize(color: [number, number, number], geometry: any) {
        if (geometry._manifold) {
          return geometry.withColor
            ? geometry.withColor(color)
            : new BasefoldGeom3(geometry._manifold, color)
        }
        if (geometry._crossSection) {
          return geometry.withColor
            ? geometry.withColor(color)
            : new BasefoldGeom2(geometry._crossSection, color)
        }
        throw new Error("colorize: unsupported geometry type")
      },
    },

    // =====================================================================
    // HULLS
    // =====================================================================
    hulls: {
      hull(first: any, ...rest: any[]) {
        let geoms: any[]
        if (Array.isArray(first)) {
          geoms = first
        } else if (first && Array.isArray(first.geometries)) {
          geoms = first.geometries
        } else {
          geoms = [first, ...rest]
        }
        const manifolds = geoms.map((g: any) => g._manifold)
        return new BasefoldGeom3(Manifold.hull(manifolds))
      },

      hullChain(first: any, ...rest: any[]) {
        let geoms: any[]
        if (Array.isArray(first)) {
          geoms = first
        } else if (first && Array.isArray(first.geometries)) {
          geoms = first.geometries
        } else {
          geoms = [first, ...rest]
        }
        if (geoms.length < 2) {
          throw new Error("hullChain requires at least 2 geometries")
        }
        let result: any = null
        for (let i = 0; i < geoms.length - 1; i++) {
          const hulled = Manifold.hull([
            geoms[i]._manifold,
            geoms[i + 1]._manifold,
          ])
          if (result === null) {
            result = hulled
          } else {
            result = result.add(hulled)
          }
        }
        return new BasefoldGeom3(result)
      },
    },

    // =====================================================================
    // MATHS
    // =====================================================================
    maths: {
      slice: {
        fromPoints(points: Array<[number, number]>) {
          return new BasefoldGeom2(new CrossSection([points]))
        },
        transform(matrix: any, slice: any) {
          if (slice.transform) return slice.transform(matrix)
          return slice
        },
      },
      bezier: {
        create(points: number[]) {
          return { points }
        },
        valueAt(t: number, curve: any) {
          const pts = curve.points
          const n = pts.length - 1
          let val = 0
          for (let i = 0; i <= n; i++) {
            val += pts[i] * binomial(n, i) * t ** i * (1 - t) ** (n - i)
          }
          return val
        },
      },
      mat4: {
        create() {
          return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
        },
        fromTranslation(out: number[], v: [number, number, number]) {
          const m = [
            1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, v[0], v[1], v[2], 1,
          ]
          for (let i = 0; i < 16; i++) out[i] = m[i]!
          return out
        },
        fromScaling(out: number[], v: [number, number, number]) {
          const m = [
            v[0], 0, 0, 0, 0, v[1], 0, 0, 0, 0, v[2], 0, 0, 0, 0, 1,
          ]
          for (let i = 0; i < 16; i++) out[i] = m[i]!
          return out
        },
      },
    },

    // =====================================================================
    // GEOMETRIES
    // =====================================================================
    geometries: {
      geom2: {
        fromPoints(points: [number, number][]) {
          return new BasefoldGeom2(
            new CrossSection([deduplicatePoints(points)], "EvenOdd"),
          )
        },
      },
    },
  }
}
