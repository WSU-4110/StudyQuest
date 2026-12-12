// The people who made StudyQuest, in the order the About page shows them.
//
// avatar is the same JSON the site saves in users.avatar (body, hair,
// hairColor, skin, shirt, pants, shoes). The About page is public, so it
// can't load avatars from the database; copy each member's saved avatar here.
// {} draws the default avatar. equipped is optional: shop items they wear,
// in the same form as PixelAvatar's equipped prop.
export const TEAM = [
  {
    name: 'Jordan Luong',
    role: 'Game modes, UI and pixel art',
    avatar: {
      body: 'male',
      hair: 'mullet',
      hairColor: 'black',
      skin: 'light',
      shirt: 'charcoal',
      pants: 'black',
      shoes: 'black',
    },
    equipped: { face: 'face/pixel-shades' },
    workedOn: [
      'Game modes and rewards',
      'Study set pages',
      'Pixel art and UI',
      'Email and password pages',
      'Unit tests and CI',
      'Docs and UML',
    ],
  },
]
