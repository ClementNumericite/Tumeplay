"use client";

import { Button } from "@repo/ui";
import { usePoints } from "@/components/shell/PointsProvider";

export function PointsDemo() {
  const { points, setPoints } = usePoints();
  return (
    <Button variant="secondary" size="md" onClick={() => setPoints(points + 100)}>
      Gagner 100 points (démo)
    </Button>
  );
}
