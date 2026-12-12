import React, {
    forwardRef,
    useEffect,
    useImperativeHandle,
    useRef,
    useState,
} from 'react';

let turnstileScriptPromise;

const loadTurnstile = () => {
    if (window.turnstile) return Promise.resolve(window.turnstile);

    if (!turnstileScriptPromise) {
        turnstileScriptPromise = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
            script.async = true;
            script.defer = true;
            script.dataset.turnstile = 'true';
            script.onload = () => {
                if (window.turnstile) {
                    resolve(window.turnstile);
                } else {
                    turnstileScriptPromise = null;
                    reject(new Error('Turnstile did not initialize.'));
                }
            };
            script.onerror = () => {
                turnstileScriptPromise = null;
                script.remove();
                reject(new Error('Turnstile could not be loaded.'));
            };
            document.head.appendChild(script);
        });
    }

    return turnstileScriptPromise;
};

const TurnstileWidget = forwardRef(({ action, onToken, onError }, ref) => {
    const containerRef = useRef(null);
    const widgetIdRef = useRef(null);
    const onTokenRef = useRef(onToken);
    const onErrorRef = useRef(onError);
    const [widgetError, setWidgetError] = useState('');
    const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;
    const error = siteKey
        ? widgetError
        : 'Security verification is not configured. Please contact support.';

    useEffect(() => {
        onTokenRef.current = onToken;
        onErrorRef.current = onError;
    }, [onError, onToken]);

    useImperativeHandle(ref, () => ({
        reset() {
            onTokenRef.current('');
            if (window.turnstile && widgetIdRef.current !== null) {
                window.turnstile.reset(widgetIdRef.current);
            }
        },
    }), []);

    useEffect(() => {
        let mounted = true;
        let widgetId = null;

        onTokenRef.current('');

        if (!siteKey) {
            const message = 'Security verification is not configured. Please contact support.';
            onErrorRef.current?.(message);
            return () => {
                mounted = false;
            };
        }

        loadTurnstile()
            .then((turnstile) => {
                if (!mounted || !containerRef.current) return;

                widgetId = turnstile.render(containerRef.current, {
                    sitekey: siteKey,
                    action,
                    callback: (token) => {
                        setWidgetError('');
                        onTokenRef.current(token);
                    },
                    'expired-callback': () => {
                        onTokenRef.current('');
                    },
                    'error-callback': () => {
                        onTokenRef.current('');
                        const message = 'Security verification could not complete. Please try again.';
                        setWidgetError(message);
                        onErrorRef.current?.(message);
                    },
                });
                setWidgetError('');
                widgetIdRef.current = widgetId;
            })
            .catch(() => {
                if (!mounted) return;
                onTokenRef.current('');
                const message = 'Security verification could not load. Refresh the page and try again.';
                setWidgetError(message);
                onErrorRef.current?.(message);
            });

        return () => {
            mounted = false;
            if (widgetId !== null && window.turnstile) {
                window.turnstile.remove(widgetId);
            }
            widgetIdRef.current = null;
        };
    }, [action, siteKey]);

    return (
        <div>
            <div ref={containerRef} className="flex justify-center" />
            {error && (
                <p className="mt-2 text-sm text-red-600" role="alert">
                    {error}
                </p>
            )}
        </div>
    );
});

TurnstileWidget.displayName = 'TurnstileWidget';

export default TurnstileWidget;
