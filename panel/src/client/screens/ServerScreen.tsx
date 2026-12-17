import { useServerPowerState } from "../hooks/useServerPowerState";
import { ServerContentBlock, useCurrentServerRequired } from "@pterodactyl/sdk";
import MetricsCards from "../components/MetricsCards";

export default function ServerScreen() {
    const server = useCurrentServerRequired();
    const state = useServerPowerState(server.attributes.uuid);
    return (
        <ServerContentBlock title="Server Swap Monitor">
            <div className="ssm:grid ssm:gap-4">
                <h2 className="ssm:text-xl ssm:font-semibold">Memory and Swap Monitoring</h2>
                <MetricsCards key={server.attributes.uuid} uuid={server.attributes.uuid} state={state} />
                <p className="ssm:text-sm ssm:text-muted-foreground">Statistics are collected from Linux cgroup v2 and refreshed every 10 seconds while this page is visible. Working-set RAM excludes inactive filesystem cache when supported by the collector. Legacy collectors report raw RAM usage. Limits reflect the actual Linux cgroup configuration.</p>
            </div>
        </ServerContentBlock>
    );
}
