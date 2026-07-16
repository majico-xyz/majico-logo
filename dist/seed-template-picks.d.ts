import type { SupabaseClient } from "@supabase/supabase-js";
export type SeedTemplatePicksOpts = {
    projectId: string;
    flowId?: string | null;
    logoCanvasNodeId?: string | null;
    count?: number;
    /** When true, seed even if some logos already exist (adds up to count new templates). */
    force?: boolean;
};
/**
 * Insert archetype-matched template logos so users can pick immediately
 * while the AI batch (Quiver) runs. Templates come from lib/data/logo-templates.ts.
 */
export declare function seedTemplateLogoPicks(supabase: SupabaseClient, opts: SeedTemplatePicksOpts): Promise<number>;
