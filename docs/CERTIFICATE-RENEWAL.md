# Certificate Renewal

## Overview

Collector TLS certificates are valid for 365 days. The dedicated CA is valid for 3650 days from its creation.

Renew the server certificate before expiration. A new server private key is generated during renewal.

The existing CA, CA private key, authentication token and collector address are preserved.

## Requirements

- Root access to the collector node.
- Existing collector installation.
- OpenSSL and required collector dependencies.
- A CA certificate with more than 365 days of remaining validity.
- The supplied verify.sh located beside renew-certificate.sh.
- Verified distribution checksums.

## Preview renewal

Run on the collector node:

```bash
bash renew-certificate.sh --dry-run
```

## Apply renewal

```bash
bash renew-certificate.sh --apply
```

Only the Server Swap Monitor collector service is restarted. Wings, Docker and game servers are not restarted.

## Verification

```bash
bash verify.sh 0.2.0
```

The Panel CA certificate does not require replacement when renewing a leaf certificate under the existing CA.

## Recovery

The previous server certificate and private key are retained in a protected renewal-backup directory under /etc/server-swap-monitor.

The renewal tool attempts automatic rollback if replacement or verification fails.

Do not delete recovery backups until successful operation has been confirmed.

## Limitations

CA rotation and authentication token rotation are separate maintenance operations and are not implemented by this tool.

Renewal and rollback have passed isolated cryptographic tests with simulated service management. Live renewal, expired-certificate recovery and abrupt power-loss recovery have not been verified.

Automatic scheduled renewal is not included.
