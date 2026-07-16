/**
 * Resolves the logo batch generation target count from payload.
 * Guards against stale payloads and enforces [1..maxBatchSize].
 */
export declare function resolveLogoBatchTargetCount(args: {
    payload: {
        targetLogoCount?: unknown;
    } | null | undefined;
    maxBatchSize: number;
}): number;
