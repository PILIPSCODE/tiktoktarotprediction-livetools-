module.exports = {
  packagerConfig: {
    name: 'Tarot TikTok Live',
    icon: './tarotTiktokLive',
    asar: {
      unpack: '{**/*.node,**/better-sqlite3/**}',
    },
  },
  rebuildConfig: {
    onlyModules: ['better-sqlite3'],
  },
  makers: [
    {
      name: '@electron-forge/maker-squirrel',
      config: {
        name: 'TarotTikTokLive',
        authors: 'Tarot Prediction',
        description: 'Aplikasi Tebak Tarot untuk TikTok Live'
      },
    },
    {
      name: '@electron-forge/maker-zip',
      platforms: ['win32'],
    },
  ],
  plugins: [
    {
      name: '@electron-forge/plugin-vite',
      config: {
        build: [
          {
            entry: 'src/main/main.js',
            config: 'vite.main.config.mjs',
            target: 'main',
          },
          {
            entry: 'src/main/preload.js',
            config: 'vite.preload.config.mjs',
            target: 'preload',
          },
        ],
        renderer: [
          {
            name: 'main_window',
            config: 'vite.renderer.config.mjs',
          },
        ],
      },
    },
  ],
  hooks: {
    // packageAfterCopy runs AFTER files are copied to the output directory
    // but BEFORE the asar archive is created — this is the correct timing
    // to inject native modules that Vite externalized.
    packageAfterCopy: async (forgeConfig, buildPath, electronVersion, platform, arch) => {
      const fs = require('fs');
      const path = require('path');

      console.log('--- packageAfterCopy: Injecting native modules into packaged app ---');
      console.log('Build path:', buildPath);

      const projectDir = __dirname;

      // buildPath is the app directory inside the output (e.g., out/.../resources/app/)
      // We need to put node_modules inside .vite/build/ so require() resolves correctly
      const targetNodeModules = path.join(buildPath, '.vite', 'build', 'node_modules');

      if (!fs.existsSync(targetNodeModules)) {
        fs.mkdirSync(targetNodeModules, { recursive: true });
      }

      // All modules that need to be copied:
      // - better-sqlite3 + its deps (bindings, file-uri-to-path)
      // - tiktok-live-connector + all transitive deps (protobufjs loads .proto files at runtime)
      const modulesToCopy = [
        // better-sqlite3 deps
        'better-sqlite3', 'bindings', 'file-uri-to-path',
        // tiktok-live-connector + all transitive deps
        'tiktok-live-connector',
        'axios', 'follow-redirects',
        'protobufjs',
        '@protobufjs/aspromise', '@protobufjs/base64', '@protobufjs/codegen',
        '@protobufjs/eventemitter', '@protobufjs/fetch', '@protobufjs/inquire',
        '@protobufjs/float', '@protobufjs/path', '@protobufjs/pool', '@protobufjs/utf8',
        '@types/long', '@types/node', 'undici-types', 'long',
        'websocket', 'bufferutil', 'node-gyp-build', 'debug', 'ms',
        'es5-ext', 'es6-iterator', 'd', 'type', 'es6-symbol', 'ext', 'esniff',
        'event-emitter', 'next-tick',
        'typedarray-to-buffer', 'is-typedarray', 'utf-8-validate', 'yaeti',
      ];

      for (const moduleName of modulesToCopy) {
        const sourceModule = path.join(projectDir, 'node_modules', moduleName);
        const targetModule = path.join(targetNodeModules, moduleName);

        if (fs.existsSync(sourceModule)) {
          console.log(`  Copying ${moduleName}`);
          if (fs.existsSync(targetModule)) {
            fs.rmSync(targetModule, { recursive: true, force: true });
          }
          fs.cpSync(sourceModule, targetModule, { recursive: true });
        } else {
          console.warn(`  WARN: ${moduleName} not found in project node_modules (may be optional)`);
        }
      }

      console.log('--- Native modules injected successfully ---');
    }
  }
};
