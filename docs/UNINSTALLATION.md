# Uninstallation

## Overview

Server Swap Monitor consists of a Panel extension and independently installed node collectors.

Removing the extension does not automatically remove collectors. Removing a collector does not remove its Pterodactyl node or game servers.

Back up the Panel database, environment configuration and encryption key before applying removal operations.

## Unregister an individual node

Run on the Panel host as root. Replace the placeholders with the verified node identity.

```bash
php unregister-node.php NODE_ID NODE_NAME NODE_UUID --dry-run
php unregister-node.php NODE_ID NODE_NAME NODE_UUID --apply
```

Only the selected node's Server Swap Monitor settings and CA certificate are removed.

The Pterodactyl node, game servers and unrelated extension settings are preserved.

Protected backups are retained under /root/server-swap-monitor-unregister-backups.

The settings backup is encrypted using the original Laravel APP_KEY. Preserve that key securely.

## Remove a node collector

Run on the selected collector node as root. Replace PANEL_IP with the verified private IPv4 address of the Panel host.

```bash
bash uninstall-collector.sh PANEL_IP --dry-run
bash uninstall-collector.sh PANEL_IP --apply
```

The tool stops and disables only the collector service and removes its exact matching UFW rule.

The collector application, configuration, certificates and credentials are retained in a protected recovery backup.

Backups are stored under /root/server-swap-monitor-uninstall-backups.

Legacy installations without a panel-ip file are supported when the exact firewall rule matches the supplied Panel address.

## Remove the entire Panel extension

Unregister the relevant nodes and remove their collectors before removing the extension.

Run on the Panel host:

```bash
cd /var/www/pterodactyl
php artisan p:extension:disable server-swap-monitor
php artisan p:extension:remove server-swap-monitor
```

## Recovery and limitations

Verify backup checksums before attempting manual recovery.

Collector uninstallation does not automatically roll back partially completed removal operations.

Panel unregistration uses a database transaction and attempts CA recovery on failure. Database and filesystem operations are not jointly atomic.

Avoid concurrent administrative configuration changes during maintenance.

Removal and recovery have passed isolated tests. Production removal and actual MariaDB transaction failure recovery have not been tested.

Never publish recovery backups, private keys, authentication tokens or Panel encryption keys.
