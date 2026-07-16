import type { SupabaseClient } from "@supabase/supabase-js";
import { getExportedLogoTemplateIds } from "@majico-xyz/db";
import { LOGO_TEMPLATE_PICK_COUNT } from "./constants.js";
import { sanitizeLogoSvg } from "./sanitize.js";
import { getTemplatesForProfile } from "./select-templates.js";
import {
  normalizeLogoCanvasNodeId,
  normalizeLogoFlowId,
} from "@majico-xyz/studio";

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
export async function seedTemplateLogoPicks(
  supabase: SupabaseClient,
  opts: SeedTemplatePicksOpts
): Promise<number> {
  const flowId = normalizeLogoFlowId(opts.flowId ?? undefined);
  const logoCanvasNodeId = normalizeLogoCanvasNodeId(
    opts.logoCanvasNodeId ?? undefined
  );
  const targetCount = opts.count ?? LOGO_TEMPLATE_PICK_COUNT;

  let existingQuery = supabase
    .from("project_generated_logos")
    .select("id", { count: "exact", head: true })
    .eq("project_id", opts.projectId)
    .eq("flow_id", flowId);
  if (logoCanvasNodeId) {
    existingQuery = existingQuery.eq("logo_canvas_node_id", logoCanvasNodeId);
  }
  const { count: existingCount } = await existingQuery;
  if (!opts.force && (existingCount ?? 0) > 0) return 0;

  const { data: project } = await supabase
    .from("projects")
    .select(
      "primary_archetype, secondary_archetype, archetype_balance, logo_batches_generated"
    )
    .eq("id", opts.projectId)
    .single();
  if (!project) return 0;

  const excluded = await getExportedLogoTemplateIds();
  const seed = Number(project.logo_batches_generated) || 0;
  const templates = getTemplatesForProfile(
    {
      primaryArchetype: (project.primary_archetype as string) ?? "everyman",
      secondaryArchetype: (project.secondary_archetype as string) ?? null,
      archetypeBalance:
        typeof project.archetype_balance === "number"
          ? project.archetype_balance
          : 0.5,
    },
    seed,
    targetCount,
    excluded
  );

  let inserted = 0;
  for (const template of templates) {
    const svg = sanitizeLogoSvg(template.svg);
    if (!svg) continue;
    const { error } = await supabase.from("project_generated_logos").insert({
      project_id: opts.projectId,
      svg,
      flow_id: flowId,
      logo_canvas_node_id: logoCanvasNodeId,
    });
    if (!error) inserted += 1;
  }

  return inserted;
}
