export type Hand = 'right' | 'left';
/** Fill in {L}/{R} (lead/trail side) for this golfer, fixing sentence-initial capitals. */
export function side(text: string, hand: Hand) {
  const lead = hand === 'right' ? 'left' : 'right', trail = hand;
  return text.replace(/\{([LR])\}/g, (_, k, i: number) => {
    const w = k === 'L' ? lead : trail;
    return i === 0 || /[.:;!?]\s$/.test(text.slice(0, i)) && !/[;:]\s$/.test(text.slice(0, i)) ? w[0].toUpperCase() + w.slice(1) : w;
  });
}
