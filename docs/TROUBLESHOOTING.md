# Troubleshooting Guide

## Collector unavailable

Confirm the node is powered on and reachable from the Panel.

On the affected node:

    systemctl is-active server-swap-monitor wings docker

    ss -ltnp "sport = :8787"

    journalctl -u server-swap-monitor -n 50 --no-pager

From the extracted collector installer directory:

    bash verify.sh 0.2.0

## Certificate errors

Check certificate expiration, private IPv4 address, Panel CA file and system clocks. Do not disable TLS verification.

## Authentication errors

Verify that the collector token belongs to the correct node. Do not print or share the token.

## Server not running

A not_running response means the collector did not find an eligible running container. Container transitions or collection failures can also produce this response.

    docker ps --filter label=Service=Pterodactyl

## Missing frontend statistics

Confirm the extension is enabled and passes p:extension:doctor with the installed extension path. Refresh the browser and inspect server permissions.

## Stale measurements

Panel v0.3.1 tracks measurement age independently of cache retrieval time. Successful measurements older than 30 seconds are rejected.

The frontend also checks elapsed request time conservatively and may temporarily hide measurements while waiting for fresh data.

After an observed server reactivation, monitoring may wait approximately 11 seconds before requesting new measurements. Normal polling occurs approximately every 10 seconds, with a five-second backend cache.

Background browser scheduling and delayed power state updates can affect recovery timing. If measurements remain unavailable, verify the server state, collector connectivity and extension version.

The frontend and backend must use matching extension versions. Refresh the browser after an upgrade.

## Unexpected memory differences

Raw cgroup RAM includes filesystem cache. Working-set RAM subtracts inactive_file. Measurements taken at different times can differ.

Configured Panel memory limits may differ from actual cgroup limits.

## Performance diagnostics

    systemctl show server-swap-monitor -p MemoryCurrent -p MemoryPeak -p CPUUsageNSec -p TasksCurrent -p NRestarts

CPUUsageNSec represents cumulative CPU time, not instantaneous utilization.

## Reporting issues

Include extension and collector versions, operating system, Docker cgroup version, sanitized error logs and reproduction steps. Remove credentials and other sensitive information before sharing.
