import { enqueueJob } from "@queue/client";
import { LOGO_BATCH_TARGET_COUNT } from "./constants.js";
import { seedTemplateLogoPicks } from "./seed-template-picks.js";
import { normalizeLogoCanvasNodeId, normalizeLogoFlowId, } from "@majico-xyz/studio";
/**
 * Create logo_batch job, seed instant template picks, enqueue worker.
 */
export async function startLogoBatchJob(supabase, opts) {
    const flowId = normalizeLogoFlowId(opts.flowId ?? undefined);
    const logoCanvasNodeId = normalizeLogoCanvasNodeId(opts.logoCanvasNodeId ?? undefined);
    const targetLogoCount = opts.targetLogoCount ?? LOGO_BATCH_TARGET_COUNT;
    const jobPayload = {
        flowId,
        sourceFlowId: flowId,
        targetLogoCount,
        ...(logoCanvasNodeId ? { logoCanvasNodeId } : {}),
    };
    let seededTemplates = 0;
    if (opts.seedTemplates !== false) {
        seededTemplates = await seedTemplateLogoPicks(supabase, {
            projectId: opts.projectId,
            flowId,
            logoCanvasNodeId,
        });
    }
    const { data: jobRow, error: insertError } = await supabase
        .from("jobs")
        .insert({
        project_id: opts.projectId,
        type: "logo_batch",
        status: "pending",
        result: null,
        error: null,
        payload: jobPayload,
    })
        .select("id")
        .single();
    if (insertError || !jobRow) {
        return {
            ok: false,
            error: "Failed to create logo batch job.",
            status: 500,
        };
    }
    const jobId = jobRow.id;
    const added = await enqueueJob({
        jobId,
        projectId: opts.projectId,
        type: "logo_batch",
        payload: jobPayload,
    });
    if (!added) {
        await supabase
            .from("jobs")
            .update({
            status: "failed",
            error: "Queue not configured (Redis)",
            updated_at: new Date().toISOString(),
        })
            .eq("id", jobId);
        return { ok: false, error: "Queue not configured.", status: 503 };
    }
    return { ok: true, jobId, seededTemplates, flowId };
}
