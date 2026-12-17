import { useEffect, useState } from "react";
import { useServerResources, useServerWebsocketEvent } from "@pterodactyl/sdk";

export const LIVE_STATE_MAX_AGE_MS = 30000;
export const RESOURCE_STATE_MAX_AGE_MS = 60000;

export function isPowerStateFresh(timestamp: number, now: number, maxAge: number): boolean {
    return Number.isFinite(timestamp) && Number.isFinite(now) && timestamp > 0 && now >= timestamp && now - timestamp <= maxAge;
}

export type PowerState = "offline" | "stopped" | "starting" | "running" | "stopping" | "unknown" | "suspended";

export function normalizePowerState(value: unknown): PowerState {
    switch (value) {
        case "offline": case "stopped": case "starting": case "running": case "stopping": return value;
        default: return "unknown";
    }
}

export function useServerPowerState(uuid: string): PowerState {
    const resources = useServerResources(uuid);
    const [now, setNow] = useState(Date.now);
    useEffect(() => {
        const refresh = () => setNow(Date.now());
        refresh();
        const timer = setInterval(refresh, 1000);
        document.addEventListener("visibilitychange", refresh);
        window.addEventListener("focus", refresh);
        return () => {
            clearInterval(timer);
            document.removeEventListener("visibilitychange", refresh);
            window.removeEventListener("focus", refresh);
        };
    }, [uuid]);
    const [live, setLive] = useState<{ uuid: string; state: PowerState; timestamp: number }>();
    useServerWebsocketEvent("status", (value) => {
        const state = normalizePowerState(value);
        if (state !== "unknown") setLive({ uuid, state, timestamp: Date.now() });
    });
    if (resources.data?.attributes.is_suspended) return "suspended";
    const currentTime = Math.max(now, Date.now());
    const resourceFresh = !resources.isError && isPowerStateFresh(resources.dataUpdatedAt, currentTime, RESOURCE_STATE_MAX_AGE_MS);
    if (live?.uuid === uuid && isPowerStateFresh(live.timestamp, currentTime, LIVE_STATE_MAX_AGE_MS) && (!resourceFresh || live.timestamp >= resources.dataUpdatedAt)) return live.state;
    return resourceFresh ? normalizePowerState(resources.data?.attributes.current_state) : "unknown";
}
