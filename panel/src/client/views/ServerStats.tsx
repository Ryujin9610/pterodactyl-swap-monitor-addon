import { HardDrive, MemoryStick } from "lucide-react";
import { Stat, bytesToString, useCurrentServerRequired, type ViewProps } from "@pterodactyl/sdk";
import { useSwapMetrics, usagePercentage } from "../hooks/useSwapMetrics";

export default function ServerStats({ Default, className, model }: ViewProps<"server.stats">) {
    const server = useCurrentServerRequired();
    const query = useSwapMetrics(server.attributes.uuid, model.state === "running" || model.state === "starting");
    const data = query.data;
    const memory = data?.memory;
    const swap = data?.swap;
    const available = (model.state === "running" || model.state === "starting") && !query.isError && data?.status === "ok" && memory && swap;
    const total = (memory?.used_bytes ?? 0) + (swap?.used_bytes ?? 0);
    const combinedLimit = memory?.limit_bytes != null && swap?.limit_bytes != null ? memory.limit_bytes + swap.limit_bytes : null;
    return (
        <div className={className}>
            <Default className="ssm:col-span-full" />
            {available && (
                <div className="ssm:mt-4 ssm:grid ssm:grid-cols-6 ssm:gap-2 ssm:md:gap-4">
                    <Stat icon={HardDrive} label="Swap Usage" value={bytesToString(swap.used_bytes)} meter={usagePercentage(swap.used_bytes, swap.limit_bytes)} limit={swap.limit_bytes === null ? undefined : `/ ${bytesToString(swap.limit_bytes)}`} className="ssm:col-span-3 ssm:md:col-span-2 ssm:lg:col-span-6" />
                    <Stat icon={MemoryStick} label="RAM + Swap" value={bytesToString(total)} meter={usagePercentage(total, combinedLimit)} limit={combinedLimit === null ? undefined : `/ ${bytesToString(combinedLimit)}`} className="ssm:col-span-3 ssm:md:col-span-2 ssm:lg:col-span-6" />
                </div>
            )}
        </div>
    );
}
