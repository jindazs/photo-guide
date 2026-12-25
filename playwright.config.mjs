const baseURL = 'http://127.0.0.1:4187/photo-guide/'
export default {
  testDir: './tests',
  testMatch: '**/*.spec.mjs',
  use: {baseURL},
  webServer: {command: 'node tests/server.mjs', url: baseURL},
  fullyParallel: true,
  workers: 3
}
