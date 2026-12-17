import type { QueryClient } from "@tanstack/react-query";

type Listener = () => void;
const boundaries = new WeakMap<QueryClient, Map<string, number>>();
const subscriptions = new WeakMap<QueryClient, Map<string, Set<Listener>>>();

export function getServerBoundary(client: QueryClient, uuid: string): number {
    return boundaries.get(client)?.get(uuid) ?? 0;
}

export function subscribeServerBoundary(client: QueryClient, uuid: string, listener: Listener): () => void {
    let entries = subscriptions.get(client);
    if (!entries) {
        entries = new Map();
        subscriptions.set(client, entries);
    }
    let listeners = entries.get(uuid);
    if (!listeners) {
        listeners = new Set();
        entries.set(uuid, listeners);
    }
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
        if (listeners.size === 0) entries.delete(uuid);
    };
}

export function setServerBoundary(client: QueryClient, uuid: string, boundary: number): void {
    if (!Number.isFinite(boundary) || boundary <= getServerBoundary(client, uuid)) return;
    let entries = boundaries.get(client);
    if (!entries) {
        entries = new Map();
        boundaries.set(client, entries);
    }
    entries.set(uuid, boundary);
    for (const listener of [...(subscriptions.get(client)?.get(uuid) ?? [])]) listener();
}
