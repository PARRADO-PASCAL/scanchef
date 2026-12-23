export type Point = { x: number; y: number };
export type OcrLine = {
  text: string;
  frame?: { left: number; top: number; width: number; height: number };
  /** Top-left, top-right, bottom-right, bottom-left. */
  cornerPoints?: readonly Point[];
};

/**
 * OCR returns the product column and the price column of a receipt as separate
 * blocks. This puts pieces printed on the same physical line back together,
 * after correcting for a tilted photo.
 */
export function toReceiptRows(lines: OcrLine[]): string[] {
  const angle = tiltOf(lines);
  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);

  const pieces = lines
    .flatMap((line) => {
      const box = boxOf(line);
      if (!box || !line.text.trim()) return [];
      return [
        {
          text: line.text.trim(),
          x: box.center.x * cos - box.center.y * sin,
          y: box.center.x * sin + box.center.y * cos,
          height: box.height,
        },
      ];
    })
    .sort((a, b) => a.y - b.y);

  const rows: (typeof pieces)[] = [];
  for (const piece of pieces) {
    const row = rows[rows.length - 1];
    if (row) {
      const rowY = row.reduce((sum, p) => sum + p.y, 0) / row.length;
      const height = Math.min(piece.height, ...row.map((p) => p.height));
      if (Math.abs(piece.y - rowY) < height * 0.5) {
        row.push(piece);
        continue;
      }
    }
    rows.push([piece]);
  }

  return rows.map((row) =>
    row
      .sort((a, b) => a.x - b.x)
      .map((p) => p.text)
      .join('   ')
  );
}

function boxOf(line: OcrLine): { center: Point; height: number } | null {
  const c = line.cornerPoints;
  if (c?.length === 4) {
    return {
      center: {
        x: (c[0].x + c[1].x + c[2].x + c[3].x) / 4,
        y: (c[0].y + c[1].y + c[2].y + c[3].y) / 4,
      },
      height: Math.hypot(c[3].x - c[0].x, c[3].y - c[0].y),
    };
  }
  const f = line.frame;
  if (!f) return null;
  return { center: { x: f.left + f.width / 2, y: f.top + f.height / 2 }, height: f.height };
}

/** Median angle, in radians, of the longer half of the lines: short ones are noisy. */
function tiltOf(lines: OcrLine[]): number {
  const edges = lines
    .flatMap(({ cornerPoints: c }) =>
      c?.length === 4 ? [{ dx: c[1].x - c[0].x, dy: c[1].y - c[0].y }] : []
    )
    .sort((a, b) => Math.hypot(b.dx, b.dy) - Math.hypot(a.dx, a.dy));
  const angles = edges
    .slice(0, Math.ceil(edges.length / 2))
    .map((e) => Math.atan2(e.dy, e.dx))
    .sort((a, b) => a - b);
  return angles[Math.floor(angles.length / 2)] ?? 0;
}
