import { useEffect } from 'react';

/**
 * Runs `run` every `seconds` while the tab is showing. A tab that was hidden
 * longer than that catches up at once when it comes back.
 *
 * `always` keeps going in a hidden tab, for a page that is being streamed.
 */
const useVisibleInterval = (run, seconds, always = false) => {
    useEffect(() => {
        let last = Date.now();

        const tick = () => {
            if (!always && document.visibilityState !== 'visible') return;
            last = Date.now();
            run();
        };
        const returned = () => {
            if (Date.now() - last >= seconds * 1000) tick();
        };

        const timer = setInterval(tick, seconds * 1000);
        document.addEventListener('visibilitychange', returned);

        return () => {
            clearInterval(timer);
            document.removeEventListener('visibilitychange', returned);
        };
    }, [run, seconds, always]);
};

export default useVisibleInterval;
