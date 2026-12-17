import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { http } from "@pterodactyl/sdk/api";

import { getServerBoundary, setServerBoundary, subscribeServerBoundary } from "./serverFreshness";

export interface Metric {
    used_bytes: number;
    limit_bytes: number | null;
}

export interface MemoryMetric extends Metric {
    raw_used_bytes?: number;
    inactive_file_bytes?: number | null;
    accounting?: "working-set" | "raw";
}

export interface Metrics {
    status: "ok" | "disabled" | "misconfigured" | "not_running" | "unavailable";
    source?: string;
    timestamp?: number;
    measurement_age_ms?: number;
    memory?: MemoryMetric;
    swap?: Metric;
}

export const REACTIVATION_DELAY_MS = 11000;

interface MeasurementResponse {
    metrics: Metrics;
    requestedAt: number;
}

interface Activation {
    uuid: string;
    active: boolean;
    generation: number;
    readyAt: number;
}

export function useSwapMetrics(uuid: string, active = true) {
    const queryClient = useQueryClient();
    const subscribe = useCallback((listener: () => void) => subscribeServerBoundary(queryClient, uuid, listener), [queryClient, uuid]);
    const getSnapshot = useCallback(() => getServerBoundary(queryClient, uuid), [queryClient, uuid]);
    const sharedBoundary = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
    const previous = useRef({ uuid, active });
    useEffect(() => {
        const prior = previous.current;
        previous.current = { uuid, active };
        if (prior.uuid === uuid && prior.active && !active) {
            setServerBoundary(queryClient, uuid, Date.now() + REACTIVATION_DELAY_MS);
        }
    }, [uuid, active, queryClient]);
    const [activation, setActivation] = useState<Activation>(() => ({ uuid, active, generation: 0, readyAt: getServerBoundary(queryClient, uuid) }));
    const [now, setNow] = useState(Date.now);
    const changed = activation.uuid !== uuid || activation.active !== active;
    if (changed) {
        setActivation({ uuid, active, generation: activation.generation + 1, readyAt: active ? Date.now() + REACTIVATION_DELAY_MS : 0 });
    }
    const effectiveReadyAt = Math.max(activation.readyAt, sharedBoundary);
    const ready = Boolean(uuid) && active && !changed && now >= effectiveReadyAt;
    const query = useQuery<MeasurementResponse>({
        queryKey: ["server-swap-monitor", uuid, effectiveReadyAt, activation.generation],
        queryFn: async ({ signal }) => {
            const requestedAt = Date.now();
            const response = await http.get<Metrics>(`/api/client/servers/${encodeURIComponent(uuid)}/extensions/server-swap-monitor/resources`, { signal, timeout: 8000 });
            return { metrics: response.data, requestedAt };
        },
        enabled: ready,
        refetchInterval: 10000,
        refetchIntervalInBackground: false,
        staleTime: 5000,
        retry: false,
    });
    useEffect(() => {
        if (!active) return;
        const refreshClock = () => setNow(Date.now());
        refreshClock();
        const timer = setInterval(refreshClock, 1000);
        const wake = setTimeout(refreshClock, Math.max(0, effectiveReadyAt - Date.now()));
        document.addEventListener("visibilitychange", refreshClock);
        window.addEventListener("focus", refreshClock);
        return () => {
            clearInterval(timer);
            clearTimeout(wake);
            document.removeEventListener("visibilitychange", refreshClock);
            window.removeEventListener("focus", refreshClock);
        };
    }, [active, uuid, effectiveReadyAt]);
    const freshRequest = Boolean(query.data && query.data.requestedAt >= effectiveReadyAt);
    const waiting = active && (!ready || (!query.isError && !freshRequest));
    const metrics = query.data?.metrics;
    const expired = metrics?.status === "ok" && isBackendMeasurementExpired(metrics.measurement_age_ms, query.data?.requestedAt ?? 0, Math.max(now, Date.now()));
    const data = !active || !ready || !freshRequest || query.isError ? undefined : expired ? { status: "unavailable" as const } : metrics;
    return { ...query, isPending: active && (waiting || query.isPending), data };
}

export function usagePercentage(used: number, limit: number | null): number | undefined {
    return limit !== null && limit > 0 ? Math.min(100, Math.max(0, used / limit * 100)) : undefined;
}

export const MAX_MEASUREMENT_AGE_MS = 30000;

export function isMeasurementExpired(updatedAt: number, now: number): boolean {
    return !Number.isFinite(updatedAt) || !Number.isFinite(now) || updatedAt <= 0 || now < updatedAt || now - updatedAt > MAX_MEASUREMENT_AGE_MS;
}

export function isBackendMeasurementExpired(age: unknown, requestedAt: number, now: number): boolean {
    if (typeof age !== "number" || !Number.isSafeInteger(age) || age < 0 || age > MAX_MEASUREMENT_AGE_MS) return true;
    if (isMeasurementExpired(requestedAt, now)) return true;
    return age + (now - requestedAt) > MAX_MEASUREMENT_AGE_MS;
}
