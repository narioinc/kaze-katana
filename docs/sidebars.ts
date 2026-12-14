import type { SidebarsConfig } from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  docsSidebar: [
    'intro',
    {
      type: 'category',
      label: 'Getting Started',
      link: { type: 'doc', id: 'getting-started/index' },
      items: [
        'getting-started/flashing-firmware',
        'getting-started/wifi-setup',
      ],
    },
    {
      type: 'category',
      label: 'Studio Features',
      collapsed: false,
      items: [
        {
          type: 'category',
          label: 'Amp & Channels',
          link: { type: 'doc', id: 'features/amp-and-channels/index' },
          items: [
            'features/amp-and-channels/tone-stack-and-master',
            'features/amp-and-channels/sneaky-amps',
          ],
        },
        {
          type: 'category',
          label: 'Signal Chain & Routing',
          link: { type: 'doc', id: 'features/signal-chain/index' },
          items: [
            'features/signal-chain/chain-editor',
          ],
        },
        {
          type: 'category',
          label: 'Effects Inspector',
          link: { type: 'doc', id: 'features/effects-inspector/index' },
          items: [
            'features/effects-inspector/deep-mod-fx',
            'features/effects-inspector/tap-tempo-and-loops',
          ],
        },
        {
          type: 'category',
          label: 'Patch Management & Global',
          link: { type: 'doc', id: 'features/patch-management/index' },
          items: [
            'features/patch-management/tsl-import-export',
            'features/patch-management/global-eq-air-feel',
          ],
        },
        {
          type: 'category',
          label: 'Bluetooth MIDI Pedals',
          link: { type: 'doc', id: 'features/bluetooth-midi/index' },
          items: [
            'features/bluetooth-midi/sonicake-pocket-control',
            'features/bluetooth-midi/mvave-chocolate',
            'features/bluetooth-midi/midi-mapping-and-control',
          ],
        },
        'features/mobile-pwa/index',
        'features/firmware-updates/index',
      ],
    },
    {
      type: 'category',
      label: 'Hardware & Enclosure',
      collapsed: false,
      link: { type: 'doc', id: 'hardware/index' },
      items: [
        {
          type: 'category',
          label: 'Buttons & Switches',
          link: { type: 'doc', id: 'hardware/buttons-and-switches/index' },
          items: [
            'hardware/buttons-and-switches/boot-and-reset',
            'hardware/buttons-and-switches/power-switch',
            'hardware/buttons-and-switches/gpio-footswitch',
          ],
        },
        {
          type: 'category',
          label: 'LEDs & Visual Indicators',
          link: { type: 'doc', id: 'hardware/leds-and-indicators/index' },
          items: [
            'hardware/leds-and-indicators/charging-leds',
          ],
        },
        {
          type: 'category',
          label: 'Battery & Sleep Modes',
          link: { type: 'doc', id: 'hardware/battery-and-power/index' },
          items: [
            'hardware/battery-and-power/sleep-and-power-saving',
          ],
        },
        'hardware/enclosure/index',
      ],
    },
    {
      type: 'category',
      label: 'Developer Reference',
      items: [
        'protocol/binary-websocket',
      ],
    },
  ],
};

export default sidebars;
