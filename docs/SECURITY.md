# Security Guide

## Network security

- Bind collectors only to their designated private IPv4 addresses.
- Restrict TCP port 8787 to the Panel host.
- Never expose collector endpoints directly to the public internet.
- Keep TLS certificate verification enabled.
- Verify SSH host fingerprints before registration.

## Credentials

- Each collector installation generates a dedicated CA, server certificate and random bearer token.
- Keep CA private keys, server private keys and collector environment files protected.
- Never send collector tokens to browsers or include them in logs, screenshots or public archives.
- Protect Panel database backups and the Panel APP_KEY.
- Do not transfer the CA private key to the Panel.

## Authorization

The Panel validates server access and explicitly checks ext.server-swap-monitor.view before requesting collector measurements.

## Privilege model

The collector runs as root to access Docker and cgroup information. Docker access is effectively root-equivalent.

Systemd hardening restricts several aspects of the collector process but does not eliminate the risks associated with privileged Docker access.

## Certificates

The generated server certificate is valid for 365 days. The dedicated CA is valid for 3650 days.

Renew certificates before expiration. Automated renewal is not included in this beta release. Follow the [Certificate Renewal Guide](CERTIFICATE-RENEWAL.md) for manual renewal. Production renewal has not yet been verified.

## Release integrity

Obtain release packages and their corresponding checksum files from the official project release page. Verify the archive before extraction and verify the distribution checksums before installation. Checksums detect corruption but do not independently authenticate the publisher.

## Known limitations

Live non-administrator authorization, sustained load behavior and some frontend restart timing cases remain unverified.

Automated permission tests use simulated users and do not establish complete production authorization coverage. This beta has not undergone an independent security audit.

## Dependency audit findings

The December 2026 publication audit identified vulnerabilities in development dependencies associated with the OpenAPI generator, including cross-spawn and semver.

The production-only npm audit reported zero vulnerabilities. Independent compiled module inspection confirmed that the affected npm packages were not included in the distributed JavaScript bundle.

These findings remain relevant to development environments. Use trusted API specifications and review dependency advisories before regenerating API clients.

The pinned upstream Panel dependency tree also contained reported PHP security advisories. Server Swap Monitor does not distribute that dependency tree, but relies on the installed Panel runtime. Keep the Panel updated using supported upstream releases.

Audit results represent a point-in-time assessment and do not guarantee the absence of vulnerabilities.
