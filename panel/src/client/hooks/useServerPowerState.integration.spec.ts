import { beforeEach, afterEach, expect, test, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useServerPowerState } from "./useServerPowerState";

const mocks = vi.hoisted(() => ({ resources: vi.fn(), websocket: vi.fn() }));
vi.mock("@pterodactyl/sdk", () => ({ useServerResources: mocks.resources, useServerWebsocketEvent: mocks.websocket }));

function resource(state: string, suspended = false, updatedAt = Date.now()) {
    return { data: { attributes: { current_state: state, is_suspended: suspended } }, dataUpdatedAt: updatedAt, isError: false };
}

function emit(state: string) {
    act(() => { mocks.websocket.mock.lastCall?.[1](state); });
}

beforeEach(() => {
    vi.clearAllMocks();
    mocks.resources.mockReturnValue(resource("running"));
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

test("uses polled power state", () => {
    const { result } = renderHook(() => useServerPowerState("server-a"));
    expect(result.current).toBe("running");
});

test("accepts live WebSocket state", () => {
    const { result } = renderHook(() => useServerPowerState("server-a"));
    emit("stopping");
    expect(result.current).toBe("stopping");
    emit("offline");
    expect(result.current).toBe("offline");
});

test("ignores invalid WebSocket state", () => {
    const { result } = renderHook(() => useServerPowerState("server-a"));
    emit("invalid");
    expect(result.current).toBe("running");
});

test("suspension takes precedence", () => {
    mocks.resources.mockReturnValue(resource("running", true));
    const { result } = renderHook(() => useServerPowerState("server-a"));
    emit("running");
    expect(result.current).toBe("suspended");
});

test("returns unknown on resource failure", () => {
    mocks.resources.mockReturnValue({ data: undefined, dataUpdatedAt: 0, isError: true });
    const { result } = renderHook(() => useServerPowerState("server-a"));
    expect(result.current).toBe("unknown");
});

test("does not reuse another servers live state", () => {
    const { result, rerender } = renderHook(({ uuid }) => useServerPowerState(uuid), { initialProps: { uuid: "server-a" } });
    emit("offline");
    expect(result.current).toBe("offline");
    rerender({ uuid: "server-b" });
    expect(result.current).toBe("running");
});

test("expires old WebSocket state and falls back to fresh resources", () => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    mocks.resources.mockReturnValue(resource("running"));
    const { result } = renderHook(() => useServerPowerState("server-a"));
    emit("stopping");
    expect(result.current).toBe("stopping");
    act(() => { vi.advanceTimersByTime(31000); });
    expect(result.current).toBe("running");
});

test("expires stale polled resource state", () => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    mocks.resources.mockReturnValue(resource("running"));
    const { result } = renderHook(() => useServerPowerState("server-a"));
    expect(result.current).toBe("running");
    act(() => { vi.advanceTimersByTime(61000); });
    expect(result.current).toBe("unknown");
});

test("expires WebSocket state when resource polling fails", () => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    mocks.resources.mockReturnValue({ data: undefined, dataUpdatedAt: 0, isError: true });
    const { result } = renderHook(() => useServerPowerState("server-a"));
    emit("running");
    expect(result.current).toBe("running");
    act(() => { vi.advanceTimersByTime(31000); });
    expect(result.current).toBe("unknown");
});

test("rejects future resource timestamps", () => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    mocks.resources.mockReturnValue(resource("running", false, 110000));
    const { result } = renderHook(() => useServerPowerState("server-a"));
    expect(result.current).toBe("unknown");
});

test("recovers when fresh resource data becomes available", () => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    mocks.resources.mockReturnValue(resource("running", false, 1000));
    const { result, rerender } = renderHook(() => useServerPowerState("server-a"));
    expect(result.current).toBe("unknown");
    mocks.resources.mockReturnValue(resource("running"));
    rerender();
    expect(result.current).toBe("running");
});

test.each(["visibilitychange", "focus"])("expires stale power state after browser %s", event => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    mocks.resources.mockReturnValue(resource("running"));
    const { result } = renderHook(() => useServerPowerState("server-a"));
    expect(result.current).toBe("running");
    vi.setSystemTime(161000);
    act(() => { (event === "focus" ? window : document).dispatchEvent(new Event(event)); });
    expect(result.current).toBe("unknown");
});

test("preserves fresh power state after browser focus", () => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    mocks.resources.mockReturnValue(resource("running"));
    const { result } = renderHook(() => useServerPowerState("server-a"));
    vi.setSystemTime(110000);
    act(() => { window.dispatchEvent(new Event("focus")); });
    expect(result.current).toBe("running");
});
