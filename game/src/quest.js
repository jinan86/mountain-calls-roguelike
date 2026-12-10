// The seed's one quest. seed % 3 picks it, and the clue always tells the truth about where
// the objective waits and what it takes, so a player who reads the panel can plan the climb.
export const QUESTS = {
  RELIC: {
    id: 'RELIC',
    name: 'Recover the Sun Relic',
    clue: 'The relic rests beyond the thorn gate, Region 9.',
    objectiveTile: 'R',
    objectiveName: 'Sun Relic',
    doneText: 'You lift the Sun Relic. Its warmth cuts the cold.',
    winText: 'The relic is home. The mountain lets you pass.',
  },
  CURSE: {
    id: 'CURSE',
    name: 'Break the Mountain Curse',
    clue: 'The shrine waits past the storm teeth, Region 9.',
    objectiveTile: 'S',
    objectiveName: 'Cursed Shrine',
    doneText: 'You break the curse at the shrine. The fog recoils.',
    winText: 'The curse is broken. The pass is quiet again.',
  },
  BEAST: {
    id: 'BEAST',
    name: 'Drive Out the Beast',
    clue: 'The beast dens beyond the wolfhorn rise, Region 9.',
    objectiveTile: 'B',
    objectiveName: 'The Beast',
    doneText: 'The horn sounds. The beast flees down the far slope.',
    winText: 'The beast is gone. The mountain is yours to cross.',
  },
};

export function questForSeed(seed) {
  const ids = ['RELIC', 'CURSE', 'BEAST'];
  return QUESTS[ids[((seed % 3) + 3) % 3]];
}

/** What the quest needs before its objective can be settled. */
export function questRequirement(quest) {
  if (quest.id === 'BEAST') return 'Needs the Wolfhorn (Region 6).';
  if (quest.id === 'CURSE') return 'Needs the Lantern to reach the shrine (Region 3).';
  return 'Carry it back to Region 1.';
}
