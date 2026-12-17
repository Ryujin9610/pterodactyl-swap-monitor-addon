import { expect, test, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { getServerBoundary, setServerBoundary, subscribeServerBoundary } from "./serverFreshness";

test("defaults to zero for an unknown server", () => {
    expect(getServerBoundary(new QueryClient(), "server-a")).toBe(0);
});

test("retains a recorded boundary", () => {
    const client = new QueryClient();
    setServerBoundary(client, "server-a", 12000);
    expect(getServerBoundary(client, "server-a")).toBe(12000);
});

test("does not allow a boundary to move backwards", () => {
    const client = new QueryClient();
    setServerBoundary(client, "server-a", 12000);
    setServerBoundary(client, "server-a", 6000);
    expect(getServerBoundary(client, "server-a")).toBe(12000);
});

test("isolates boundaries between servers", () => {
    const client = new QueryClient();
    setServerBoundary(client, "server-a", 12000);
    expect(getServerBoundary(client, "server-b")).toBe(0);
});

test("isolates boundaries between query clients", () => {
    const first = new QueryClient();
    const second = new QueryClient();
    setServerBoundary(first, "server-a", 12000);
    expect(getServerBoundary(second, "server-a")).toBe(0);
});

test("notifies subscribers when a boundary advances", () => {
    const client = new QueryClient();
    const listener = vi.fn();
    const unsubscribe = subscribeServerBoundary(client, "server-a", listener);
    setServerBoundary(client, "server-a", 12000);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
});

test("does not notify subscribers for unrelated servers", () => {
    const client = new QueryClient();
    const listener = vi.fn();
    const unsubscribe = subscribeServerBoundary(client, "server-a", listener);
    setServerBoundary(client, "server-b", 12000);
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
});

test("removes unsubscribed listeners", () => {
    const client = new QueryClient();
    const listener = vi.fn();
    const unsubscribe = subscribeServerBoundary(client, "server-a", listener);
    unsubscribe();
    setServerBoundary(client, "server-a", 12000);
    expect(listener).not.toHaveBeenCalled();
});

test("ignores unchanged and older boundaries", () => {
    const client = new QueryClient();
    setServerBoundary(client, "server-a", 12000);
    const listener = vi.fn();
    const unsubscribe = subscribeServerBoundary(client, "server-a", listener);
    setServerBoundary(client, "server-a", 12000);
    setServerBoundary(client, "server-a", 6000);
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
});

test("rejects non-finite boundaries", () => {
    const client = new QueryClient();
    setServerBoundary(client, "server-a", NaN);
    setServerBoundary(client, "server-a", Infinity);
    expect(getServerBoundary(client, "server-a")).toBe(0);
});
