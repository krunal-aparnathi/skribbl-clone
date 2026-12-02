export const WORDS = [
  "apple", "banana", "guitar", "rocket", "house", "bicycle", "umbrella",
  "camera", "castle", "dragon", "elephant", "flower", "glasses", "hammer",
  "island", "jacket", "kangaroo", "laptop", "mountain", "notebook", "octopus",
  "penguin", "rainbow", "snowman", "telescope", "volcano", "waterfall",
  "airplane", "butterfly", "clock", "dolphin", "envelope", "fireworks",
  "giraffe", "helicopter", "icecream", "jellyfish", "keyboard", "lighthouse",
  "mushroom", "necklace", "owl", "pineapple", "robot", "sailboat", "tiger",
  "unicorn", "violin", "whale", "zebra"
];

export function getRandomWords(count = 3, usedWords = new Set()) {
  const available = WORDS.filter((w) => !usedWords.has(w));
  const pool = available.length >= count ? available : WORDS;
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}