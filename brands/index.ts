import type { StoreBrand } from "../lib/brand";
import { dailyDose } from "./daily_dose";
import { bfit } from "./bfit";
// Register new brands here. One file per brand, no other code change.
export const BRANDS: Record<string, StoreBrand> = { daily_dose: dailyDose, bfit };
