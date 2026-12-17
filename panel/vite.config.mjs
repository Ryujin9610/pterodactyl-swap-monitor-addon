import { defineExtensionConfig } from '@pterodactyl/sdk/vite';

const config = defineExtensionConfig({ entry: 'src/client/index.tsx' });

export default { ...config, build: { ...config.build, sourcemap: false } };
