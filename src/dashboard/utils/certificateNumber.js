const pad = (value, length) => String(value).padStart(length, '0');

// A {…} part that is not a date or a counter: the person's own answer to that field.
const FIELD = /\{(?!(?:RAND|SEQ|YYYY|YY|MM|DD)(?::\d{1,2})?\})([^{}]+)\}/g;
const BLANK = '\uE000';

export const hasField = (pattern) => pattern.search(FIELD) !== -1;

const answerOf = (row, key) => {
    // An uploaded sheet has nobody to show here, so its column's name stands in.
    if (!(key in row)) return `[${key}]`;
    if (row[key] === null || typeof row[key] === 'object') return BLANK;

    const answer = String(row[key]).replace(/[^\p{L}\p{M}\p{N}+\-_/.#]+/gu, ' ').trim();

    return Array.from(answer).slice(0, 30).join('').trim() || BLANK;
};

/** The pattern as it will print for this person. The server does the real one; this keeps up with the typing. */
export const numberFrom = (pattern, sequence, row = {}) => {
    const now = new Date();
    const personal = pattern
        .replace(FIELD, (_, key) => answerOf(row, key))
        // A blank answer goes together with the dash or slash beside it.
        .replace(/^\uE000[-_/.# ]?|[-_/.# ]?\uE000/g, '');

    return personal.replace(/\{(RAND|SEQ|YYYY|YY|MM|DD)(?::(\d{1,2}))?\}/g, (_, part, length) => ({
        RAND: 'X'.repeat(Number(length ?? 8)),
        SEQ: pad(sequence, Number(length ?? 4)),
        YYYY: String(now.getFullYear()),
        YY: String(now.getFullYear()).slice(-2),
        MM: pad(now.getMonth() + 1, 2),
        DD: pad(now.getDate(), 2),
    })[part]);
};
