/**
 * Resolves the logo batch generation target count from payload.
 * Guards against stale payloads and enforces [1..maxBatchSize].
 */
export function resolveLogoBatchTargetCount(args: {
  payload: { targetLogoCount?: unknown } | null | undefined;
  maxBatchSize: number;
}): number {
  const raw =
    typeof args.payload?.targetLogoCount === "number"
      ? args.payload.targetLogoCount
      : Number.NaN;
  if (!Number.isFinite(raw)) return args.maxBatchSize;
  const normalized = Math.floor(raw);
  if (normalized < 1) return 1;
  if (normalized > args.maxBatchSize) return args.maxBatchSize;
  return normalized;
}
