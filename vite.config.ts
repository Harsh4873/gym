import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import {
  assertFirebaseBuildConfig,
  LOCAL_ONLY_BUILD_OPT_OUT,
} from './src/firebase-build-contract';

export default defineConfig(({ command, mode }) => {
  if (command === 'build') {
    const allowLocalOnlyBuild = process.env[LOCAL_ONLY_BUILD_OPT_OUT] === '1';
    const firebaseBuild = assertFirebaseBuildConfig(
      loadEnv(mode, process.cwd(), 'VITE_'),
      allowLocalOnlyBuild,
    );
    if (firebaseBuild === 'local-only') {
      console.warn(`[gym] ${LOCAL_ONLY_BUILD_OPT_OUT}=1: building a local-only bundle that cannot sync.`);
    }
  }

  return {
    base: '/gym/',
    plugins: [react()],
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      rollupOptions: {
        input: {
          main: resolve(__dirname, 'index.html'),
          v1: resolve(__dirname, 'v1/index.html'),
          v2: resolve(__dirname, 'v2/index.html'),
          v3: resolve(__dirname, 'v3/index.html'),
          versions: resolve(__dirname, 'versions/index.html'),
        },
      },
    },
  };
});
