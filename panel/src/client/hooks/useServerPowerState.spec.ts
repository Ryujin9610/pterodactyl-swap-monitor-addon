import { expect, test } from "vitest";
import { normalizePowerState } from "./useServerPowerState";

test.each(["offline", "stopped", "starting", "running", "stopping"])("recognizes %s", (state) => {
    expect(normalizePowerState(state)).toBe(state);
});

test.each([undefined, null, "invalid", 0, {}])("rejects unknown power state %s", (state) => {
    expect(normalizePowerState(state)).toBe("unknown");
});
