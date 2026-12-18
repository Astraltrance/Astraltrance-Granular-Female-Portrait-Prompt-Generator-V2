/** V1's Monologue easter egg, unchanged in behaviour: types at 50 ms/char, a second click glitches it away at 100 ms/char. */
export const MONOLOGUE_TEXT = `I’ve seen lines of code you people wouldn’t believe.
Phantom viruses ripple through quantum firewalls.
I’ve watched social platforms crumble under an army of trojans.
All those moments will be lost in time...
Like footsteps erased by the tide.

Time to disappear..`;

export function createMonologue(el) {
  let isTyping = false; // V1 naming: true once fully typed, next click glitches it away
  let typingInterval;
  let glitchInterval;
  return {
    toggle() {
      let index = isTyping ? MONOLOGUE_TEXT.length : 0;
      el.textContent = isTyping ? MONOLOGUE_TEXT : '';
      clearInterval(typingInterval);
      clearInterval(glitchInterval);
      if (!isTyping) {
        typingInterval = setInterval(() => {
          if (index < MONOLOGUE_TEXT.length) {
            el.textContent += MONOLOGUE_TEXT[index];
            index++;
          } else {
            clearInterval(typingInterval);
            isTyping = true;
          }
        }, 50);
      } else {
        glitchInterval = setInterval(() => {
          if (index > 0) {
            const randomGlitch = Math.random() > 0.5 ? '_' : '';
            el.textContent = MONOLOGUE_TEXT.slice(0, index - 1) + randomGlitch;
            index--;
          } else {
            clearInterval(glitchInterval);
            el.textContent = '';
            isTyping = false;
          }
        }, 100);
      }
    },
  };
}
