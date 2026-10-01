import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// Иконка залита градиентом до краёв, поэтому отступы пресета не нужны
const noPadding = (preset) => ({ ...preset, padding: 0 });

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    transparent: noPadding(minimal2023Preset.transparent),
    maskable: noPadding(minimal2023Preset.maskable),
    apple: noPadding(minimal2023Preset.apple),
  },
  images: ['public/logo.svg'],
});
