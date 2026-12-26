/**
 * Every piece of interface text, in English. Each other language is a second copy of this object
 * with the same keys (src/strings/pt.ts, src/strings/fr.ts), and src/strings.ts picks the one the browser asks for.
 */
export const EN = {
  /** The game's name, the language as a page declares it, and how numbers and dates are written. */
  name: "Adorninho's Escape",
  /** The language's own name for itself, which is how the menu lists it in every language. */
  language: 'ENGLISH',
  html: 'en',
  thousands: ',',
  months: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
  hud: { score: 'SCORE', lives: 'LIVES', stage: 'STAGE', coins: 'COINS' },
  buttons: { duck: 'Duck', sprint: 'Sprint', jump: 'Jump', sound: 'Sound', pause: 'Pause', options: 'Options' },
  rotate: 'Turn your phone upright to play',
  controlsTest: { title: 'CONTROLS TEST', duck: 'DUCK', sprint: 'SPRINT', jump: 'JUMP', hint: 'A  S  D' },
  title: { play: 'PLAY', /** With a game kept from before: go on with it, or begin another. */ resume: 'RESUME', newGame: 'NEW GAME', story: 'STORY', tips: 'TIPS', scores: 'BEST RUNS', album: 'ALBUM', share: 'SHARE', choose: 'CHOOSE', ok: 'OK' },
  /**
   * The title's TIPS: a move to a page, with its name and a line or two on how it is done, while
   * Adorninho does it under them (src/game/tips.ts). Three lines of 28 letters at most.
   */
  tips: {
    next: 'NEXT',
    prev: 'PREVIOUS',
    back: 'BACK',
    pages: {
      run: { name: 'RUN', how: 'ADORNINHO RUNS BY HIMSELF.\nHOLD SPRINT TO GO FASTER.' },
      jump: { name: 'JUMP', how: 'TAP JUMP FOR A SHORT HOP.\nHOLD IT TO JUMP HIGHER.' },
      slide: { name: 'SLIDE', how: 'TAP DUCK TO SLIDE UNDER.\nHOLD IT TO STAY DOWN.' },
      long: { name: 'LONG JUMP', how: 'SPRINT, THEN JUMP:\nIT TAKES YOU MUCH FURTHER.' },
      fast: { name: 'FAST SLIDE', how: 'SPRINT, THEN DUCK:\nA LONG SLIDE AT FULL SPEED.' },
      dive: { name: 'DIVE', how: 'DUCK IN THE AIR TO DIVE:\nYOU COME STRAIGHT DOWN.' },
      bounce: { name: 'HIGH BOUNCE', how: 'DIVE ON TO A HAMMOCK OR A\nPARASOL: UP YOU GO, HIGHER\nTHAN ANY JUMP.' },
      vine: { name: 'VINES', how: 'JUMP AT A VINE TO GRAB IT.\nJUMP AGAIN TO LET GO.' },
      collect: { name: 'COLLECT', how: 'PÃO DE QUEIJO GIVES POINTS.\nA HEART, OR THE 3 HIBISCUS\nOF A PHASE: AN EXTRA LIFE.' },
    },
  },
  story: {
    captions: [
      'Every morning,\nthe same city.',
      'Every day,\nthe same desk.',
      'And every day,\nthe same daydream.',
      'But today\nis the day.',
      'Next stop:\nthe beach.',
    ],
    next: 'NEXT',
    skip: 'SKIP',
  },
  game: { checkpoint: 'CHECKPOINT', extraLife: 'EXTRA LIFE!', gameOver: 'GAME OVER', /** On the small sign that blinks before a sprint and on the board of the jaguar's chase: the one print of the game's world that speaks the player's language, because it tells him what to do. */ sprint: 'RUN!', pao: 'COLLECT THE PÃO DE QUEIJO\nTO SCORE EXTRA POINTS!' },
  ending: {
    captions: [
      'The tide came in\nfor the machines too.',
      'Nobody had ever\nbrought him a coconut.',
      'That night the whole\nbeach threw a luau.',
      'And in the morning,\nat last, the waves.',
      'Welcome to the beach,\nAdorninho.',
    ],
    /** One more, for whoever found every hibiscus in the game. */
    flowers: 'And a hibiscus for every\nday off still to come.',
    next: 'NEXT',
  },
  over: {
    title: 'GAME OVER',
    continue: 'CONTINUE',
    share: 'SHARE SCORE',
    end: 'END GAME',
    fromCheckpoint: 'FROM THE LAST CHECKPOINT',
    fromStart: 'FROM THE START OF THE PHASE',
    scoreReset: 'SCORE GOES BACK TO 0',
    shareScore: 'SAVE & SHARE YOUR CURRENT SCORE',
    shareGoOn: 'AND CONTINUE THE GAME',
    shareEnd: 'AND END THE GAME',
    /** For a game begun by a shortcut in the address, which has no score to keep. */
    notFromTitle: 'THIS GAME DID NOT START ON THE TITLE',
    notKept: 'ITS SCORE IS NOT KEPT',
    choose: 'CHOOSE',
    ok: 'OK',
    captions: ['"BACK TO YOUR DESK,\nADORNINHO!"', 'The beach will have\nto wait. For now.'],
    next: 'NEXT',
  },
  boss: { name: 'BOSS', dodge: 'DODGE WHAT HE THROWS', stomp: 'JUMP ON THE CLAW!', again: 'AGAIN!' },
  truck: { dodge: 'DODGE WHAT HE THROWS', stomp: 'JUMP ON THE EXHAUST CAP!' },
  digger: { name: 'FINAL BOSS', step: 'ON TO THE BUCKET, JUMP,\nAND DIVE ON HIS HARD HAT!' },
  jaguar: { watch: 'SHE GOES WHERE\nTHE STEAK GOES', stomp: 'GET OVER HER AND DIVE\nON THE HELMET!' },
  /**
   * The talk before each boss fight (src/game/talk.ts), in a box at the top of the view with the
   * face of whoever is speaking. The boss speaks first and they take turns: three to five messages,
   * each three lines of 23 letters at most. In the jungle the boss has lost his mind, and talks like it.
   */
  talk: {
    /** Over Adorninho's words. Over the boss's is `boss.name`. */
    hero: 'ADORNINHO',
    city: ['WHERE DO YOU THINK\nYOU\'RE GOING,\nADORNINHO?!', 'I QUIT! I\'M OFF TO\nLIVE ON THE BEACH.', 'STOP DAYDREAMING AND\nGET BACK TO YOUR DESK!', 'NO WAY. I\'M OUT!'],
    road: ['THERE YOU ARE! YOU OWE\nME A HELICOPTER!', 'TAKE IT OUT OF MY PAY.', 'THIS LORRY IS FULL OF\nYOUR PAPERWORK. GET IN!', 'SORRY, BOSS. I\'M ON\nHOLIDAY FOR GOOD.'],
    jungle: ['LOOK, ADORNINHO! I GOT\nA JAGUAR! MUAHAHAHA!', 'BOSS?! ARE YOU\nFEELING OK?', 'SHE\'S MY NEW HEAD OF\nHR! THE MONKEYS ARE IN\nSALES! HEHEHE!', 'THE JUNGLE REALLY\nGOT TO YOU...', 'MEETING AT NINE! BRING\nTHE STEAK! MUAHAHAHA!'],
    beach: ['FOUND YOU! NOBODY\nQUITS ON ME,\nADORNINHO!', 'YOU DROVE THAT THING\nALL THE WAY HERE?', 'THIS BEACH IS THE NEW\nOFFICE! YOUR OVERTIME\nSTARTS NOW!', 'NOT ON MY BEACH.\nTHIS ENDS HERE!'],
  },
  jungle: { dive: 'DUCK IN THE AIR: DIVE!', hammock: 'JUMP, THEN DUCK TO DIVE:\nHAMMOCKS THROW YOU HIGHER', vine: 'JUMP: LET GO', rotten: 'A DIVE BREAKS\nA ROTTEN BOUGH' },
  tally: { title: 'PHASE CLEAR!', bossTitle: 'BOSS DOWN!', time: 'TIME', timeBonus: 'TIME BONUS', lifeBonus: 'LIVES', lifeReward: 'EXTRA LIFE', flowers: 'HIBISCUS', total: 'TOTAL', next: 'NEXT' },
  initials: { title: 'ENTER YOUR NAME', score: 'SCORE', /** For a game won whose best score is not the only one it made. */ top: 'TOP SCORE', letter: 'LETTER', ok: 'OK' },
  scores: { title: 'BEST RUNS', empty: 'NO RUNS YET', back: 'OK', share: 'SHARE' },
  /** A friend's score that came with a shared link. `{name}` and `{score}` are filled in. */
  dare: { open: '{name} MADE {score}. BEAT IT!', beaten: 'YOU BEAT {name}!' },
  share: {
    title: 'SHARE',
    send: 'SHARE',
    copy: 'COPY TEXT',
    copied: 'COPIED!',
    save: 'SAVE PICTURE',
    saved: 'SAVED!',
    close: 'CLOSE',
    /** In place of CLOSE when the game goes on behind the sheet. */
    goOn: 'CONTINUE',
    sent: 'SHARED!',
    again: 'TAP SHARE ONCE MORE',
    /** The text that goes out with a picture. It has to make sense with no picture too. */
    game: 'Adorninho quits the office and runs all the way to the beach. Play free in your browser:',
    /** Above the rows of a shared run. */
    heading: "My Adorninho's Escape run:",
    reached: { street: 'Still on the run in the city', city: 'Got sent back to my desk', road: 'Made it to the road', forest: 'Made it to the jungle', beach: 'Made it to the beach', ending: 'Escaped to the beach!' },
    run: '{reached}: {score} points, {found} of {total} hibiscus',
    /** The same for a game won that made several scores on the way: this is the best of them. */
    runTop: '{reached}: top score {score} points, {found} of {total} hibiscus',
    beat: 'Beat me:',
    beatYou: 'I beat {name}! Your turn:',
    sticker: 'I got the "{name}" sticker in Adorninho\'s Escape ({count} of {total}).',
    album: 'My sticker album in Adorninho\'s Escape: {count} of {total}.',
    play: 'Play free:',
    /** On the postcard, under the picture. */
    /** Beside the score on the card of such a game: two lines, as tall together as the score. */
    cardTop: 'TOP\nSCORE',
    cardReached: { street: 'ON THE RUN IN THE CITY', city: 'BACK AT THE DESK', road: 'MADE IT TO THE ROAD', forest: 'MADE IT TO THE JUNGLE', beach: 'MADE IT TO THE BEACH', ending: 'ESCAPED TO THE BEACH!' },
  },
  /** Print on the postcards. A postcard is a thing of the game's world, so it stays in Portuguese. */
  postcard: { street: 'Lembrança da cidade', city: 'Saudades da praia', road: 'Lembrança da estrada', forest: 'Lembrança da mata', beach: 'Lembrança da praia', ending: 'Enfim, praia!' },
  /** The page a sticker has on the site, which is what a shared link to it opens. `{name}` is the sticker's. */
  stickerPage: {
    title: "{name}: a sticker from Adorninho's Escape",
    about: "Adorninho quits the office and runs all the way to the beach. Every sticker in his album is something done on the way.",
    dare: 'Can you get it too?',
    secret: 'A secret sticker. Can you find it?',
    free: 'Play free in your browser.',
    play: 'PLAY FREE',
  },
  album: { title: 'STICKER ALBUM', back: 'BACK', choose: 'CHOOSE', show: 'SHOW', ok: 'OK', secret: '???', secretHow: 'A SECRET STICKER', got: 'NEW STICKER!', cover: 'Álbum de figurinhas' },
  /** The stickers: a name, and how each is earned. A few names are Portuguese on purpose, as print from the game's world. */
  stickers: {
    today: { name: 'Today is the day', how: 'Clear the office and tear off the tie' },
    rotor: { name: 'Rotor trouble', how: 'Bring down the helicopter' },
    road: { name: 'End of the road', how: 'Beat the company lorry' },
    kitty: { name: 'Good kitty', how: 'Beat the boss on his jaguar' },
    beach: { name: 'Welcome to the beach', how: 'Finish the game' },
    scratch: { name: 'Not a scratch', how: 'Clear a phase without losing a life' },
    claw: { name: 'Never laid a claw on me', how: 'Win a boss fight without losing a life' },
    early: { name: 'Early for once', how: 'Clear a phase about as fast as it can be run' },
    dry: { name: 'Dry feet', how: 'Cross the high tide of 4-2 without a fall' },
    ticket: { name: 'One-way ticket', how: 'Finish the game without a continue' },
    figures: { name: 'Half a million', how: 'Score 500,000 points in one run' },
    first: { name: 'First hibiscus', how: 'Find a hibiscus' },
    bouquet: { name: 'Bouquet', how: 'Find all three hibiscus of a phase' },
    garden: { name: 'Whole garden', how: 'Find every hibiscus in the game' },
    cafe: { name: 'Café da manhã', how: 'Collect every pão de queijo of a phase' },
    rotten: { name: 'Rotten luck', how: 'Dive through a rotten bough to the flower under it' },
    desk: { name: 'Back to your desk', how: 'Game over in the office' },
    caramelo: { name: 'Caramelo', how: 'Get tripped by the caramelo dog' },
    hearts: { name: 'Coração valente', how: 'Find the heart of every phase' },
    pula: { name: 'Pula-pula', how: 'Dive on to a mattress, a hammock and a parasol' },
  },
  pause: { title: 'PAUSED', resume: 'RESUME', sound: 'SOUND', music: 'MUSIC', on: 'ON', off: 'OFF', /** A setting and what it is set to, on one button. */ setting: '{name}: {value}', restart: 'RESTART PHASE', quit: 'QUIT TO TITLE', language: 'LANGUAGE', back: 'BACK', lose: 'YOUR SCORE OF {score} WILL BE LOST', keep: 'KEEP PLAYING' },
} as const;

/** The same shape with any words in it: what every other language has to fill in, key for key and line for line. */
type Loose<T> = T extends string ? string : { readonly [K in keyof T]: Loose<T[K]> };
export type Words = Loose<typeof EN>;
