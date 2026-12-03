// Original rules and colors. No assets or libraries are loaded by the game.
export const SIZE = 6;
export const START_TIME = 120;
export const BEST_KEY = 'word-cascade.records.v1';
export const VALUES = Object.freeze({ A:1,B:3,C:3,D:2,E:1,F:4,G:2,H:4,I:1,J:8,K:5,L:1,M:3,N:1,O:1,P:3,Q:10,R:1,S:1,T:1,U:1,V:4,W:4,X:8,Y:4,Z:10 });
export const COLORS = { paper:'#f6eddd', ink:'#233f35', muted:'#738174', green:'#267455', lime:'#d6e98c', coral:'#ed795e', gold:'#f0bc58', tile:'#fffaf0', line:'#d9d9c5' };
export const FONT = '"Trebuchet MS", system-ui, sans-serif';
export function lengthBonus(length) { return length < 3 ? 0 : length === 3 ? 1 : length === 4 ? 1.5 : length === 5 ? 2 : 3; }
export function wordScore(word, multiplier = 1) {
  return Math.round([...word.toUpperCase()].reduce((sum, c) => sum + (VALUES[c] || 0), 0) * lengthBonus(word.length)) * multiplier;
}
