import { themes as prismThemes } from 'prism-react-renderer';
import type { Config } from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';

const config: Config = {
  title: 'Kaze-Katana',
  tagline: '風 · 刀 — Wireless ESP32-S3 Controller, Studio & Enclosure for Boss Katana MkII',
  favicon: 'img/kaze-katana-banner.svg',

  url: 'https://narioinc.github.io',
  baseUrl: '/kaze-katana/',
  trailingSlash: false,

  organizationName: 'narioinc',
  projectName: 'kaze-katana',

  onBrokenLinks: 'throw',
  onBrokenMarkdownLinks: 'warn',

  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },

  presets: [
    [
      'classic',
      {
        docs: {
          routeBasePath: '/',
          sidebarPath: './sidebars.ts',
          editUrl: 'https://github.com/narioinc/kaze-katana/tree/main/docs/',
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    colorMode: {
      defaultMode: 'dark',
      disableSwitch: false,
      respectPrefersColorScheme: false,
    },
    navbar: {
      title: 'Kaze-Katana',
      items: [
        { type: 'docSidebar', sidebarId: 'docsSidebar', position: 'left', label: 'Documentation' },
        { to: '/features/amp-and-channels', label: 'Studio Features', position: 'left' },
        { to: '/hardware', label: 'Hardware & LEDs', position: 'left' },
        { to: '/protocol/binary-websocket', label: 'Protocol', position: 'left' },
        {
          href: 'https://github.com/narioinc/kaze-katana',
          label: 'GitHub',
          position: 'right',
        },
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: 'Guide',
          items: [
            { label: 'Introduction', to: '/' },
            { label: 'Getting Started', to: '/getting-started' },
            { label: 'Studio Features', to: '/features/amp-and-channels' },
          ],
        },
        {
          title: 'Hardware',
          items: [
            { label: 'Buttons & Switches', to: '/hardware/buttons-and-switches' },
            { label: 'LEDs & Indicators', to: '/hardware/leds-and-indicators' },
            { label: 'Battery & Sleep Modes', to: '/hardware/battery-and-power' },
            { label: '3D Enclosure', to: '/hardware/enclosure' },
          ],
        },
        {
          title: 'Project',
          items: [
            { label: 'GitHub Repository', href: 'https://github.com/narioinc/kaze-katana' },
            { label: 'Firmware Releases', href: 'https://github.com/narioinc/kaze-katana/releases' },
          ],
        },
      ],
      copyright: `Copyright © ${new Date().getFullYear()} Kaze-Katana (narioinc). Built with Docusaurus.`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
