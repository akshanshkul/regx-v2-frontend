// The look both referee pages share. The dashboard's colours: white header, grey lines, orange for what is pressed most.
// Type: title 28, table 20, names 16, IDs and buttons 14, details 13. Space: steps of 8.
export const PAGE = "min-h-dvh bg-gray-50 bg-[radial-gradient(#dfe2e6_1px,transparent_1px)] bg-[size:16px_16px] [font-family:'Inter_Variable',Inter,sans-serif] text-sm leading-5 text-regx-dark";
export const CARD = 'rounded-lg border border-gray-200 bg-white';
export const DETAIL = 'text-[0.8125rem] text-gray-600';

const SHAPE = 'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md px-4 font-semibold transition-colors disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-regx-orange';
export const BUTTON = `${SHAPE} h-11 text-sm lg:h-10`;
/** For the page of one table, pressed on a phone beside the match. */
export const BIG_BUTTON = `${SHAPE} h-13 text-base`;

export const ORANGE = 'bg-regx-orange text-white hover:bg-[#d94426]';
export const DARK = 'bg-regx-dark text-white hover:bg-gray-700';
export const PLAIN = 'border border-gray-300 bg-white hover:border-regx-orange hover:text-regx-orange';

/** Text that may wrap keeps its dots at the end of a line, and a weight in one piece. */
export const tidy = (text) => String(text ?? '').replaceAll(' · ', '\u00a0· ').replace(/(\d) (?=\p{L}{1,3}\b)/gu, '$1\u00a0');

/** A player as the organiser shows them: the name, then the number or answers after it. */
export const nameParts = (name) => {
    const [first, ...rest] = String(name ?? '').split(' · ');
    return [first, tidy(rest.join(' · '))];
};
