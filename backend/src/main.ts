import { fileURLToPath } from 'node:url';
import { loadConfig, USAGE } from './config.ts';
import { openBrowser } from './openBrowser.ts';
import { createServer } from './server.ts';

async function main(): Promise<void> {
  const config = loadConfig(process.argv.slice(2), process.env);
  if (config.help) {
    console.log(USAGE);
    return;
  }
  const staticDirectory = fileURLToPath(new URL('../../frontend/dist', import.meta.url));
  const app = await createServer({ config, staticDirectory });
  const address = await app
    .listen({ host: '127.0.0.1', port: config.port })
    .catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'EADDRINUSE') throw error;
      throw new Error(
        `Port ${config.port} is already in use. Is the museum running in another terminal?\n` +
          `Choose a different port with --port ${config.port + 10}.`,
      );
    });

  console.log(`Git Time Museum is open at ${address}`);
  if (config.allowedDirectories.length === 0) {
    console.log('No local directory is allowed. Use --repo <path> or --allow <directory>.');
  }
  if (config.openBrowser) openBrowser(address);
  const close = (): void => {
    void app.close().then(() => process.exit(0));
  };
  process.once('SIGINT', close);
  process.once('SIGTERM', close);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
