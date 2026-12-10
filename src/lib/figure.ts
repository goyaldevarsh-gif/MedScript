import { shapeEl, type Shape } from './body';

/** A soft skin-coloured hand / foot drawn behind the tappable regions: every region is grown a little and merged, so the outline always matches the bones above it. */
export function skinLayer(shapes: Shape[]): string {
  const grow = (fill: string, stroke: string, w: number) => shapes.map((s) => shapeEl(s, false).replace(/fill="[^"]*"/, `fill="${fill}"`).replace(/stroke="[^"]*"/, `stroke="${stroke}"`).replace(/stroke-width="[^"]*"/, `stroke-width="${w}" stroke-linejoin="round"`)).join('');
  return `<g>${grow('#c99a7b', '#c99a7b', 10)}${grow('#f7dcc8', '#f7dcc8', 7.6)}</g>`;
}
