# Installation Guide

## 1. Prerequisites

> **Beta release:** Server Swap Monitor v0.3.1 is prerelease software. Evaluate it on a test installation before deploying it to production.

Read the [project README](../README.md) and [Security Guide](SECURITY.md) before installing.

Requirements:

- Pterodactyl Panel and SDK 2.0.0 stable or compatible later 2.x versions.
- PHP 8.3 or later within the 8.x series.
- Linux Wings nodes using Docker with cgroup v2.
- Python 3, OpenSSL, systemd, curl and standard Linux command-line utilities.
- Active UFW with a default-deny incoming policy for the supplied collector installer.
- Private IPv4 connectivity between the Panel and collector nodes over TCP port 8787.

Panel 2.0.0 stable and PHP 8.5 have been validated in production. Other accepted versions may require additional compatibility testing.

Back up the Panel database, environment configuration including APP_KEY, existing extensions and any existing collector CA certificates before installation. Store backups securely and retain a tested recovery procedure.

## 2. Verify the distribution

Obtain the release archive and its corresponding SHA-256 checksum file from the official project release page. Verify the archive using `sha256sum -c` with the supplied checksum filename before extracting it.

Extract the verified archive into a new empty directory.

From the extracted distribution directory:

    sha256sum -c SHA256SUMS

Stop if any checksum fails.

Checksums detect corruption or unexpected file changes but do not independently authenticate the publisher. Obtain both the archive and its checksum from a trusted release source.

## 3. Install the Panel extension

Run as root on the Panel host. Replace /path/to/distribution with the extracted distribution directory.

    cd /var/www/pterodactyl && php artisan p:extension:install /path/to/distribution/panel/server-swap-monitor-v0.3.1-beta.1.pteroext --enable

    php artisan p:extension:list

    php artisan p:extension:doctor /var/www/pterodactyl/extensions/server-swap-monitor

## 4. Install the node collector

These instructions apply to new collector installations. If collector v0.2.0 is already installed and working, retain the existing installation and credentials. For older installations, follow the [Upgrade and Rollback Guide](UPGRADING.md).

Transfer collector/server-swap-monitor-collector-v0.2.0.tar.gz to each intended Wings node using a trusted transfer method.

Extract the archive into a new empty directory and enter the directory containing install.sh.

    sha256sum -c SHA256SUMS

Run the following commands as root on the intended Wings node. Replace NODE_IP and PANEL_IP with their respective actual private IPv4 addresses. Do not run these collector installation commands on the Panel host unless it is also the intended Wings node.

    bash preflight.sh NODE_IP PANEL_IP

    bash install.sh NODE_IP PANEL_IP

    bash verify.sh 0.2.0

The installer creates dedicated TLS credentials, a systemd service and a restricted UFW firewall rule.

Do not disable the firewall or bypass failed prerequisite checks.

## 5. Register each collector

Follow CONFIGURATION.md on the Panel host.

## 6. Verify functionality

Refresh the Panel browser, open a running game server and inspect the console sidebar and Server Swap Monitor page.

No Wings modifications or game server restarts are required for normal installation.
