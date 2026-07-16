import type { SupabaseClient } from "@supabase/supabase-js";
export type StartLogoBatchOpts = {
    projectId: string;
    userId: string;
    flowId?: string | null;
    logoCanvasNodeId?: string | null;
    targetLogoCount?: number;
    seedTemplates?: boolean;
};
export type StartLogoBatchResult = {
    ok: true;
    jobId: string;
    seededTemplates: number;
    flowId: string;
} | {
    ok: false;
    error: string;
    status: number;
};
/**
 * Create logo_batch job, seed instant template picks, enqueue worker.
 */
export declare function startLogoBatchJob(supabase: SupabaseClient, opts: StartLogoBatchOpts): Promise<StartLogoBatchResult>;
