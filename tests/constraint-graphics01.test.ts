import { expect, test } from "bun:test"
import { constraints, Sketch, shapes } from "../src/index"

test("fixed and tangent constraints export graphics objects", async () => {
  const sketch = new Sketch()

  const circle = new shapes.Circle({
    name: "C1",
    cx: 0,
    cy: 0,
    radius: 10,
  })
  const line = new shapes.Line({
    name: "L1",
    x1: -20,
    y1: 10,
    x2: 20,
    y2: 10,
  })

  sketch.add(circle)
  sketch.add(line)
  sketch.add(new constraints.FixedPoint({ point: "C1.center", x: 0, y: 0 }))
  sketch.add(new constraints.FixedX({ point: "L1.start", x: -20 }))
  sketch.add(new constraints.FixedY({ point: "L1.start", y: 10 }))
  sketch.add(new constraints.Tangent({ line: "L1", circle: "C1" }))

  const graphics = sketch.graphicsObject()
  expect(graphics.lines?.length).toBe(5)
  expect(graphics.texts?.map((text) => text.text)).toEqual([
    "fixed",
    "x fixed",
    "y fixed",
  ])
  expect(graphics.arrows?.[0]).toMatchObject({
    start: { x: 0, y: 0 },
    end: { x: 0, y: 10 },
    inlineLabel: "tangent",
  })
  await expect(graphics).toMatchGraphicsSvg(import.meta.path, {
    svgName: "constraint-graphics01.graphics",
  })

  const svg = sketch.svg({ margin: 30 })
  await expect(svg).toMatchSvgSnapshot(import.meta.path)
})
