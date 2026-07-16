import type { SupabaseClient } from "@supabase/supabase-js";
import { embedTexts } from "@majico-xyz/llm";
import { semanticMatchRpcName } from "@majico-xyz/llm";

export interface LogoReferenceCandidate {
  id: string;
  name: string;
  description: string;
  archetypes: string[];
  source: string;
  svg: string;
  embedding?: number[] | null;
}

export interface LogoBrandProfile {
  primaryArchetype: string | null;
  secondaryArchetype: string | null;
  brandTones: string[];
  nicheIntent: string | null;
  brandStory: string | null;
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    const va = a[i]!;
    const vb = b[i]!;
    dot += va * vb;
    na += va * va;
    nb += vb * vb;
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

/**
 * Build a single brand text blob for logo style matching, mirroring typography ranking.
 */
export function buildLogoBrandText(profile: LogoBrandProfile): string {
  const primary = profile.primaryArchetype ?? "everyman";
  const secondary = profile.secondaryArchetype ?? null;
  const tones =
    profile.brandTones && profile.brandTones.length > 0
      ? profile.brandTones.join(", ")
      : "—";
  const intent = (profile.nicheIntent ?? "").trim() || "—";
  const story = (profile.brandStory ?? "").trim();

  const parts: string[] = [
    `Primary archetype: ${primary}`,
    secondary ? `Secondary archetype: ${secondary}` : "",
    `Brand tones: ${tones}`,
    `Niche/intent: ${intent}`,
    story ? `Brand story: ${story}` : "",
  ].filter(Boolean);

  return parts.join("\n");
}

/**
 * Fetch logo reference candidates for the given archetypes and rank them
 * by cosine similarity between logo embedding and a brand embedding.
 *
 * Falls back to archetype-only filtering when embeddings or OpenAI are not available.
 */
export async function getRankedLogoReferencesForBrand(
  supabase: SupabaseClient,
  profile: LogoBrandProfile,
  limit: number = 10
): Promise<LogoReferenceCandidate[]> {
  const archetypes = [profile.primaryArchetype ?? "everyman"];
  if (profile.secondaryArchetype) {
    archetypes.push(profile.secondaryArchetype);
  }

  const brandText = buildLogoBrandText(profile);
  const embedded = await Promise.resolve(embedTexts([brandText])).catch(
    () => null
  );
  const brandVec =
    Array.isArray(embedded) && Array.isArray(embedded[0]) ? embedded[0] : null;
  if (!brandVec || brandVec.length === 0) {
    // Fallback: archetype-only filter, no ranking.
    const { data } = await supabase
      .from("logo_references")
      .select("id, name, description, archetypes, source, svg")
      .overlaps("archetypes", archetypes)
      .limit(limit);
    const rows = (data ?? []) as Array<{
      id: string;
      name: string;
      description: string | null;
      archetypes: string[] | null;
      source: string | null;
      svg: string | null;
    }>;
    return rows
      .map((row) => ({
        id: row.id,
        name: row.name,
        description: row.description ?? "",
        archetypes: Array.isArray(row.archetypes) ? row.archetypes : [],
        source: row.source ?? "unknown",
        svg: row.svg ?? "",
        embedding: null,
      }))
      .filter((c) => c.svg)
      .slice(0, limit);
  }

  const query_embedding = `[${brandVec.join(",")}]`;

  // Prefer DB-wide similarity (pgvector) so we don't pull embeddings into Node.
  const rpcFn = (supabase as unknown as { rpc?: unknown }).rpc;
  const rpcAvailable = typeof rpcFn === "function";
  const { data: matched, error: rpcError } = rpcAvailable
    ? await (
        supabase as unknown as {
          rpc: (
            fn: string,
            args: Record<string, unknown>
          ) => Promise<{ data: unknown; error: unknown }>;
        }
      ).rpc(semanticMatchRpcName("match_logo_references"), {
        query_embedding,
        match_count: limit,
        archetype_ids: archetypes,
      })
    : { data: null, error: "rpc_unavailable" as const };

  if (!rpcError && Array.isArray(matched) && matched.length > 0) {
    const rows = matched as Array<{
      id: string;
      name: string;
      description: string;
      archetypes: string[];
      source: string;
      svg: string;
    }>;
    return rows
      .map((row) => ({
        id: row.id,
        name: row.name,
        description: row.description ?? "",
        archetypes: Array.isArray(row.archetypes) ? row.archetypes : [],
        source: row.source ?? "unknown",
        svg: row.svg ?? "",
        embedding: null,
      }))
      .filter((c) => c.svg)
      .slice(0, limit);
  }

  // Fallback to previous in-app cosine ranking (best-effort).
  const { data, error } = await supabase
    .from("logo_references")
    .select("id, name, description, archetypes, source, svg, embedding")
    .overlaps("archetypes", archetypes)
    .limit(limit * 3); // over-fetch so ranking has room

  if (error || !data || data.length === 0) return [];

  const rows = data as Array<{
    id: string;
    name: string;
    description: string | null;
    archetypes: string[] | null;
    source: string | null;
    svg: string | null;
    embedding: number[] | null;
  }>;

  const candidates: LogoReferenceCandidate[] = rows
    .map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description ?? "",
      archetypes: Array.isArray(row.archetypes) ? row.archetypes : [],
      source: row.source ?? "unknown",
      svg: row.svg ?? "",
      embedding: Array.isArray(row.embedding) ? row.embedding : null,
    }))
    .filter((c) => c.svg);

  const scored = candidates.map((c) => ({
    candidate: c,
    score:
      Array.isArray(c.embedding) && c.embedding.length > 0
        ? cosineSimilarity(brandVec, c.embedding)
        : -1,
  }));

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.candidate);
}
