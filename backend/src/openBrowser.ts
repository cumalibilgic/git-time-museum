import { spawn } from 'node:child_process';

const OPENERS: Partial<Record<NodeJS.Platform, string>> = {
  win32: 'explorer.exe',
  darwin: 'open',
};

/** Shows an address in the default browser. Failing to do so is not an error. */
export function openBrowser(address: string): void {
  const child = spawn(OPENERS[process.platform] ?? 'xdg-open', [address], {
    detached: true,
    shell: false,
    stdio: 'ignore',
  });
  child.on('error', () => {
    console.log('The browser could not be opened. Please open the address yourself.');
  });
  child.unref();
}
