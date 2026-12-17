# Server Swap Monitor

A native Pterodactyl Panel 2.0 extension providing per-server RAM and swap monitoring through secure node-side cgroup v2 collectors.

![Release](https://img.shields.io/badge/release-v0.3.1--beta.1-orange)
![Panel](https://img.shields.io/badge/Pterodactyl-2.0.0-blue)
![License](https://img.shields.io/badge/license-MIT-green)

> **Beta software:** Back up your Panel before installation. This release has been tested with Pterodactyl Panel 2.0.0 stable. Other versions have not been independently validated.

**AI Disclaimer:** This project was developed with the assistance of OpenAI's ChatGPT and tested by its maintainer. AI-generated code may contain errors or unexpected behavior.

## Features

- Per-server swap usage in the native server statistics interface.
- Combined RAM and swap usage.
- Dedicated Server Swap Monitor page.
- Working-set RAM accounting with raw memory and inactive file cache information.
- Automatic metrics refresh and measurement freshness checks.
- Backend measurement caching and measurement age reporting.
- Shared freshness boundaries across monitoring observers.
- Browser visibility and focus freshness checks.
- Offline and unavailable collector handling.
- Per-node collector configuration.
- TLS-encrypted collector communication with bearer-token authentication.
- Server-level access permission.
- No modified Wings binary required.

## Compatibility

| Component | Requirement |
| --- | --- |
| Panel extension | 0.3.1 |
| Node collector | 0.2.0 |
| Pterodactyl Panel | 2.0.0 stable minimum, below 3.0.0-dev |
| Pterodactyl SDK | 2.0.0 stable minimum, below 3.0.0-dev |
| PHP | 8.3 or later within the 8.x series |
| Node operating system | Linux |
| Container runtime | Docker with cgroup v2 |
| Collector firewall | UFW for the supplied installer |
| Collector dependencies | Python 3, OpenSSL, systemd and curl |
| Collector connectivity | Private IPv4 |
| Collector port | TCP 8787 |

The supplied installer requires active UFW with a default-deny incoming policy. The included Panel registration tools expect the Panel at `/var/www/pterodactyl`, verified SSH host keys and privileged SSH access to the collector nodes.

The manifest accepts compatible 2.x versions, including subsequent prereleases. Only Panel 2.0.0 stable has been validated in production. PHP 8.5 was used for development and production validation.

## Architecture

The extension is installed on the Panel. A lightweight Python collector runs on each monitored Wings node and reads container memory statistics from Linux cgroup v2.

The Panel requests metrics from the collector over HTTPS. Collector credentials remain on the backend and are not provided to the browser.

The collector does not modify Wings, game server files, container memory limits or swap configuration.

## Installation and documentation

- [Installation](docs/INSTALLATION.md)
- [Configuration](docs/CONFIGURATION.md)
- [Security](docs/SECURITY.md)
- [Upgrading](docs/UPGRADING.md)
- [Certificate renewal](docs/CERTIFICATE-RENEWAL.md)
- [Uninstallation](docs/UNINSTALLATION.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)
- [Development](panel/README.md)
- [Changelog](CHANGELOG.md)

## Release packages

The beta release provides a Panel extension package, a standalone node collector archive and a complete distribution archive. SHA256 checksums accompany the release downloads.

## Testing

The current development baseline includes 107 frontend tests, 71 backend collector checks, 6 backend permission checks and 4 simulated collector upgrade and rollback scenarios.

## Known limitations

- Linux cgroup v2 is required.
- The supplied collector installer expects UFW.
- Each monitored node requires its own collector installation and configuration.
- A collector reporting no separate swap limit does not imply unlimited physical swap capacity.
- Live nonzero swap monitoring and ordinary-user and subuser authorization require additional validation.
- Automated certificate renewal is not included.
- Automatic browser power transitions and background-tab recovery require further production verification.
- Freshness protection depends on observed server power states and browser scheduling.
- Separate monitoring observers may occasionally issue duplicate requests.
- Production certificate renewal and maintenance removal have not yet been verified.
- Future Panel and SDK versions may require compatibility updates.

## Security

Keep collectors restricted to the Panel network address. Do not expose collector credentials or private keys in public issues, screenshots or logs.

See the [security documentation](docs/SECURITY.md) for deployment precautions.

## License

Server Swap Monitor is licensed under the [MIT License](LICENSE).

Copyright (c) 2026 Ryujin9610.

Third-party components remain subject to their respective licenses. See [Third-Party Notices](THIRD-PARTY-NOTICES.md).

## Disclaimer

Server Swap Monitor is an independent community extension and is not an official Pterodactyl project.
