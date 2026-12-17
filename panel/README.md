# Server Swap Monitor — Development

This guide describes building and testing Server Swap Monitor without installing it on a production Panel.

See the [main project README](../README.md) for features, compatibility and installation documentation.

## Development environment

Use a separate development checkout on Linux. The validated development environment uses:

- Node.js 22.22.1.
- npm 9.2.0.
- PHP 8.5 with the extensions required by Pterodactyl.
- Composer 2.
- Python 3.14.
- Git, Bash and standard Linux command-line utilities.

Other compatible tool versions may work but have not been independently validated.

## Repository layout

| Path | Purpose |
| --- | --- |
| panel/ | Native Panel extension |
| panel/src/client/ | Frontend implementation |
| panel/src/ | PHP extension implementation |
| panel/routes/ | Extension API routes |
| panel/tests/ | Extension tests |
| collector/ | Node collector and installer |
| tests/collector/ | Collector upgrade simulations |
| tools/ | Registration and maintenance tools |
| docs/ | User documentation |
| .github/workflows/ci.yml | Automated validation |
| .panel/ | Ignored upstream development checkout |

## Prepare the upstream SDK

Run these commands from the repository root in a fresh development checkout. Do not use the live Panel installation as the SDK development workspace.

```bash
git clone --branch v2.0.0 --single-branch https://github.com/pterodactyl/panel.git .panel
git -C .panel checkout --detach 21303c33a5202a54a65ca01fdd13bbae56174805
git -C .panel rev-parse HEAD
```

The expected upstream revision is `21303c33a5202a54a65ca01fdd13bbae56174805`.

Prepare the SDK using the upstream lockfile:

```bash
(cd .panel && npm ci && npm run sdk:generate && npm run sdk:testing)
```

The extension uses `file:../.panel/packages/sdk` with `install-links=true` in `panel/.npmrc`. Keep the relative dependency and lockfile intact.

## Frontend installation and validation

Run from the repository root:

```bash
(cd panel && npm ci)
(cd panel && npm run typecheck)
(cd panel && npm test)
(cd panel && npm run build)
```

The production build generates `panel/dist/client.js`, additional JavaScript chunks and stylesheet assets. Release source maps are explicitly disabled.

For local development, `npm run dev` rebuilds on changes and `npm run test:watch` runs the test watcher. Run these commands from `panel/`.

React, React DOM, TanStack Query and the Pterodactyl SDK runtime are provided through the Panel shared runtime modules.

## Backend preparation and validation

Install PHP dependencies into the isolated upstream checkout without executing Composer scripts or plugins:

```bash
(cd .panel && composer install --no-dev --no-scripts --no-plugins --no-interaction --prefer-dist)
(cd .panel && composer --no-plugins check-platform-reqs --no-dev)
find panel/src panel/routes panel/tests/backend tools -type f -name "*.php" -print0 | xargs -0 -r -n 1 php -l
php panel/tests/backend/collector-test.php
php panel/tests/backend/permission-test.php
```

The backend tests use isolated application services, mocked HTTP requests and the actual extension implementation. A production database, Redis connection or Panel environment file is not required.

The permission tests exercise controller authorization behavior using simulated users. They do not replace live Panel policy and subuser authorization testing.

## Collector validation

Run from the repository root:

```bash
python3 -m py_compile collector/collector.py tests/collector/test_upgrade.py
find collector tools -type f -name "*.sh" -print0 | xargs -0 -r -n 1 bash -n
(cd collector && sha256sum -c SHA256SUMS)
python3 tests/collector/test_upgrade.py
```

The upgrade tests use temporary directories and simulated service management. They do not upgrade a running collector or require production collector credentials.

The tests omit the root privilege guard only in their isolated temporary script copy. The distributed upgrade script retains its root privilege requirement.

Run development tests as an unprivileged user whenever possible.

## Extension conventions

- Keep the extension ID `server-swap-monitor` consistent across the manifest, provider, routes and frontend.
- PHP classes use the `ServerSwapMonitor` namespace.
- Keep screen registration IDs synchronized with `extension.json`.
- Use the `ssm` Tailwind prefix for extension utilities.
- Prefer SDK theme tokens over fixed palette colors.
- Keep collector authentication tokens and private keys backend-only.
- Preserve server-specific authorization checks when changing API routes.
- Preserve the SDK shared runtime configuration.

The extension executes trusted PHP code inside the Panel process. Review backend changes carefully before deployment.

The frontend uses the native SDK integration and the Panel shared authentication and transport.

When regenerating API clients, use an isolated development Panel and the existing `npm run api:generate` command. Review generated changes before committing them.

## Deployment and packaging precautions

> **Warning:** The Panel command `p:extension:dev` is not a build-only command. It can build, install and publish extension changes. The watch option can republish changes automatically.

Use `npm run build` for isolated frontend compilation. Only use Panel development deployment commands on a dedicated test installation.

The Panel provides `p:extension:doctor` and `p:extension:pack` for extension validation and packaging. Review the installed Panel command help before using these commands.

Release packages must include the applicable project license and third-party notices. Do not include development dependencies, private configuration, credentials, backups or source maps in runtime packages.

Do not install an unverified development build on a production Panel.

## Continuous integration

The [CI workflow](../.github/workflows/ci.yml) contains three validation jobs:

- Frontend: SDK preparation, dependency installation, TypeScript validation, tests and build.
- Backend: isolated PHP dependencies, platform checks, syntax checks and backend tests.
- Collector: Python syntax, shell syntax, checksums and simulated upgrade tests.

The workflow uses a pinned upstream Panel revision and commit-pinned GitHub Actions. It does not deploy the extension or publish release assets.

The development test baseline contains 107 frontend tests, 71 backend collector checks, 6 backend permission checks and 4 collector upgrade scenarios.

Automated tests do not replace live compatibility, authorization or nonzero swap measurement testing.

## Development security

Never copy production environment files, collector tokens, TLS private keys or database backups into the repository.

Keep the upstream `.panel` checkout, dependency directories, generated builds and local backups excluded from Git.

Use synthetic identifiers and example network addresses in tests and documentation.

Review both source files and compiled release assets before publication.

## Licensing

See the [MIT License](../LICENSE) and [Third-Party Notices](../THIRD-PARTY-NOTICES.md). Preserve applicable upstream copyright and license notices when modifying or distributing the extension.
