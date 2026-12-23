"use client";

/**
 * Charts are loaded on demand: the Recharts library (the biggest script in the app) is downloaded
 * only on pages that show a chart, and after the rest of the page is already usable.
 * The placeholder has the same height as the real card, so nothing jumps when it appears.
 */
import dynamic from "next/dynamic";
import { ChartSkeleton } from "@/components/ui/Skeleton";

export type { Point, Slice } from "./ChartsImpl";

const loading = () => <ChartSkeleton />;

export const TrendChart = dynamic(() => import("./ChartsImpl").then((m) => m.TrendChart), { ssr: false, loading });
export const BarsChart = dynamic(() => import("./ChartsImpl").then((m) => m.BarsChart), { ssr: false, loading });
export const DonutChart = dynamic(() => import("./ChartsImpl").then((m) => m.DonutChart), { ssr: false, loading });
export const ProgressRing = dynamic(() => import("./ChartsImpl").then((m) => m.ProgressRing), { ssr: false, loading });
