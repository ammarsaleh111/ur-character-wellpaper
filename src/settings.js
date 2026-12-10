export const outfits = [
  ['#9560ef', 'Grape'],
  ['#53a5ee', 'Sky blue'],
  ['#54ad83', 'Mint'],
  ['#ef9256', 'Apricot'],
  ['#e4709f', 'Rose'],
  ['#444757', 'Graphite'],
]
export const skinTones = ['#ffcc88', '#f8b389', '#db9165', '#b6744d', '#8f533b', '#674136']
export const hairColors = ['#2e2029', '#57312a', '#925535', '#c99551', '#d4c4b2', '#32284f']
export const hairStyles = [['sweep', 'Side sweep'], ['crop', 'Short crop'], ['curls', 'Curls'], ['none', 'Bald']]

export const themes = {
  midnight: {
    name: 'Midnight', base: '#100c23', glow: '#433078', horizon: '#7660bc', grid: '#674baa',
    platform: '#29203f', prop: '#372657', accent: '#9d73ff', light: '#aa82ff', star: '#c4aefb',
  },
  lagoon: {
    name: 'Lagoon', base: '#071b26', glow: '#145364', horizon: '#469daf', grid: '#247b94',
    platform: '#123440', prop: '#104957', accent: '#5ee4dd', light: '#75f5ff', star: '#b6fcff',
  },
  ember: {
    name: 'Ember', base: '#210d1d', glow: '#682c3c', horizon: '#b46672', grid: '#964a67',
    platform: '#482334', prop: '#603444', accent: '#ff8a78', light: '#ff9e86', star: '#ffc5a2',
  },
}

export function makeCharacter(name, index = 0) {
  return {
    id: globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2),
    name,
    visible: true,
    outfit: outfits[index % outfits.length][0],
    skin: skinTones[0],
    hair: hairColors[0],
    hairstyle: 'sweep',
    photo: null,
  }
}

export function initialProject() {
  return {
    theme: 'midnight',
    dodge: true,
    range: 52,
    speed: 62,
    characters: [makeCharacter('Brick Buddy')],
  }
}
