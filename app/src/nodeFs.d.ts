// IC1: the few Node functions the build plugin and vite.config.ts use (ICONS1: to check that the saved item icons reach the build).
// Declared here because the app has no @types/node and no new packages are installed.
declare module 'node:fs' {
  export function existsSync(path: string): boolean;
  export function rmSync(path: string, options?: { recursive?: boolean; force?: boolean }): void;
  export function cpSync(src: string, dest: string, options?: { recursive?: boolean }): void;
}
declare module 'node:url' {
  export function fileURLToPath(url: string | URL): string;
}
declare const process: { env: Record<string, string | undefined> };
