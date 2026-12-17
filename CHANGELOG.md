# Changelog

## v0.3.1-beta.1 — Public beta

### Publication and compatibility

- Established Pterodactyl Panel and SDK 2.0.0 stable as the minimum supported versions.
- Verified existing extension runtime functionality following the production Panel upgrade to 2.0.0 stable.
- Prepared an isolated development environment using the pinned stable upstream SDK.
- Added reproducible dependency installation and automated CI configuration.
- Improved portability of backend and collector tests.
- Removed environment-specific infrastructure identifiers from publication source files.
- Disabled source map generation for release builds.
- Adopted the MIT License and preserved applicable third-party license notices.
- Consolidated project documentation and expanded installation, development, security and upgrade guidance.
- Documented known beta limitations and outstanding production validation requirements.
- Retained collector v0.2.0 without runtime code changes.

## Panel v0.3.1

- Added backend measurement age tracking independent of cache retrieval time.
- Added rejection of expired, invalid and future-dated measurements.
- Improved frontend measurement freshness validation.
- Improved stale measurement protection during server power transitions.
- Added shared reactivation boundaries across active monitoring observers.
- Improved measurement recovery following component remounts.
- Added freshness checks for live and polled server power states.
- Added browser visibility and focus freshness handling.
- Expanded automated testing to 107 frontend, 71 backend and 6 authorization checks.
- Verified production backend startup, shutdown and restart handling.
- Verified live RAM accounting with Rust and Minecraft servers.
- Retained compatibility with collector v0.2.0 without collector changes.

## Panel v0.3.0

- Added detailed raw RAM and inactive filesystem cache measurements.
- Added memory accounting method reporting.
- Expanded the dedicated monitoring page.
- Improved stopped and suspended server handling.
- Added measurement freshness checks.
- Added delayed refresh following server reactivation.
- Strengthened collector response validation.
- Expanded automated frontend and backend testing.

## Panel v0.2.0

- Integrated swap statistics into the native console statistics sidebar.
- Added combined RAM and swap usage.
- Preserved native Pterodactyl statistics.

## Collector v0.2.0

- Added Docker-style working-set RAM accounting.
- Added raw memory and inactive filesystem cache fields.
- Added collector upgrade and rollback tooling.
- Improved installer verification.

## Panel and collector v0.1.0

- Initial Server Swap Monitor implementation.
- Added authenticated HTTPS collector communication.
- Added per-server cgroup v2 measurements.
- Added multi-node configuration and server access permissions.

### Maintenance tooling

- Added manual TLS certificate renewal with automatic rollback attempts.
- Added backup-first collector uninstallation.
- Added scoped Panel node unregistration with encrypted settings backups.
- Added legacy collector installation compatibility.
- Added certificate renewal and uninstallation documentation.
- Verified maintenance operations using isolated test fixtures.
- Confirmed firewall rule format compatibility on two production nodes.
