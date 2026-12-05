import React, { useEffect, useState } from 'react';
import { Mail, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import Button from '../../shared/components/Button';
import Input from '../../shared/components/Input';

const EmailVerificationPrompt = () => {
    const { user, refreshUser } = useAuth();
    const [dismissed, setDismissed] = useState(false);
    const [code, setCode] = useState('');
    const [sent, setSent] = useState(false);
    const [sending, setSending] = useState(false);
    const [verifying, setVerifying] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        setDismissed(false);
        setCode('');
        setSent(false);
        setError('');
    }, [user?.id]);

    const showModal = Boolean(user && user.phone && !user.email_verified_at && !dismissed);

    const sendCode = async () => {
        setSending(true);
        setError('');
        try {
            const response = await api.post('/auth/email-verification/send');
            if (!response?.success) throw new Error(response?.message || 'Could not send the verification code.');
            setSent(true);
            toast.success('Verification code sent to your email.');
        } catch (requestError) {
            setError(
                requestError.response?.data?.messages?.error
                || requestError.response?.data?.message
                || requestError.message
                || 'Could not send the verification code.'
            );
        } finally {
            setSending(false);
        }
    };

    const verifyEmail = async (event) => {
        event.preventDefault();
        setVerifying(true);
        setError('');
        try {
            const response = await api.post('/auth/email-verification/verify', { code });
            if (!response?.success) throw new Error(response?.message || 'Could not verify your email.');
            await refreshUser();
            toast.success('Your email address is verified.');
        } catch (requestError) {
            setError(
                requestError.response?.data?.messages?.code
                || requestError.response?.data?.messages?.error
                || requestError.response?.data?.message
                || requestError.message
                || 'Could not verify your email.'
            );
        } finally {
            setVerifying(false);
        }
    };

    if (!showModal) return null;

    return (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4">
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="email-verification-title"
                aria-describedby="email-verification-description"
                className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"
            >
                <div className="flex items-start gap-3">
                    <Mail className="mt-1 h-5 w-5 shrink-0 text-regx-orange" />
                    <div className="min-w-0 flex-1">
                        <h2 id="email-verification-title" className="text-lg font-bold text-gray-900">
                            Verify your email
                        </h2>
                        <p id="email-verification-description" className="mt-1 text-sm text-gray-600">
                            Confirm your email address to keep your RegX account contact details up to date.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setDismissed(true)}
                        aria-label="Close email verification reminder"
                        className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                    >
                        <X size={18} />
                    </button>
                </div>

                <p className="mt-4 rounded-lg bg-gray-50 px-3 py-2 text-sm font-medium text-gray-700">
                    {user.email}
                </p>
                {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

                {sent ? (
                    <form onSubmit={verifyEmail} className="mt-4 space-y-4">
                        <Input
                            label="6-digit verification code"
                            value={code}
                            onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            placeholder="Enter code from your email"
                            required
                        />
                        <div className="flex flex-wrap justify-between gap-2">
                            <Button type="button" variant="light" onClick={sendCode} isLoading={sending}>
                                Resend code
                            </Button>
                            <Button type="submit" isLoading={verifying} disabled={code.length !== 6}>
                                Verify email
                            </Button>
                        </div>
                    </form>
                ) : (
                    <div className="mt-5 flex justify-between gap-2">
                        <Button type="button" variant="light" onClick={() => setDismissed(true)}>
                            Not now
                        </Button>
                        <Button type="button" onClick={sendCode} isLoading={sending}>
                            Send verification code
                        </Button>
                    </div>
                )}
            </section>
        </div>
    );
};

export default EmailVerificationPrompt;
