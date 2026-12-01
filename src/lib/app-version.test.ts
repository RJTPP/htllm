import { expect, it } from 'vitest';
import { APP_VERSION, releaseUrl } from './app-version';

it('falls back to dev without a build-time version, and links a version to its release', () => {
  expect(APP_VERSION).toBe('dev');
  expect(releaseUrl('1.1.0')).toBe('https://github.com/RJTPP/htllm/releases/tag/v1.1.0');
});
