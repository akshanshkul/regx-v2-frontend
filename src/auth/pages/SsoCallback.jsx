import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { ssoLogin } from '../../store/slices/authSlice';
import Spinner from '../../shared/components/Spinner';

const SsoCallback = () => {
    const dispatch = useDispatch();
    const location = useLocation();
    const navigate = useNavigate();
    const started = useRef(false);
    const [error, setError] = useState('');
    const params = new URLSearchParams(location.search);
    const code = params.get('code');
    const state = params.get('state');
    const displayedError = error || (!code || !state
        ? 'The SSO sign-in link is incomplete. Start again from Upawa.'
        : '');

    useEffect(() => {
        if (!code || !state) return;
        if (started.current) return;
        started.current = true;

        window.history.replaceState({}, '', window.location.pathname);

        dispatch(ssoLogin({ code, state }))
            .unwrap()
            .then(() => navigate('/dashboard', { replace: true }))
            .catch((message) => setError(message || 'SSO sign-in failed. Start again from Upawa.'));
    }, [code, state, dispatch, navigate]);

    return (
        <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
            <section className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
                <h1 className="text-xl font-bold text-gray-900">Signing in to RegX</h1>
                {displayedError ? (
                    <>
                        <p role="alert" className="mt-3 text-sm text-red-600">{displayedError}</p>
                        <Link to="/login" className="mt-5 inline-block text-sm font-medium text-regx-orange hover:underline">
                            Go to RegX login
                        </Link>
                    </>
                ) : (
                    <>
                        <div className="mt-6 flex justify-center"><Spinner size="lg" /></div>
                        <p className="mt-3 text-sm text-gray-500">Verifying your External identity…</p>
                    </>
                )}
            </section>
        </main>
    );
};

export default SsoCallback;
