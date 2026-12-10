export const themes = {
  rings: { name: 'Violet orbit', image: './space/rings.webp' },
  aurora: { name: 'Aurora drift', image: './space/aurora.webp' },
  ember: { name: 'Ember horizon', image: './space/ember.webp' },
}

export function makeCharacter(name, image) {
  return {
    id: globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2),
    name, ...image, visible: true, size: 100, style: 'sticker', flip: false, useOriginal: false,
  }
}
export const visibleImage = character => character.useOriginal ? character.original : character.sprite
export function initialProject() {
  return { theme: 'rings', dodge: true, range: 52, speed: 62, characters: [] }
}
