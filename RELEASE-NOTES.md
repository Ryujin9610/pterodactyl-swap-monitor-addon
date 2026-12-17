# Server Swap Monitor v0.3.1 Beta

> **Beta release:** Test this extension in an isolated environment before deploying it to production. Back up your Panel and existing collector configuration before installation or upgrades.

## Overview

Server Swap Monitor is an independent native Pterodactyl Panel 2.0 extension providing per-server RAM and swap monitoring without modifying Wings.

This beta is the first public release of the project.

## Highlights

- Native console sidebar swap statistics.
- Combined RAM and swap usage.
- Dedicated Server Swap Monitor page.
- Working-set RAM accounting, raw memory usage and inactive file cache information.
- Measurement age tracking and stale measurement protection.
- Improved server power transition handling.
- Secure HTTPS communication with individual node collectors.
- Server-level access permissions.
- Collector installation, upgrade, certificate renewal and removal tools.

## Compatibility

| Component | Version or requirement |
| --- | --- |
| Panel extension | 0.3.1 |
| Node collector | 0.2.0 |
| Pterodactyl Panel and SDK | 2.0.0 stable minimum, below 3.0.0-dev |
| PHP | 8.3 or later within the 8.x series |
| Node platform | Linux with Docker cgroup v2 |
| Collector installer firewall | UFW |

Pterodactyl Panel 2.0.0 stable and PHP 8.5 have been validated in production. Other accepted versions may require additional testing.

## Installation

The complete distribution archive is recommended for new installations because it contains the extension, collector, maintenance tools and documentation.

Verify the supplied SHA-256 checksums before installation.

Existing collector v0.2.0 installations do not require a collector upgrade.

Follow the installation and upgrade documentation included with the release.

## Testing

The publication regression suite completed successfully with 188 passing checks:

| Test suite | Passed |
| --- | ---: |
| Frontend | 107 |
| Backend collector | 71 |
| Backend permissions | 6 |
| Collector upgrade simulations | 4 |
| Total | 188 |

All 188 automated regression checks passed. The frontend was rebuilt against the stable Pterodactyl 2.0.0 SDK, and an independent instrumented build produced byte-identical assets. Both standalone release archives passed integrity and content verification. Live installation of the rebuilt beta package has not been validated.

## Known limitations

- Live nonzero swap measurement testing remains pending.
- Ordinary-user and subuser authorization requires additional production validation.
- Automatic browser power transitions and background-tab recovery require further testing.
- Separate monitoring observers may occasionally issue duplicate requests.
- Automated certificate renewal is not included.
- Production certificate renewal and maintenance removal remain unverified.
- Future Panel and SDK versions may require compatibility updates.
- This release has not undergone an independent security audit.

## Security

Keep collectors restricted to private IPv4 addresses and allow access to TCP port 8787 only from the Panel host.

Do not include collector tokens, TLS private keys, Panel environment files or other sensitive configuration in public issue reports.

Development dependency vulnerabilities and upstream Panel dependency advisories were identified during publication preparation. The affected npm packages were not included in the compiled frontend bundle. These findings remain relevant to development and deployment environments. See [Security Guide](docs/SECURITY.md) for details.

## License

Server Swap Monitor is distributed under the MIT License.

Copyright (c) 2026 Ryujin9610.

Third-party components remain subject to their respective licenses.

Server Swap Monitor is an independent community extension and is not an official Pterodactyl project.
