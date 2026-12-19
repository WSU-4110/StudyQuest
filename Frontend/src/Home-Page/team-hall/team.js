// The people who made StudyQuest, in the order the Meet the Party section shows them.
//
// Each member needs:
//   id        unique, short and lowercase, e.g. 'jordan'. React uses it to
//             tell the cards apart, so two members can share a name.
//   name      their name as shown on the card.
//   role      one short line on what they did, e.g. 'Game modes, UI and pixel art'.
//   workedOn  a list of short tags, e.g. ['Study set pages', 'Unit tests and CI'].
//             Keep each tag to a few words so the cards stay small.
//
// Optional:
//   username  their StudyQuest username; clicking their avatar opens /u/<username>.
//   avatar    the same JSON the site saves in users.avatar (body, hair,
//             hairColor, skin, shirt, pants, shoes). The home page is public,
//             so it can't load avatars from the database; copy the member's
//             saved avatar here. Left out or {}, the default avatar is drawn.
//   equipped  shop items they wear, in the same form as PixelAvatar's equipped
//             prop, e.g. { face: 'face/pixel-shades' }.
export const TEAM = [
  {
    id: 'jordan',
    username: 'Luoj244',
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
    equipped: { face: 'face/dark-vigilante', back: 'back/dark-cape', background: 'aura/bat' },
    workedOn: [
      'Game modes and rewards',
      'Study set pages',
      'Pixel art and UI',
      'Email and password pages',
      'Unit tests and CI',
      'Docs and UML',
    ],
  },
  {
    id: 'justin',
    username: 'Justin_T',
    name: 'Justin Tran',
    role: 'Backend development and player progression',
    avatar: {
      body: 'male',
      hair: 'messy-fringe',
      hairColor: 'black',
      skin: 'tan',
      shirt: 'purple',
      pants: 'black',
      shoes: 'white',
    },
    equipped: { face: 'face/pixel-shades' },
    workedOn: [
      'XP and leveling system',
      'Virtual currency and rewards',
      'Player profiles',
      'Achievements and titles',
      'Database development',
      'XP and currency tests',
    ],
  },

  {
    id: 'salvador',
    username: 'Salvador_161ff',
    name: 'Salvador Sanchez',
    role: 'API integration and Backend development',
    avatar: {
      body: 'male',
      hair: 'textured-crop',
      hairColor: 'black',
      skin: 'tan',
      shirt: 'cream',
      pants: 'slate',
      shoes: 'black',
    },
    equipped: { hat: 'head/helicopter-hat' },
    workedOn: [
      'Gemini integration',
      'Study set document upload',
      'Study set discovery',
      'Authentication',
    ],
  },
  {
    id: 'mason',
    username: 'Masoooni',
    name: 'Mason Alhakim', //adds Name Block
    role: 'Backend Development and Database Management',
    avatar: {
      "body": "male",
      "hair": "messy",
      "skin": "tan",
      "pants": "black",
      "shirt": "charcoal",
      "shoes": "black",
      "hairColor": "black"
    },
    equipped: { hat: 'head/crown' }, //--rounds off the avatar with what equipment i have
    workedOn: [
      'Database Design',
      'Database Management',
      'Backend Logic and Development',
      'Gemini API Integration',
      'User Data Management',
      'Presenting'
    ],
  },
  {
    id: 'zlata',
    username: 'z_5dd94',
    name: 'Zlata Martova', 
    role: 'Frontend Development and UI Design',
    avatar: {
      "body": "female",
      "hair": "long-side-part",
      "skin": "fair",
      "pants": "black",
      "shirt": "blue",
      "shoes": "white",
      "hairColor": "brown"
    },
    equipped: { hat: 'head/helicopter-hat' , face: 'face/pixel-shades' }, 
    workedOn: [
      'Frontend Development',
      'UI Design',
      'Responsive Design',
      'Accessibility',
      'Performance Optimization',
      'Testing'
      ],
  },
  
  {
    id: 'alan',
    username: 'Alnguyen',
    name: 'Alan Nguyen',
    role: 'Practice quizzes, shop, inventory, and avatars',
    avatar: {
      body: 'male',
      hair: 'surfer',
      hairColor: 'black',
      skin: 'light',
      shirt: 'charcoal',
      pants: 'olive',
      shoes: 'cream',
    },
    equipped: { face: 'face/sunglasses' },
    workedOn: [
      'Practice quizzes and scoring',
      'Shop and inventory',
      'Avatar editor',
      'Strategy pattern',
      'Unit tests',
      'Bug testing and docs',
    ],
  },
]
