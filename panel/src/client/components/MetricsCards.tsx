import type { PowerState } from "../hooks/useServerPowerState";
import { TitledGreyBox } from "@pterodactyl/sdk";
import { useSwapMetrics, type Metric } from "../hooks/useSwapMetrics";

function formatBytes(bytes: number): string {
    if (bytes === 0) return "0 B";
    const units = ["B", "KiB", "MiB", "GiB", "TiB", "PiB"];
    const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return `${(bytes / Math.pow(1024, index)).toFixed(2)} ${units[index]}`;
}

function MetricCard({ title, metric }: { title: string; metric: Metric }) {
    const percentage = metric.limit_bytes !== null && metric.limit_bytes > 0 ? metric.used_bytes / metric.limit_bytes * 100 : null;
    return (
        <TitledGreyBox title={title}>
            <div className="ssm:text-xl ssm:font-semibold">{formatBytes(metric.used_bytes)}</div>
            <div className="ssm:text-sm ssm:text-muted-foreground">{metric.limit_bytes === null ? "No separate limit" : metric.limit_bytes === 0 && title === "Swap Usage" ? "Swap disabled" : `Limit: ${formatBytes(metric.limit_bytes)}`}</div>
            {percentage !== null && <>
                <progress value={Math.min(percentage, 100)} max={100} aria-label={title} style={{ width: "100%", marginTop: 8 }} />
                <div className="ssm:text-sm">{percentage.toFixed(1)}% used</div>
            </>}
        </TitledGreyBox>
    );
}

export default function MetricsCards({ uuid, compact = false, state = "unknown" }: { uuid: string; compact?: boolean; state?: PowerState }) {
    const active = state === "running" || state === "starting" || state === "unknown";
    const query = useSwapMetrics(uuid, active);
    if (state === "offline" || state === "stopped") return <p className="ssm:text-sm">Server is offline.</p>;
    if (state === "stopping") return <p className="ssm:text-sm">Server is stopping.</p>;
    if (state === "suspended") return <p className="ssm:text-sm">Server is suspended.</p>;
    if (query.isError) return <p className="ssm:text-sm">Swap monitoring unavailable or access denied.</p>;
    if (query.isPending) return <p className="ssm:text-sm">Loading memory statistics...</p>;
    const data = query.data;
    if (!data) return <p className="ssm:text-sm">Waiting for fresh memory statistics...</p>;
    if (data.status !== "ok" || !data.memory || !data.swap) {
        const messages = { disabled: "Monitoring is disabled for this node.", misconfigured: "Collector configuration is incomplete.", not_running: "Running server container not found.", unavailable: "Collector unavailable.", ok: "Incomplete collector response." };
        return <p className="ssm:text-sm">{messages[data.status]}</p>;
    }
    const combined: Metric = {
        used_bytes: data.memory.used_bytes + data.swap.used_bytes,
        limit_bytes: data.memory.limit_bytes === null || data.swap.limit_bytes === null ? null : data.memory.limit_bytes + data.swap.limit_bytes,
    };
    if (compact) return <p className="ssm:text-sm">RAM: {formatBytes(data.memory.used_bytes)} | Swap: {formatBytes(data.swap.used_bytes)} | Total: {formatBytes(combined.used_bytes)}</p>;
    return (
        <div className="ssm:grid ssm:gap-4 ssm:grid-cols-1 ssm:md:grid-cols-3">
            <MetricCard title={data.memory.accounting === "working-set" ? "Working-set RAM" : "RAM Usage"} metric={data.memory} />
            <MetricCard title="Swap Usage" metric={data.swap} />
            <MetricCard title="RAM + Swap" metric={combined} />
            {data.memory.accounting === "working-set" && data.memory.raw_used_bytes !== undefined && <MetricCard title="Raw RAM Usage" metric={{ used_bytes: data.memory.raw_used_bytes, limit_bytes: data.memory.limit_bytes }} />}
            {data.memory.inactive_file_bytes != null && <TitledGreyBox title="Inactive Filesystem Cache"><div className="ssm:text-xl ssm:font-semibold">{formatBytes(data.memory.inactive_file_bytes)}</div><div className="ssm:text-sm ssm:text-muted-foreground">Excluded from working-set RAM</div></TitledGreyBox>}
            <TitledGreyBox title="Collector Status"><div className="ssm:text-xl ssm:font-semibold">Last request successful</div><div className="ssm:text-sm ssm:text-muted-foreground">{data.timestamp ? `Last measurement: ${new Date(data.timestamp * 1000).toLocaleTimeString()}` : "Measurement time unavailable"}</div></TitledGreyBox>
        </div>
    );
}
