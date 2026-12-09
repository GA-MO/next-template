import { defineMain } from '@storybook/nextjs-vite/node'

export default defineMain({
  stories: ['../src/**/*.stories.tsx'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y', '@storybook/addon-vitest'],
  framework: '@storybook/nextjs-vite',
  core: { disableTelemetry: true, disableWhatsNewNotifications: true }
})
