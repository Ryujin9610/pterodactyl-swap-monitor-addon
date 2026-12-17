# Third-Party Notices

Server Swap Monitor uses third-party software. Each third-party component remains subject to its respective license.

## Pterodactyl Panel and SDK

License: MIT

Full license: [Pterodactyl-MIT.txt](licenses/Pterodactyl-MIT.txt)

## Tailwind CSS

License: MIT

Full license: [Tailwind-MIT.txt](licenses/Tailwind-MIT.txt)

## Lucide React and Feather Icons

Licenses: ISC and MIT

Full licenses: [Lucide-ISC-and-Feather-MIT.txt](licenses/Lucide-ISC-and-Feather-MIT.txt)

## Vite

The compiled frontend includes a Vite-generated preload helper.

License: MIT

Full license and bundled dependency notices: [Vite-LICENSE.md](licenses/Vite-LICENSE.md)

## Shared runtime dependencies

React, React DOM, TanStack Query and the Pterodactyl SDK runtime are provided by the Panel through shared runtime modules.

Development dependencies are declared in the package manifests and lockfiles. Their respective licenses apply independently.

## Release bundle verification

The v0.3.1 beta frontend was independently rebuilt with module inventory instrumentation. The resulting frontend assets were byte-identical to the release build.

The JavaScript bundle includes Lucide React modules and a Vite-generated preload helper alongside extension source code. The compiled stylesheet incorporates Tailwind CSS and Pterodactyl SDK styling. Shared runtime dependencies are supplied by the Panel.
