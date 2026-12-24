import { defineConfig } from '@kubb/core';
import { pluginClient } from '@kubb/plugin-client';
import { pluginOas } from '@kubb/plugin-oas';
import { pluginTs } from '@kubb/plugin-ts';

export default defineConfig({
  input: { path: 'http://127.0.0.1:3001/docs-json' },
  output: { path: './src/generated', clean: true },
  plugins: [
    pluginOas(),
    pluginTs(),
    pluginClient({ client: 'fetch', urlType: 'export', dataReturnType: 'full' }),
  ],
});
