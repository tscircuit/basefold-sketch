import { expect, test } from "bun:test"
import { constraints, Sketch, shapes } from "../src/index"

test("README wheel on rail example snapshot", async () => {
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
  sketch.add(
    new constraints.Coincident({
      point1: "Axle.start",
      point2: "Wheel.center",
    }),
  )
  sketch.add(new constraints.FixedY({ point: "Rail.start", y: 35 }))
  sketch.add(
    new constraints.PointToPointDistance({
      point1: "Rail.start",
      point2: "Rail.end",
      distance: 160,
    }),
  )
  sketch.add(new constraints.Tangent({ line: "Rail", circle: "Wheel" }))

  await sketch.solve()

  expect(rail.points.start.y).toBeCloseTo(35, 6)
  expect(rail.points.end.y).toBeCloseTo(35, 6)

  const svg = sketch.svg({ margin: 40 })
  await expect(svg).toMatchSvgSnapshot(import.meta.path)
})
