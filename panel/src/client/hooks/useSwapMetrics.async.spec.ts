import { createElement, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, afterEach, expect, test, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { useSwapMetrics, REACTIVATION_DELAY_MS } from "./useSwapMetrics";

const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@pterodactyl/sdk/api", () => ({ http: { get: mocks.get } }));

let client: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client }, children);
}

function measurement(used: number, age = 0) {
    return { data: { status: "ok", measurement_age_ms: age, memory: { used_bytes: used, limit_bytes: 8192 }, swap: { used_bytes: 0, limit_bytes: null } } };
}

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>(done => { resolve = done; });
    return { promise, resolve };
}

beforeEach(() => {
    mocks.get.mockReset();
    client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
});

afterEach(() => {
    cleanup();
    client.clear();
    vi.useRealTimers();
});

test("retrieves measurements through the real query engine", async () => {
    mocks.get.mockResolvedValue(measurement(4096));
    const { result } = renderHook(() => useSwapMetrics("server-a"), { wrapper });
    await waitFor(() => expect(result.current.data?.memory?.used_bytes).toBe(4096));
    expect(mocks.get).toHaveBeenCalledTimes(1);
});

test("does not fetch while the server is inactive", async () => {
    renderHook(() => useSwapMetrics("server-a", false), { wrapper });
    await act(async () => { await Promise.resolve(); });
    expect(mocks.get).not.toHaveBeenCalled();
});

test("rejects a delayed response from before reactivation", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    const old = deferred<ReturnType<typeof measurement>>();
    mocks.get.mockReturnValueOnce(old.promise).mockResolvedValue(measurement(2048));
    const { result, rerender } = renderHook(({ active }) => useSwapMetrics("server-a", active), { wrapper, initialProps: { active: true } });
    expect(mocks.get).toHaveBeenCalledTimes(1);
    rerender({ active: false });
    rerender({ active: true });
    await act(async () => { old.resolve(measurement(4096)); await vi.advanceTimersByTimeAsync(100); });
    expect(result.current.data).toBeUndefined();
    expect(mocks.get).toHaveBeenCalledTimes(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(REACTIVATION_DELAY_MS + 100); });
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(mocks.get).toHaveBeenCalledTimes(2);
    expect(result.current.data?.memory?.used_bytes).toBe(2048);
});

test("isolates pending measurements when switching servers", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    const old = deferred<ReturnType<typeof measurement>>();
    mocks.get.mockReturnValueOnce(old.promise).mockResolvedValue(measurement(1024));
    const { result, rerender } = renderHook(({ uuid }) => useSwapMetrics(uuid), { wrapper, initialProps: { uuid: "server-a" } });
    expect(mocks.get).toHaveBeenCalledTimes(1);
    rerender({ uuid: "server-b" });
    await act(async () => { old.resolve(measurement(4096)); await vi.advanceTimersByTimeAsync(100); });
    expect(result.current.data).toBeUndefined();
    await act(async () => { await vi.advanceTimersByTimeAsync(REACTIVATION_DELAY_MS + 100); });
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(result.current.data?.memory?.used_bytes).toBe(1024);
    expect(mocks.get.mock.lastCall?.[0]).toContain("/servers/server-b/");
});

test("resets the delay after repeated stop and start transitions", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    mocks.get.mockResolvedValue(measurement(2048));
    const { result, rerender } = renderHook(({ active }) => useSwapMetrics("server-a", active), { wrapper, initialProps: { active: false } });
    rerender({ active: true });
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    rerender({ active: false });
    rerender({ active: true });
    await act(async () => { await vi.advanceTimersByTimeAsync(REACTIVATION_DELAY_MS - 1); });
    expect(mocks.get).not.toHaveBeenCalled();
    expect(result.current.data).toBeUndefined();
    await act(async () => { await vi.advanceTimersByTimeAsync(101); });
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(mocks.get).toHaveBeenCalledTimes(1);
    expect(result.current.data?.memory?.used_bytes).toBe(2048);
});

test("shares initial measurements between simultaneous observers", async () => {
    const pending = deferred<ReturnType<typeof measurement>>();
    mocks.get.mockReturnValue(pending.promise);
    const first = renderHook(() => useSwapMetrics("server-a"), { wrapper });
    const second = renderHook(() => useSwapMetrics("server-a"), { wrapper });
    expect(mocks.get).toHaveBeenCalledTimes(1);
    await act(async () => { pending.resolve(measurement(4096)); });
    await waitFor(() => expect(first.result.current.data?.memory?.used_bytes).toBe(4096));
    await waitFor(() => expect(second.result.current.data?.memory?.used_bytes).toBe(4096));
    expect(mocks.get).toHaveBeenCalledTimes(1);
});

test("synchronizes freshness across active observers", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    mocks.get.mockResolvedValue(measurement(4096));
    const first = renderHook(() => useSwapMetrics("server-a"), { wrapper });
    const second = renderHook(({ active }) => useSwapMetrics("server-a", active), { wrapper, initialProps: { active: true } });
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(first.result.current.data?.memory?.used_bytes).toBe(4096);
    second.rerender({ active: false });
    second.rerender({ active: true });
    expect(second.result.current.data).toBeUndefined();
    expect(first.result.current.data).toBeUndefined();
    mocks.get.mockResolvedValue(measurement(2048));
    await act(async () => { await vi.advanceTimersByTimeAsync(REACTIVATION_DELAY_MS + 100); });
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(second.result.current.data?.memory?.used_bytes).toBe(2048);
    expect(first.result.current.data?.memory?.used_bytes).toBe(2048);
});

test("does not restore pre-stop measurements after remounting", async () => {
    mocks.get.mockResolvedValue(measurement(4096));
    const first = renderHook(({ active }) => useSwapMetrics("server-a", active), { wrapper, initialProps: { active: true } });
    await waitFor(() => expect(first.result.current.data?.memory?.used_bytes).toBe(4096));
    first.rerender({ active: false });
    first.unmount();
    const pending = deferred<ReturnType<typeof measurement>>();
    mocks.get.mockReturnValue(pending.promise);
    const second = renderHook(() => useSwapMetrics("server-a"), { wrapper });
    expect(second.result.current.data).toBeUndefined();
});

test("recovers fresh measurements after remounting and waiting", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    mocks.get.mockResolvedValue(measurement(4096));
    const first = renderHook(({ active }) => useSwapMetrics("server-a", active), { wrapper, initialProps: { active: true } });
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(first.result.current.data?.memory?.used_bytes).toBe(4096);
    first.rerender({ active: false });
    first.unmount();
    mocks.get.mockResolvedValue(measurement(2048));
    const second = renderHook(() => useSwapMetrics("server-a"), { wrapper });
    expect(second.result.current.data).toBeUndefined();
    await act(async () => { await vi.advanceTimersByTimeAsync(REACTIVATION_DELAY_MS - 1); });
    expect(mocks.get).toHaveBeenCalledTimes(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(101); });
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(mocks.get).toHaveBeenCalledTimes(2);
    expect(second.result.current.data?.memory?.used_bytes).toBe(2048);
});
