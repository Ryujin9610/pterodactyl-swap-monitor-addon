# Upgrade and Rollback Guide

## Before upgrading

Server Swap Monitor v0.3.1 is a beta release. Test upgrades in an isolated environment before applying them to production. Verify compatibility with the currently installed Panel version before replacing an extension.

Verify package checksums and compatibility. Retain the previous working extension and collector packages.

Back up the Panel database, .env file, installed extensions and collector CA certificates. Protect backups against unauthorized access.

Back up node collector configuration and credentials separately before collector maintenance.

## Panel upgrade

Run as root on the Panel host:

    cd /var/www/pterodactyl && php artisan p:extension:install /path/to/new-release.pteroext --replace --enable

    php artisan p:extension:list

    php artisan p:extension:doctor /var/www/pterodactyl/extensions/server-swap-monitor

Verify existing node configuration, backend measurements and browser functionality.

Panel v0.3.1 works with collector v0.2.0. Existing v0.2.0 collectors do not require an upgrade or restart.

The v0.3.1 frontend and backend must be installed together because successful measurements now include measurement_age_ms.

Refresh open Panel browser tabs after upgrading to load the matching frontend build.

The Panel queue worker may restart gracefully during extension installation. Verify that it returns to its active state.

Retain the previous known-working Panel extension package as a rollback option. For upgrades from v0.3.0, retain that package and verify its compatibility with the currently installed Panel before attempting rollback.

## Collector upgrade

The included collector upgrade script supports upgrading an existing v0.1.0 collector to v0.2.0.

Extract the collector archive into a new empty directory and enter the directory containing upgrade.sh.

    sha256sum -c SHA256SUMS

    bash upgrade.sh

    bash verify.sh 0.2.0

The script backs up the previous collector program, replaces it, restarts only the collector service and attempts rollback if verification fails.

Existing credentials and firewall configuration are retained.

## Panel rollback

If the new extension fails, reinstall the previous compatible package:

    cd /var/www/pterodactyl && php artisan p:extension:disable server-swap-monitor && php artisan p:extension:install /path/to/previous-release.pteroext --replace --enable

Verify the installed version and node settings after rollback.

## Collector rollback

The upgrade script attempts automatic rollback on failure. If rollback also fails, inspect the reported backup directory and collector service logs before proceeding.

Do not delete credentials or reinstall Wings to resolve a collector upgrade failure.

Database restoration is a last resort and should not be performed routinely during extension rollback.
