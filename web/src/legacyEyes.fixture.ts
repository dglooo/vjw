import { SLIT_LOOP_SCENE, type SourceScore } from './composition'

export function legacyEyes(): SourceScore {
  return {
    scene: SLIT_LOOP_SCENE, name: 'Глаза · 32 такта',
    fragments: [
      { bars: 16, portrait: 'photo', mask: 'Off', camera: 'hide' },
      { bars: 8, portrait: 'phrase', preset: 'Phaser', mask: 'Grid', camera: 'hide' },
      { bars: 8, portrait: 'photo', mask: 'Off', camera: 'hide' },
    ],
  }
}
