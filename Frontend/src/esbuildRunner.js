import * as esbuild from 'esbuild-wasm';

export async function initializeEsbuild() {
  if (!window.__esbuildPromise) {
    window.__esbuildPromise = esbuild.initialize({
      wasmURL: 'https://unpkg.com/esbuild-wasm@0.28.1/esbuild.wasm',
      worker: true,
    }).catch(e => {
      if (!e.message.includes('initialize')) {
        throw e;
      }
    });
  }
  await window.__esbuildPromise;
}

export function createVirtualFsPlugin(virtualFiles) {
  return {
    name: 'virtual-fs',
    setup(build) {
      build.onResolve({ filter: /.*/ }, (args) => {
        if (virtualFiles[args.path]) {
          return { path: args.path, namespace: 'virtual' };
        }
        if (args.path.startsWith('./')) {
          const rawName = args.path.replace('./', '');
          // If the import already had .jsx or .js
          if (virtualFiles[rawName]) {
            return { path: rawName, namespace: 'virtual' };
          }
          // If the import omitted .jsx
          if (virtualFiles[rawName + '.jsx']) {
            return { path: rawName + '.jsx', namespace: 'virtual' };
          }
          // If the import omitted .js
          if (virtualFiles[rawName + '.js']) {
            return { path: rawName + '.js', namespace: 'virtual' };
          }
        }
        return undefined;
      });

      build.onLoad({ filter: /.*/, namespace: 'virtual' }, (args) => {
        const contents = virtualFiles[args.path];
        if (!contents) throw new Error(`File not found: ${args.path}`);
        return { contents, loader: 'jsx' };
      });
    },
  };
}
