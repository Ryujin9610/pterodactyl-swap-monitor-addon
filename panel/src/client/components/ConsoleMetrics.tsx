import type { SdkServer, SlotComponentProps } from "@pterodactyl/sdk";
import MetricsCards from "./MetricsCards";

export default function ConsoleMetrics({ data, compact }: SlotComponentProps<SdkServer>) {
    return <MetricsCards key={data.attributes.uuid} uuid={data.attributes.uuid} compact={compact} />;
}
