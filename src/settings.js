import nova from './assets/nova-0.webp?inline'
import runLeft from './assets/nova-1.webp?inline'
import runRight from './assets/nova-2.webp?inline'

export const themes = {
  arcade: { name: 'Orbital Arcade', image: './space/arcade.webp' },
  lantern: { name:'Lantern Harbor', image:'./space/lantern.webp' },
  reef: { name:'Reef Observatory', image:'./space/reef.webp' },
  bakery: { name:'Cloud Bakery', image:'./space/bakery.webp' },
  koi: { name: 'Cloud Koi', image: './space/koi.webp' },
  train: { name: 'Starlight Express', image: './space/train.webp' },
  rings: { name: 'Violet Orbit', image: './space/rings.webp' },
  aurora: { name: 'Aurora Drift', image: './space/aurora.webp' },
  ember: { name: 'Ember Horizon', image: './space/ember.webp' },
}

export function makeCharacter(name, image) {
  return {
    id: globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2),
    name, ...image, visible: true, size: 100, flip: false,
  }
}
export const visibleImage = character => character.sprite
export function initialProject() {
  const sample = makeCharacter('Nova', {generated:true, sprite:nova, strides:[runLeft,runRight]})
  sample.sample = true
  return { theme: 'arcade', dodge: true, range: 52, speed: 62, characters: [sample] }
}

export function projectThemes(project) {
  return { ...themes, ...project.customThemes }
}
