/** Every piece of interface text. A Portuguese version would be a second copy of this object. */
export const STR = {
  hud: { score: 'SCORE', lives: 'LIVES', stage: 'STAGE', coins: 'COINS' },
  buttons: { duck: 'Duck', sprint: 'Sprint', jump: 'Jump', sound: 'Sound', pause: 'Pause', options: 'Options' },
  rotate: 'Turn your phone upright to play',
  controlsTest: { title: 'CONTROLS TEST', duck: 'DUCK', sprint: 'SPRINT', jump: 'JUMP', hint: 'A  S  D' },
  title: { play: 'PLAY', story: 'STORY', scores: 'BEST RUNS', choose: 'CHOOSE', ok: 'OK' },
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
  game: { checkpoint: 'CHECKPOINT', extraLife: 'EXTRA LIFE!', gameOver: 'GAME OVER' },
  boss: { name: 'BOSS', dodge: 'DODGE WHAT HE THROWS', stomp: 'JUMP ON THE CLAW!', again: 'AGAIN!' },
  tally: { title: 'PHASE CLEAR!', bossTitle: 'BOSS DOWN!', time: 'TIME', timeBonus: 'TIME BONUS', lifeBonus: 'LIVES BONUS', flowers: 'HIBISCUS', total: 'TOTAL', next: 'NEXT' },
  initials: { title: 'ENTER YOUR NAME', score: 'SCORE', letter: 'LETTER', ok: 'OK' },
  scores: { title: 'BEST RUNS', empty: 'NO RUNS YET', back: 'OK' },
  pause: { title: 'PAUSED', resume: 'RESUME', sound: 'SOUND', music: 'MUSIC', on: 'ON', off: 'OFF', restart: 'RESTART PHASE', quit: 'QUIT TO TITLE' },
} as const;
