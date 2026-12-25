import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'tests',
  forbidOnly: true,
  fullyParallel: true,
  reporter: 'list',
  projects: [
    // 3D is drawn by the processor here, so a phone's bigger picture stays out.
    { name: 'laptop', use: { ...devices['Desktop Chrome'], launchOptions: { args: ['--enable-unsafe-swiftshader'] } } },
    // WebKit draws it too slowly there for many turns of the wheel in one go.
    // At two dots a pixel, its own density, each card takes it twice as long to open.
    { name: 'safari', grepInvert: /the wheel/, use: { ...devices['Desktop Safari'], deviceScaleFactor: 1 } },
    { name: 'android', testIgnore: ['space.spec.ts', 'first.spec.ts', 'pull.spec.ts', 'keys.spec.ts', 'measure.spec.ts', 'work.spec.ts'], use: { ...devices['Pixel 7'], colorScheme: 'dark' } },
    {
      name: 'firefox',
      // The space, the keys, the chat and the presses.
      testMatch: /(space|pull|said|menu|page|press|talk|talk\.\w+|say|ask|merges)\.spec\.ts/,
      // Without a graphics card it draws in 3D only when told to, and on Linux only beside a display.
      use: { ...devices['Desktop Firefox'], launchOptions: { firefoxUserPrefs: { 'webgl.force-enabled': true } } },
    },
  ],
})
