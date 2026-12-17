# Configuration Guide

## Node registration

Run the included registration tool as root on the Panel host after installing the extension and the remote collector.

The Panel must be installed at /var/www/pterodactyl.

Identify the correct database node ID, exact node name and private IPv4 address. The database ID is not necessarily the number in the node name. Replace all command placeholders with the actual values and retain quotation marks around node names containing spaces.

Verify the remote SSH host fingerprint through a trusted channel before adding it to known_hosts.

From the distribution tools directory:

    bash configure-panel.sh NODE_ID "NODE_NAME" NODE_IP SSH_USER

SSH_USER is optional and defaults to root. The selected account must have permission to read the remote Wings UUID, collector CA certificate and protected collector token.

The registration tool verifies the Panel node identity, remote Wings UUID, TLS certificate and bearer authentication before saving the configuration.

Existing collector configurations and CA certificates are not overwritten automatically.

## Node settings

- Enabled: controls whether the Panel queries the collector.
- Collector IP: private IPv4 address of the node.
- Collector port: TCP 8787.
- Collector token: generated during installation and stored server-side.
- CA certificate: /etc/server-swap-monitor/certs/node-NODE_ID-ca.crt on the Panel.

Use stable private addresses or DHCP reservations. Address changes require corresponding certificate and configuration updates.

## Server permissions

The extension uses the ext.server-swap-monitor.view permission.

Root administrators and server owners are authorized through the Panel policy. Ordinary subusers require the extension permission and access to the relevant server.

Live ordinary-user authorization testing remains pending in this beta release.

## Measurement behavior

Active frontend observers request metrics approximately every 10 seconds. The Panel caches collector results for 5 seconds.

Routine background-tab polling is disabled. Browser focus and visibility changes trigger freshness reevaluation.

Successful backend responses include measurement_age_ms, calculated from the beginning of the collector request rather than the cache retrieval time.

Measurements older than 30 seconds are rejected. The frontend conservatively includes elapsed client request time when evaluating freshness.

Live server power states expire after 30 seconds. Polled resource states expire after 60 seconds. If neither is sufficiently fresh, the power state is treated as unknown.

Observed server reactivation can introduce an approximately 11-second delay before requesting fresh measurements. This delay reduces the risk of displaying cached measurements from a previous server session but is not a strict synchronization guarantee.

Working-set RAM equals raw cgroup memory usage minus inactive file-backed memory, clamped to zero.

RAM plus swap equals working-set RAM plus current swap consumption.

A null swap limit means there is no separate cgroup swap limit. It does not imply unlimited physical swap capacity on the node. A zero swap limit means swap is disabled for that cgroup.

Unavailable or stopped servers must not be interpreted as consuming zero RAM.

Power state observations can temporarily disagree during server transitions. Shared freshness boundaries reduce stale measurement reuse between monitoring components but do not synchronize all power state observations.

Separate monitoring components may occasionally issue duplicate requests. Browser scheduling can affect refresh and recovery timing.
