import type { FormExtensionProps } from "@pterodactyl/sdk";

export default function NodeConfiguration({ field }: FormExtensionProps) {
    const enabled = field("enabled");
    const ip = field("collector_ip");
    const port = field("collector_port");
    return (
        <div className="ssm:grid ssm:gap-4">
            <label htmlFor={enabled.id}>
                <input id={enabled.id} type="checkbox" checked={enabled.value === true} onChange={(event) => enabled.setValue(event.target.checked)} /> Enable Server Swap Monitor
            </label>
            {enabled.error && <p role="alert">{enabled.error}</p>}
            <label htmlFor={ip.id}>Collector IPv4 address</label>
            <input id={ip.id} className="ssm:border ssm:rounded ssm:p-2" value={String(ip.value ?? "")} placeholder="192.168.100.10" onChange={(event) => ip.setValue(event.target.value)} />
            {ip.error && <p role="alert">{ip.error}</p>}
            <label htmlFor={port.id}>Collector port</label>
            <input id={port.id} type="number" value={8787} readOnly />
            {port.error && <p role="alert">{port.error}</p>}
            <p className="ssm:text-sm ssm:text-muted-foreground">The collector token must be configured through the Panel terminal. The node CA certificate must be installed on the Panel host. TLS verification is mandatory.</p>
        </div>
    );
}
