/**
 * Lets a page's own requests go ahead of the ones around it.
 *
 * The menu asks for its badge, balance and offers as soon as it is drawn, which
 * is before the page has even loaded its code. A server that is busy, or works
 * through one request at a time, then keeps the page waiting for all of them.
 * So those wait here until nothing else has been under way for `quiet` ms, and
 * never longer than `longest`.
 */
export const createQueue = ({ quiet = 400, longest = 8000 } = {}) => {
    let underWay = 0;
    let waiting = [];
    let timer = null;

    const settle = () => {
        clearTimeout(timer);
        if (underWay > 0 || waiting.length === 0) return;

        timer = setTimeout(() => {
            waiting.forEach((go) => go());
            waiting = [];
        }, quiet);
    };

    return {
        started() {
            underWay += 1;
            clearTimeout(timer);
        },
        finished() {
            underWay = Math.max(0, underWay - 1);
            settle();
        },
        /** Resolves when it is a background request's turn. */
        turn: () => new Promise((resolve) => {
            waiting.push(resolve);
            setTimeout(resolve, longest);
            settle();
        }),
    };
};
