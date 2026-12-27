// This is the script for the opening, the nine playable spreads and the ending.
// The same pages are available in the book as each lab is solved.
export const story = {
  title: 'Bring Pip Home',
  opening: [
    'On Lantern Night, Sparky always bikes to the end of the pier. He blinks his bike light at Pip, the little mail boat. Two short flashes, one long. “I’m here.” Pip always blinks back.',
    'Tonight a storm has blown out the lighthouse. Sparky wipes the rain off his visor. No boat. No bobbing red flag. Then, far out in the fog … blink, blink, bliiiink.',
    '“I’m here too!” Sparky blinks back. But his little light can’t reach that far.'
  ],
  ending: [
    'Two short flashes. One long. This time the whole bay can see them.',
    'Pip comes round the headland. Nine ducklings paddle in a perfect line behind her. Well, almost perfect. The last one is going backwards.',
    'A mother duck barrels down the pier. She counts eight heads. The backwards one bumps into her tail. Nine!',
    '“One last letter,” says Pip. On the envelope, in wobbly writing, are the words TO THE LIGHT KEEPER. Sparky hands it to you.'
  ],
  letter: [
    'Inside are nine muddy little footprints. And underneath them, two dots and a long, happy smudge.',
    'Sparky blinks his little bike light. Two short flashes, one long.',
    'This time, Pip is close enough to blink back.'
  ]
};

export const chapters = [
  {
    id: 'solar', name: 'Solar Lab', title: 'The last patch of sun',
    task: 'Charge the radio',
    before: 'Our radio battery is flat. There’s one patch of sunshine left on the roof. “Quick,” says Sparky. “Let’s catch it!”',
    after: 'The radio crackles. Somewhere under the hiss, a small voice says, “Please … don’t …” Then a very loud quack.'
  },
  {
    id: 'radio', name: 'Radio Lab', title: 'A quack in the static',
    task: 'Tune in to Pip',
    before: 'Three voices come out of the radio at once. A weather report, a recipe for soup and … was that Pip? Sparky puts an ear to the speaker.',
    after: '“Please don’t send me home yet! I’ve found nine ducklings in the fog. They’ll follow my flag, but I need the lighthouse to find the way.”'
  },
  {
    id: 'wind', name: 'Wind Lab', title: 'Borrow the breeze',
    task: 'Power the rescue boat',
    before: 'The lighthouse is on an island. The rescue boat needs a charged battery. The sun is gone, but Sparky’s scarf is flapping straight out behind him.',
    after: 'The last green bar lights up. Sparky tries to pick up the boat battery. His feet come off the ground instead.'
  },
  {
    id: 'crane', name: 'Crane Lab', title: 'Heavier than Sparky',
    task: 'Load the battery',
    before: 'The boat is below the pier. The battery is above it. “I vote we let the crane do the lifting,” says Sparky, rubbing his toes.',
    after: 'Click! The battery settles into its slot. Pip’s voice comes over the radio. “They’ve started calling me Mum.”'
  },
  {
    id: 'boat', name: 'Boat Lab', title: 'Across the tide',
    task: 'Reach the island',
    before: 'The tide is pushing us away from the island. A little wooden dock sticks out of the fog. Sparky has packed exactly one spare lighthouse lamp.',
    after: 'The boat noses up to the dock. Water is pouring out under the workshop door. Something shiny rolls across the floor and drops through a grate.'
  },
  {
    id: 'pump', name: 'Pump Lab', title: 'The indoor sea',
    task: 'Drain the workshop',
    before: '“Soup bowls, a boot, my old lunch box …” Sparky fishes things out of the water. We need to see what slipped through that grate.',
    after: 'At the bottom of the drain lies the iron key to the lighthouse. Sparky tries his longest finger. It’s one finger too short.'
  },
  {
    id: 'magnet', name: 'Magnet Lab', title: 'One finger too short',
    task: 'Fish out the key',
    before: 'A coil of wire hangs from the workbench. “My favourite kind of fishing,” says Sparky. “No worms.” Can we turn the coil into a magnet?',
    after: 'The key jumps up with a clink. Behind the door, half the stairs are missing. Through a hole in the roof we can see the empty lamp holder.'
  },
  {
    id: 'drone', name: 'Drone Lab', title: 'The missing stairs',
    task: 'Fly up the lamp',
    before: 'The spare lamp fits under our drone. Sparky wraps it in his scarf. “Easy now. We have to hold it right beside the balcony.”',
    after: 'The lamp slides into place. A glow fills the tower. Down on the water, Pip’s tiny red flag is still going round in circles.'
  },
  {
    id: 'lighthouse', name: 'Lighthouse Lab', title: 'Two short, one long',
    task: 'Send the signal',
    before: 'Sparky looks at his little bike light, then up at the big glass lens. “Let’s try our hello again. Only this time, let’s make it BIG.”',
    after: 'Pip blinks back. Two short, one long. A line of tiny ripples turns towards the pier.'
  }
];

export const chapterById = id => chapters.find(chapter => chapter.id === id);
