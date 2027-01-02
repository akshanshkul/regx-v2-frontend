/**
 * The early price and the late fee: what a form's fee becomes on a given day.
 *
 * Browser copy of App\Libraries\FormPriceDates, so the total on the form is the
 * one that will be charged. The server works it out again and its answer counts.
 */

// Rounds as PHP does: 35.855 is 35.86, though 35.855 * 100 falls just short of .5.
const cents = (value) => Math.round(Number((value * 100).toPrecision(15))) / 100;

const DAY = { early: 'until', late: 'from' };

/** Today as the organisers' calendar has it, whatever clock the device is on. */
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

export const priceKindOn = (dates, day) => {
    if (dates?.early && day <= dates.early.until) return 'early';

    return dates?.late && day >= dates.late.from ? 'late' : null;
};

/** What the day does to a fee, or null when it does nothing. */
export const priceChange = (dates, fee, entries, day) => {
    const kind = priceKindOn(dates, day);
    if (!kind || !(fee > 0)) return null;

    const rule = dates[kind];
    const value = Number(rule.value);
    let amount = value;

    if (rule.type === 'percent') amount = cents((fee * value) / 100);
    if (rule.type === 'entry') amount = cents(value * Math.max(1, entries));
    if (kind === 'early') amount = Math.min(fee, amount);

    return { kind, day: rule[DAY[kind]], base: fee, amount, fee: cents(kind === 'early' ? fee - amount : fee + amount) };
};

export const rupees = (value) => `₹${Number(value).toLocaleString('en-IN')}`;

/** 2027-01-10 → 10 Jan 2027. */
export const dayLabel = (day) =>
    new Date(`${day}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** The calendar day before or after one, as YYYY-MM-DD. */
export const shiftDay = (day, by) => {
    const date = new Date(`${day}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + by);

    return date.toISOString().slice(0, 10);
};

const worth = (rule) =>
    rule.type === 'percent' ? `${Number(rule.value)}%` : rupees(rule.value) + (rule.type === 'entry' ? ' for each category' : '');

/** Whether anything on a form costs money: a flat fee, entries, or a rule. */
export const isPriced = (schema, flatFee = schema?.flatFee) =>
    Number(flatFee) > 0
    || (schema?.fields || []).some((field) => field.type === 'category_entries' && field.enabled !== false)
    || (schema?.rules || []).some(
        (rule) => rule.active !== false && (rule.actions || []).some((action) => action.action === 'set_fee')
    );

/** One or two short lines for the top of a form: what applies now and what comes next. */
export const priceNotice = (schema) => {
    const dates = schema?.priceDates;
    if ((!dates?.early && !dates?.late) || !isPriced(schema)) return [];

    const kind = priceKindOn(dates, schema.pricedOn || today());

    if (kind === 'late') return [`A late fee of ${worth(dates.late)} now applies.`];

    return [
        kind === 'early' && `Early price: ${worth(dates.early)} off until ${dayLabel(dates.early.until)}.`,
        dates.late && `A late fee of ${worth(dates.late)} applies from ${dayLabel(dates.late.from)}.`,
    ].filter(Boolean);
};
