"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

export interface PointsContextValue {
  points: number;
  setPoints: (points: number) => void;
}

const PointsContext = createContext<PointsContextValue | null>(null);

export interface PointsProviderProps {
  /** Balance read on the server; a new value (after a server refresh) replaces the local one. */
  initialPoints: number;
  children: ReactNode;
}

export function PointsProvider({ initialPoints, children }: PointsProviderProps) {
  const [points, setPoints] = useState(initialPoints);
  const [serverPoints, setServerPoints] = useState(initialPoints);
  if (initialPoints !== serverPoints) {
    setServerPoints(initialPoints);
    setPoints(initialPoints);
  }
  return <PointsContext value={{ points, setPoints }}>{children}</PointsContext>;
}

export function usePoints(): PointsContextValue {
  const value = useContext(PointsContext);
  if (!value) throw new Error("usePoints must be used inside the (jeunes) layout");
  return value;
}
