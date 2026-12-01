/** The app version from `package.json`, fixed at build time. `dev` where the build didn't inject it (unit tests). */
export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';

/** The GitHub release page for a version. */
export function releaseUrl(version: string = APP_VERSION): string {
  return `https://github.com/RJTPP/htllm/releases/tag/v${version}`;
}
