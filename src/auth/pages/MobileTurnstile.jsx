import React, { useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import TurnstileWidget from '../components/TurnstileWidget';

const MobileTurnstile = () => {
    const [searchParams] = useSearchParams();
    const hasTokenRef = useRef(false);
    const action = searchParams.get('action');

    const postMessage = useCallback((message) => {
        window.ReactNativeWebView?.postMessage(JSON.stringify(message));
    }, []);

    if (action !== 'login' && action !== 'signup') {
        return <p>Invalid security verification request.</p>;
    }

    return (
        <main className="flex min-h-screen items-center justify-center bg-white p-4">
            <TurnstileWidget
                action={action}
                onToken={(token) => {
                    if (token) {
                        hasTokenRef.current = true;
                        postMessage({ type: 'token', action, token });
                    } else if (hasTokenRef.current) {
                        hasTokenRef.current = false;
                        postMessage({ type: 'expired', action });
                    }
                }}
                onError={(message) => postMessage({ type: 'error', action, message })}
            />
        </main>
    );
};

export default MobileTurnstile;
