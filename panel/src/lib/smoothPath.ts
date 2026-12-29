export type Point = [number, number];

const round = (value: number) => Math.round(value * 1000) / 1000;

export function smoothPath(points: Point[]): string {
  const [first] = points;
  if (!first) {
    return "";
  }
  const slopes = points.slice(1).map(([x, y], i) => {
    const [px, py] = points[i]!;
    return (y - py) / (x - px);
  });
  const tangents = points.map((_, i) => {
    const before = slopes[i - 1];
    const after = slopes[i];
    if (before === undefined || after === undefined) {
      return before ?? after ?? 0;
    }
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  return points.slice(1).reduce((path, [x, y], i) => {
    const [px, py] = points[i]!;
    const third = (x - px) / 3;
    const control1 = `${round(px + third)},${round(py + tangents[i]! * third)}`;
    const control2 = `${round(x - third)},${round(y - tangents[i + 1]! * third)}`;
    return `${path}C${control1} ${control2} ${round(x)},${round(y)}`;
  }, `M${round(first[0])},${round(first[1])}`);
}
