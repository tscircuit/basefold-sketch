export interface Example {
  name: string
  slug: string
  code: string
}

export const examples: Example[] = [
  {
    name: "Rectangle",
    slug: "rectangle",
    code: `import { shapes, constraints, Sketch } from "@basefold/sketch"

const sketch = new Sketch()
const r1 = new shapes.Rectangle({
    name: "R1",
    x: 40,
    y: 20,
    width: 150,
    height: 120,
  })
const r2 = new shapes.Rectangle({
    name: "R2",
    y: 20,
    width: 90,
    height: 120,
  })

sketch.add(r1)
sketch.add(r2)
sketch.add(new constraints.SpaceBetweenEdges({ edge1: "R1.rightEdge", edge2: "R2.leftEdge", distance: 40 }))`,
  },
  {
    name: "Circle",
    slug: "circle",
    code: `import { shapes, constraints, Sketch } from "@basefold/sketch"

const sketch = new Sketch()
const axis = new shapes.Axis({
     name: "Axis",
    origin: { x: 120, y: 90 },
    direction: "x+",
   })
const wheel = new shapes.Circle({
    name: "Wheel",
    cx: 120,
    cy: 90,
    radius: 45,
  })

sketch.add(axis)
sketch.add(wheel)
sketch.add(new constraints.Tangent({ line: "Axis", circle: "Wheel" }))`,
  },
  {
    name: "Tangent Wheel on Rail",
    slug: "tangent-wheel-on-rail",
    code: `import { shapes, constraints, Sketch } from "@basefold/sketch"

const sketch = new Sketch()
const wheel = new shapes.Circle({
  name: "Wheel",
  cx: 0,
  cy: 0,
  radius: 35,
})
const rail = new shapes.Line({
  name: "Rail",
  x1: -80,
  y1: 35,
  x2: 80,
  y2: 35,
  length: 160,
  horizontal: true,
})
const axle = new shapes.Axis({
  name: "Axle",
  origin: { x: 0, y: 0 },
  direction: "x+",
})

sketch.add(wheel)
sketch.add(rail)
sketch.add(axle)
sketch.add(new constraints.FixedPoint({ point: "Wheel.center", x: 0, y: 0 }))
sketch.add(new constraints.Coincident({ point1: "Axle.start", point2: "Wheel.center" }))
sketch.add(new constraints.FixedY({ point: "Rail.start", y: 35 }))
sketch.add(new constraints.PointToPointDistance({ point1: "Rail.start", point2: "Rail.end", distance: 160 }))
sketch.add(new constraints.Tangent({ line: "Rail", circle: "Wheel" }))`,
  },
  {
    name: "Spaced Plates",
    slug: "spaced-plates",
    code: `import { shapes, constraints, Sketch } from "@basefold/sketch"

const sketch = new Sketch()
const base = new shapes.Rectangle({
  name: "Base",
  x: 0,
  y: 70,
  width: 140,
  height: 60,
})
const cover = new shapes.Rectangle({
  name: "Cover",
  x: 0,
  y: -30,
  width: 140,
  height: 40,
})

sketch.add(base)
sketch.add(cover)
sketch.add(new constraints.FixedPoint({ point: "Base.topLeft", x: 0, y: 70 }))
sketch.add(new constraints.FixedX({ point: "Cover.topLeft", x: 0 }))
sketch.add(new constraints.SpaceBetweenEdges({ edge1: "Base.bottomEdge", edge2: "Cover.topEdge", distance: 35 }))
`,
  },
  {
    name: "Right Triangle + Anchor",
    slug: "right-triangle-anchor",
    code: `import { shapes, constraints, Sketch } from "@basefold/sketch"

const sketch = new Sketch()
const tri = new shapes.RightTriangle({
    name: "Tri",
    baseLength: 170,
    altitudeLength: 120,
  })

sketch.add(tri)
sketch.add(new constraints.FixedPoint({ point: "Tri.pointAB", x: 20, y: 20 }))`,
  },
  {
    name: "Ball Screw Profile",
    slug: "ball-screw-profile",
    code: `import { shapes, constraints, Sketch } from "@basefold/sketch"

const sketch = new Sketch()

const axis = new shapes.Axis({
  name: "CenterAxis",
  origin: { x: 0, y: 20 },
  direction: "y-",
})

const topLand = new shapes.Line({
  name: "B1",
  length: 12,
  horizontal: true,
})

const upperFlank = new shapes.Line({
  name: "B2",
  length: Math.sqrt(425),
})

const grooveArc = new shapes.Arc({
  name: "B3",
  cx: 24,
  radius: 8,
  startAngleDeg: 60,
  endAngleDeg: -60,
  clockwise: true,
})

const lowerFlank = new shapes.Line({
  name: "B4",
  length: Math.sqrt(425),
})

const bottomLand = new shapes.Line({
  name: "B5",
  length: 12,
  horizontal: true,
})

const ball = new shapes.Circle({
  name: "Ball",
  radius: 6,
})

sketch.add(axis)
sketch.add(topLand)
sketch.add(upperFlank)
sketch.add(grooveArc)
sketch.add(lowerFlank)
sketch.add(bottomLand)
sketch.add(ball)

sketch.add(new constraints.Coincident({ point1: "CenterAxis.start", point2: "B1.start" }))
sketch.add(new constraints.Coincident({ point1: "B1.end", point2: "B2.start" }))
sketch.add(new constraints.Coincident({ point1: "B2.end", point2: "B3.start" }))
sketch.add(new constraints.Coincident({ point1: "B3.end", point2: "B4.start" }))
sketch.add(new constraints.Coincident({ point1: "B4.end", point2: "B5.start" }))
sketch.add(new constraints.FixedX({ point: "B5.end", x: 0 }))
sketch.add(new constraints.FixedY({ point: "B5.end", y: -20 }))
sketch.add(new constraints.Coincident({ point1: "Ball.center", point2: "B3.center" }))`,
  },
]

export const defaultExample = examples[0]

const findExampleBySlug = (slug: string | null): Example | undefined => {
  if (!slug) {
    return undefined
  }

  return examples.find((example) => example.slug === slug)
}

export const getExampleFromUrl = (): Example | undefined => {
  const params = new URLSearchParams(window.location.search)
  return findExampleBySlug(params.get("example"))
}

export const updateUrlForExample = (example: Example): void => {
  const url = new URL(window.location.href)
  url.searchParams.set("example", example.slug)
  window.history.replaceState(
    null,
    "",
    `${url.pathname}${url.search}${url.hash}`,
  )
}
