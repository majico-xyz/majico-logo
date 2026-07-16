import { describe, expect, it } from "vitest";
import { resolveLogoBatchTargetCount } from "./batch-size.js";
import { LOGO_BATCH_TARGET_COUNT } from "./constants.js";

describe("resolveLogoBatchTargetCount", () => {
  it("defaults to max when payload count is missing", () => {
    expect(
      resolveLogoBatchTargetCount({
        payload: {},
        maxBatchSize: LOGO_BATCH_TARGET_COUNT,
      })
    ).toBe(LOGO_BATCH_TARGET_COUNT);
  });

  it("clamps payload count to [1..max]", () => {
    expect(
      resolveLogoBatchTargetCount({
        payload: { targetLogoCount: 10 },
        maxBatchSize: LOGO_BATCH_TARGET_COUNT,
      })
    ).toBe(LOGO_BATCH_TARGET_COUNT);
    expect(
      resolveLogoBatchTargetCount({
        payload: { targetLogoCount: 0 },
        maxBatchSize: LOGO_BATCH_TARGET_COUNT,
      })
    ).toBe(1);
    expect(
      resolveLogoBatchTargetCount({
        payload: { targetLogoCount: 3.8 },
        maxBatchSize: LOGO_BATCH_TARGET_COUNT,
      })
    ).toBe(3);
  });

  it("exposes batch target count for picker UX", () => {
    expect(LOGO_BATCH_TARGET_COUNT).toBeGreaterThanOrEqual(6);
  });
});
