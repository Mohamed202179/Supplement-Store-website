import type { StoreAdapter } from "./adapter";
import { mockAdapter } from "./mockAdapter";
import { supabaseAdapter } from "./supabaseAdapter";

// STORE_DATA=supabase switches to the real adapter once the read-only view exists. Default is mock data.
export const store: StoreAdapter = process.env.STORE_DATA === "supabase" ? supabaseAdapter : mockAdapter;
