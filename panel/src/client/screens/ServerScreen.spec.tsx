import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { createExtensionTestHost, createTestServer } from "@pterodactyl/sdk/testing";
import ServerScreen from "./ServerScreen";
import { useServerPowerState } from "../hooks/useServerPowerState";

vi.mock("../hooks/useServerPowerState", () => ({ useServerPowerState: vi.fn(() => "running") }));
import { useSwapMetrics } from "../hooks/useSwapMetrics";

vi.mock("../hooks/useSwapMetrics", () => ({ useSwapMetrics: vi.fn() }));

function renderMetrics(data: unknown) {
    vi.mocked(useSwapMetrics).mockReturnValue({ isError: false, isPending: false, data } as ReturnType<typeof useSwapMetrics>);
    const host = createExtensionTestHost({ extensionId: "server-swap-monitor", server: createTestServer() });
    render(<ServerScreen />, { wrapper: host.Wrapper });
    return host;
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });

test("renders RAM, swap and combined usage", async () => {
    const host = renderMetrics({ status: "ok", memory: { used_bytes: 4294967296, limit_bytes: 8589934592 }, swap: { used_bytes: 1073741824, limit_bytes: null } });
    try {
        expect(await screen.findByText("RAM Usage")).toBeTruthy();
        expect(await screen.findByText("Swap Usage")).toBeTruthy();
        expect(await screen.findByText("RAM + Swap")).toBeTruthy();
        expect(await screen.findByText("4.00 GiB")).toBeTruthy();
        expect(await screen.findByText("1.00 GiB")).toBeTruthy();
        expect(await screen.findByText("5.00 GiB")).toBeTruthy();
        expect(await screen.findAllByText("No separate limit")).toHaveLength(2);
    } finally { cleanup(); host.dispose(); }
});

test.each([
    ["disabled", "Monitoring is disabled for this node."],
    ["unavailable", "Collector unavailable."],
    ["not_running", "Running server container not found."],
    ["misconfigured", "Collector configuration is incomplete."],
])("renders the %s status", async (status, message) => {
    const host = renderMetrics({ status });
    try { expect(await screen.findByText(message)).toBeTruthy(); }
    finally { cleanup(); host.dispose(); }
});

test.each([["offline", "Server is offline."], ["stopped", "Server is offline."], ["stopping", "Server is stopping."], ["suspended", "Server is suspended."]] as const)("hides measurements while %s", async (state, message) => {
    vi.mocked(useServerPowerState).mockReturnValue(state);
    const host = renderMetrics({ status: "ok", memory: { used_bytes: 4096, limit_bytes: 8192 }, swap: { used_bytes: 1024, limit_bytes: null } });
    try {
        expect(await screen.findByText(message)).toBeTruthy();
        expect(screen.queryByText("Swap Usage")).toBeNull();
        expect(useSwapMetrics).toHaveBeenCalledWith(expect.any(String), false);
    } finally { cleanup(); host.dispose(); vi.mocked(useServerPowerState).mockReturnValue("running"); }
});

test("renders detailed working-set accounting", async () => {
    const host = renderMetrics({ status: "ok", timestamp: 1797440000, memory: { used_bytes: 4294967296, raw_used_bytes: 6442450944, inactive_file_bytes: 2147483648, limit_bytes: 8589934592, accounting: "working-set" }, swap: { used_bytes: 0, limit_bytes: 0 } });
    try {
        expect(await screen.findByText("Working-set RAM")).toBeTruthy();
        expect(await screen.findByText("Raw RAM Usage")).toBeTruthy();
        expect(await screen.findByText("Inactive Filesystem Cache")).toBeTruthy();
        expect(await screen.findByText("6.00 GiB")).toBeTruthy();
        expect(await screen.findByText("2.00 GiB")).toBeTruthy();
        expect(await screen.findByText("Swap disabled")).toBeTruthy();
        expect(await screen.findByText("Last request successful")).toBeTruthy();
        expect(await screen.findByText(/^Last measurement:/)).toBeTruthy();
    } finally { cleanup(); host.dispose(); }
});
