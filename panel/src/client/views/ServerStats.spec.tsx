import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { createExtensionTestHost, createTestServer } from "@pterodactyl/sdk/testing";
import type { ViewProps } from "@pterodactyl/sdk";
import ServerStats from "./ServerStats";
import { useSwapMetrics } from "../hooks/useSwapMetrics";

vi.mock("../hooks/useSwapMetrics", async (importOriginal) => ({ ...await importOriginal<typeof import("../hooks/useSwapMetrics")>(), useSwapMetrics: vi.fn() }));

const model = { state: "running", address: "localhost:28015", uptime: 1000, cpu: { value: 10, limit: 100 }, memory: { value: 4294967296, limit: 8589934592 }, disk: { value: 0, limit: 0 }, network: { rx: 0, tx: 0 } } as ViewProps<"server.stats">["model"];
const Default = () => <div>Native statistics</div>;
const metrics = { status: "ok", memory: { used_bytes: 4294967296, limit_bytes: 8589934592 }, swap: { used_bytes: 1073741824, limit_bytes: null } };

function renderStats(data: unknown, isError = false, isPending = false, state = model.state) {
    vi.mocked(useSwapMetrics).mockReturnValue({ data, isError, isPending } as ReturnType<typeof useSwapMetrics>);
    const host = createExtensionTestHost({ extensionId: "server-swap-monitor", server: createTestServer() });
    render(<ServerStats Default={Default} model={{ ...model, state }} />, { wrapper: host.Wrapper });
    return host;
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });

test("preserves native statistics and renders swap cards", async () => {
    const host = renderStats(metrics);
    try {
        expect(await screen.findByText("Native statistics")).toBeTruthy();
        expect(await screen.findByText("Swap Usage")).toBeTruthy();
        expect(await screen.findByText("RAM + Swap")).toBeTruthy();
        expect(await screen.findByText(/^1(?:\.0+)? GiB$/)).toBeTruthy();
        expect(await screen.findByText(/^5(?:\.0+)? GiB$/)).toBeTruthy();
    } finally { cleanup(); host.dispose(); }
});

test.each(["disabled", "unavailable", "not_running", "misconfigured"])("preserves native statistics when status is %s", async (status) => {
    const host = renderStats({ status });
    try {
        expect(await screen.findByText("Native statistics")).toBeTruthy();
        expect(screen.queryByText("Swap Usage")).toBeNull();
        expect(screen.queryByText("RAM + Swap")).toBeNull();
    } finally { cleanup(); host.dispose(); }
});

test("hides stale statistics after a request error", async () => {
    const host = renderStats(metrics, true);
    try {
        expect(await screen.findByText("Native statistics")).toBeTruthy();
        expect(screen.queryByText("Swap Usage")).toBeNull();
    } finally { cleanup(); host.dispose(); }
});

test("preserves native statistics while loading", async () => {
    const host = renderStats(undefined, false, true);
    try {
        expect(await screen.findByText("Native statistics")).toBeTruthy();
        expect(screen.queryByText("Swap Usage")).toBeNull();
    } finally { cleanup(); host.dispose(); }
});

test("renders finite swap and combined limits", async () => {
    const host = renderStats({ ...metrics, swap: { used_bytes: 1073741824, limit_bytes: 2147483648 } });
    try {
        expect(await screen.findByText(/^\/ 2(?:\.0+)? GiB$/)).toBeTruthy();
        expect(await screen.findByText(/^\/ 10(?:\.0+)? GiB$/)).toBeTruthy();
    } finally { cleanup(); host.dispose(); }
});

test.each(["offline", "stopping"] as const)("hides cached metrics while %s", async (state) => {
    const host = renderStats(metrics, false, false, state);
    try {
        expect(await screen.findByText("Native statistics")).toBeTruthy();
        expect(screen.queryByText("Swap Usage")).toBeNull();
        expect(screen.queryByText("RAM + Swap")).toBeNull();
        expect(useSwapMetrics).toHaveBeenCalledWith(expect.any(String), false);
    } finally { cleanup(); host.dispose(); }
});
