import { expect, test } from "vitest";
import { isBackendMeasurementExpired, isMeasurementExpired, usagePercentage } from "./useSwapMetrics";

test.each([[1000, 1000, false], [1000, 31000, false], [1000, 31001, true], [0, 1000, true]])("measurement freshness: %s / %s", (updatedAt, now, expected) => {
    expect(isMeasurementExpired(updatedAt as number, now as number)).toBe(expected);
});

test.each([[0, 100, 0], [50, 100, 50], [100, 100, 100], [150, 100, 100], [100, null, undefined], [0, 0, undefined], [-10, 100, 0]])("usage percentage: %s / %s", (used, limit, expected) => {
    expect(usagePercentage(used as number, limit as number | null)).toBe(expected);
});

test.each([
    [0, 100000, 100000, false],
    [5000, 100000, 110000, false],
    [5000, 100000, 125000, false],
    [5000, 100000, 125001, true],
    [30000, 100000, 100000, false],
    [30001, 100000, 100000, true],
    [-1, 100000, 100000, true],
    [NaN, 100000, 100000, true],
    [Infinity, 100000, 100000, true],
    [undefined, 100000, 100000, true],
    [null, 100000, 100000, true],
    ["5000", 100000, 100000, true],
    [1.5, 100000, 100000, true],
    [0, 100000, 99999, true],
    [0, 0, 100000, true],
    [0, NaN, 100000, true],
    [0, 100000, Infinity, true],
])("backend measurement freshness: %s / %s / %s", (age, requestedAt, now, expected) => {
    expect(isBackendMeasurementExpired(age, requestedAt as number, now as number)).toBe(expected);
});
