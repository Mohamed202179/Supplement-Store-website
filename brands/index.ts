import type { StoreBrand } from "../lib/brand";
import { dailyDose } from "./daily_dose";
import { bfit } from "./bfit";
import { mrSupplement } from "./mr_supplement";
// Register new brands here. One file per brand, no other code change.
export const BRANDS: Record<string, StoreBrand> = { daily_dose: dailyDose, bfit, mr_supplement: mrSupplement };
