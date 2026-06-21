const esbuild = require('esbuild');
const path = require('path');

async function validate() {
  const entry = process.argv[2];
  if (!entry) {
    console.error('No entry file provided');
    process.exit(1);
  }

  try {
    await esbuild.build({
      entryPoints: [entry],
      bundle: true,
      write: false,
      external: ['react', 'react-dom', 'lucide-react', '*.css'],
      loader: { '.js': 'jsx', '.jsx': 'jsx' },
      logLevel: 'silent',
    });
    process.exit(0);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}

validate();
