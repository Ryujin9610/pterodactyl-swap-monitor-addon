import { beforeEach, afterEach, expect, test, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useSwapMetrics, REACTIVATION_DELAY_MS } from "./useSwapMetrics";

const mocks = vi.hoisted(() => ({ query: vi.fn(), refetch: vi.fn() }));
let mockClient = {};
vi.mock("@tanstack/react-query", () => ({ useQuery: mocks.query, useQueryClient: () => mockClient }));
vi.mock("@pterodactyl/sdk/api", () => ({ http: { get: vi.fn() } }));

const metrics = { status: "ok", measurement_age_ms: 0, memory: { used_bytes: 4096, limit_bytes: 8192 }, swap: { used_bytes: 1024, limit_bytes: null } };

function response(updatedAt: number, isError = false) {
    return { data: { metrics, requestedAt: updatedAt }, dataUpdatedAt: updatedAt, isPending: false, isError, refetch: mocks.refetch };
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    vi.clearAllMocks();
    mockClient = {};
    mocks.query.mockReturnValue(response(Date.now()));
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

test("returns fresh measurements", () => {
    const { result } = renderHook(() => useSwapMetrics("server-a"));
    expect(result.current.data?.status).toBe("ok");
});

test("expires old measurements", () => {
    const { result } = renderHook(() => useSwapMetrics("server-a"));
    act(() => { vi.advanceTimersByTime(31000); });
    expect(result.current.data?.status).toBe("unavailable");
});

test("disables polling while inactive", () => {
    renderHook(() => useSwapMetrics("server-a", false));
    expect(mocks.query.mock.lastCall?.[0].enabled).toBe(false);
});

test("hides cached data after reactivation", () => {
    const { result, rerender } = renderHook(({ active }) => useSwapMetrics("server-a", active), { initialProps: { active: false } });
    rerender({ active: true });
    expect(result.current.data).toBeUndefined();
    expect(result.current.isPending).toBe(true);
    act(() => { vi.advanceTimersByTime(REACTIVATION_DELAY_MS - 1); });
    expect(mocks.query.mock.lastCall?.[0].enabled).toBe(false);
    act(() => { vi.advanceTimersByTime(1); });
    expect(mocks.query.mock.lastCall?.[0].enabled).toBe(true);
    mocks.query.mockReturnValue(response(Date.now()));
    rerender({ active: true });
    expect(result.current.data?.status).toBe("ok");
});

test("cancels delayed refresh when stopped again", () => {
    const { rerender } = renderHook(({ active }) => useSwapMetrics("server-a", active), { initialProps: { active: false } });
    rerender({ active: true });
    rerender({ active: false });
    act(() => { vi.advanceTimersByTime(REACTIVATION_DELAY_MS + 1000); });
    expect(mocks.query.mock.lastCall?.[0].enabled).toBe(false);
});

test("failed refresh does not remain pending", () => {
    const { result, rerender } = renderHook(({ active }) => useSwapMetrics("server-a", active), { initialProps: { active: false } });
    rerender({ active: true });
    act(() => { vi.advanceTimersByTime(REACTIVATION_DELAY_MS); });
    mocks.query.mockReturnValue(response(Date.now(), true));
    rerender({ active: true });
    expect(result.current.isError).toBe(true);
    expect(result.current.isPending).toBe(false);
});

test("accounts for cached backend measurement age", () => {
    const sample = response(Date.now());
    sample.data.metrics = { ...metrics, measurement_age_ms: 25000 };
    mocks.query.mockReturnValue(sample);
    const { result } = renderHook(() => useSwapMetrics("server-a"));
    expect(result.current.data?.status).toBe("ok");
    act(() => { vi.advanceTimersByTime(6000); });
    expect(result.current.data?.status).toBe("unavailable");
});

test.each([-1, 30001, NaN, Infinity, 1.5])("rejects invalid backend measurement age: %s", age => {
    const sample = response(Date.now());
    sample.data.metrics = { ...metrics, measurement_age_ms: age };
    mocks.query.mockReturnValue(sample);
    const { result } = renderHook(() => useSwapMetrics("server-a"));
    expect(result.current.data?.status).toBe("unavailable");
    expect(result.current.isPending).toBe(false);
});

test("rejects missing backend measurement age", () => {
    const sample = response(Date.now());
    const { measurement_age_ms, ...legacyMetrics } = sample.data.metrics;
    mocks.query.mockReturnValue({ ...sample, data: { ...sample.data, metrics: legacyMetrics } });
    const { result } = renderHook(() => useSwapMetrics("server-a"));
    expect(result.current.data?.status).toBe("unavailable");
});

test.each(["visibilitychange", "focus"])("expires stale measurements after browser %s", event => {
    const { result } = renderHook(() => useSwapMetrics("server-a"));
    expect(result.current.data?.status).toBe("ok");
    vi.setSystemTime(131000);
    act(() => { (event === "focus" ? window : document).dispatchEvent(new Event(event)); });
    expect(result.current.data?.status).toBe("unavailable");
});

test("preserves fresh measurements after browser focus", () => {
    const { result } = renderHook(() => useSwapMetrics("server-a"));
    vi.setSystemTime(110000);
    act(() => { window.dispatchEvent(new Event("focus")); });
    expect(result.current.data?.status).toBe("ok");
});
