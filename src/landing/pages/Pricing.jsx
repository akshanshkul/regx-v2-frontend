import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowRight, Clock3, Coins } from 'lucide-react';
import api from '../../services/api';
import Button from '../../shared/components/Button';
import Spinner from '../../shared/components/Spinner';
import { formatInr, formatRp } from '../../dashboard/pages/wallet/walletFormat';

const unitLabels = {
    registration: 'per registration',
    collection: 'per collection setup',
    certificate: 'per certificate',
    id_card: 'per ID card',
    fixture: 'per fixture',
    recipient: 'per recipient',
    submission: 'per weigh-in',
    export: 'per report export',
};

const bundleServiceLabels = {
    'registration.standard': 'Registration',
    'certificate.collection': 'Certificate / ID-card collection setup',
    'certificate.registration': 'Certificates from registrations',
    'certificate.upload': 'Certificates from uploads',
    'id_card.registration': 'ID cards from registrations',
    'id_card.upload': 'ID cards from uploads',
    'fixture.registration': 'Fixtures from registrations',
    'fixture.direct': 'Direct fixtures',
    'broadcast.email': 'Broadcast email',
    weigh_in: 'Weigh-in',
    'report.export': 'Report export',
    'registration.offline': 'Offline registration',
    'email.registration': 'Registration email',
    'email.certificate': 'Certificate email',
    'email.id_card': 'ID-card email',
};

const serviceName = (serviceKey, serviceRates) => serviceRates.find((rate) => rate.serviceKey === serviceKey)?.name
    || bundleServiceLabels[serviceKey]
    || serviceKey.replaceAll('.', ' ').replaceAll('_', ' ');

const Pricing = () => {
    const [catalog, setCatalog] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        let active = true;

        api.get('/wallet/recharge-plans')
            .then((response) => {
                if (!response?.success) {
                    throw new Error(response?.message || 'Could not load RP pricing.');
                }
                if (active) setCatalog(response.data);
            })
            .catch((requestError) => {
                if (active) {
                    setError(
                        requestError.response?.data?.message
                        || requestError.message
                        || 'Could not load RP pricing.'
                    );
                }
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [retry]);

    const plans = catalog?.plans || [];
    const bundles = catalog?.bundles || [];
    const serviceRates = catalog?.serviceRates || [];

    return (
        <div className="min-h-screen bg-[#Fbfaf8] pb-20 pt-32">
            <Helmet>
                <title>RP Recharge Pricing | RegX Paisa</title>
                <meta
                    name="description"
                    content="View RegX Paisa recharge options, RP rates, minimum amounts and credit validity before adding RP to your wallet."
                />
                <meta property="og:title" content="RP Recharge Pricing | RegX Paisa" />
                <meta
                    property="og:description"
                    content="Compare current RegX Paisa recharge options, RP rates and validity."
                />
                <link rel="canonical" href="https://regx.techcov.in/pricing" />
            </Helmet>

            <div className="mx-auto max-w-6xl px-4">
                <header className="mx-auto max-w-3xl text-center">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-regx-orange">RegX Paisa</p>
                    <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-gray-900 md:text-5xl">
                        RP recharge pricing
                    </h1>
                    <p className="mt-4 text-base leading-7 text-gray-600 md:text-lg">
                        See feature usage rates and compare available RP recharge options by amount and validity.
                        Your wallet receives RP after your payment is confirmed.
                    </p>
                </header>

                <section className="mt-12" aria-labelledby="usage-rates-heading">
                    <div className="mx-auto max-w-3xl text-center">
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-regx-orange">Feature usage</p>
                        <h2 id="usage-rates-heading" className="mt-2 font-display text-3xl font-bold tracking-tight text-gray-900">
                            RegX feature rates
                        </h2>
                        <p className="mt-3 text-sm leading-6 text-gray-600">
                            Current rates for globally enabled features. RP is deducted only when wallet billing is enabled.
                        </p>
                    </div>
                    {!catalog?.enabled && !loading && <p className="mx-auto mt-5 max-w-3xl rounded-xl border border-amber-200 bg-amber-50 p-4 text-center text-sm text-amber-900">Wallet billing is currently disabled; displayed service rates will not be charged until it is enabled.</p>}
                    <div className="mx-auto mt-7 max-w-4xl overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                        {loading ? (
                            <p className="p-6 text-center text-sm text-gray-500">Loading current feature rates…</p>
                        ) : error ? (
                            <p className="p-6 text-center text-sm text-gray-500">Current feature rates could not be loaded.</p>
                        ) : serviceRates.length === 0 ? (
                            <p className="p-6 text-center text-sm text-gray-500">No globally enabled feature rates are published right now.</p>
                        ) : (
                            <dl className="divide-y divide-gray-100">
                                {serviceRates.map((rate) => (
                                    <div key={`${rate.serviceKey}:${rate.dimension}`} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                                        <div>
                                            <dt className="font-medium text-gray-900">{rate.name}</dt>
                                            <dd className="mt-1 text-xs text-gray-500">
                                                {rate.dimension ? `Rate dimension: ${rate.dimension} · ` : ''}
                                                {unitLabels[rate.unit] || `per ${rate.unit}`}
                                            </dd>
                                        </div>
                                        <dd className="shrink-0 font-semibold text-regx-orange">{formatRp(rate.rpCost)}</dd>
                                    </div>
                                ))}
                            </dl>
                        )}
                    </div>
                </section>

                {loading ? (
                    <div className="flex min-h-64 items-center justify-center">
                        <Spinner size="lg" />
                    </div>
                ) : error ? (
                    <div className="mx-auto mt-12 max-w-xl rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
                        <p className="text-sm text-red-800">{error}</p>
                        <Button
                            className="mt-4"
                            variant="light"
                            onClick={() => {
                                setLoading(true);
                                setError('');
                                setRetry((value) => value + 1);
                            }}
                        >
                            Try again
                        </Button>
                    </div>
                ) : !catalog?.enabled ? (
                    <div className="mx-auto mt-12 max-w-xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-900">
                        RP recharges are temporarily unavailable.
                    </div>
                ) : plans.length === 0 && bundles.length === 0 ? (
                    <div className="mx-auto mt-12 max-w-xl rounded-2xl border border-gray-200 bg-white p-6 text-center text-sm text-gray-600">
                        RP recharge options are not available yet. Please check back later.
                    </div>
                ) : (
                    <>
                        {plans.length > 0 && <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                            {plans.map((plan) => (
                                <article key={plan.id} className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                                    <div className="flex items-center gap-2 text-sm font-semibold text-gray-600">
                                        <Coins className="h-4 w-4 text-regx-orange" />
                                        RP recharge option
                                    </div>
                                    <p className="mt-5 text-sm text-gray-500">Minimum recharge</p>
                                    <p className="mt-1 text-2xl font-bold text-gray-900">{formatInr(plan.minimumAmount)}</p>
                                    <div className="mt-5 rounded-xl bg-orange-50 p-4">
                                        <p className="text-sm text-gray-600">RP at the minimum recharge</p>
                                        <p className="mt-1 text-2xl font-bold text-regx-orange">{formatRp(plan.rpCredited)}</p>
                                        <p className="mt-1 text-xs text-gray-600">
                                            {plan.rpMultiplier} RP per ₹1 paid
                                        </p>
                                    </div>
                                    <div className="mt-4 flex items-center gap-2 text-sm text-gray-600">
                                        <Clock3 className="h-4 w-4 shrink-0 text-gray-400" />
                                        {plan.expiryDays ? `Valid for ${plan.expiryDays} days` : 'No expiry'}
                                    </div>
                                </article>
                            ))}
                        </div>}

                        {plans.length > 0 && <p className="mx-auto mt-6 max-w-3xl text-center text-sm leading-6 text-gray-500">
                            The selected RP rate applies to the actual recharge amount. Credit validity depends on the option chosen.
                        </p>}

                        {bundles.length > 0 && <section className="mt-12" aria-labelledby="bundle-pricing-heading">
                            <div className="mx-auto max-w-3xl text-center">
                                <p className="text-xs font-bold uppercase tracking-[0.18em] text-regx-orange">Restricted RP</p>
                                <h2 id="bundle-pricing-heading" className="mt-2 font-display text-3xl font-bold tracking-tight text-gray-900">Service bundles</h2>
                                <p className="mt-3 text-sm leading-6 text-gray-600">Choose an amount within the wallet limits. Bundle RP is calculated at the listed rate and can only be used for included services.</p>
                            </div>
                            <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                {bundles.map((bundle) => {
                                    const variableAmount = Boolean(bundle.variableAmount);
                                    const minAmount = Number(bundle.minPurchaseAmount);
                                    const maxAmount = Number(bundle.maxPurchaseAmount);
                                    const multiplier = Number(bundle.rpMultiplier);

                                    return <article key={bundle.id} className="rounded-2xl border border-indigo-100 bg-white p-6 shadow-sm">
                                        <h3 className="text-lg font-semibold text-gray-900">{bundle.name}</h3>
                                        <p className="mt-3 text-sm text-gray-600">
                                            {variableAmount
                                                ? `${formatInr(minAmount)}–${formatInr(maxAmount)} · ${multiplier} RP per ₹1`
                                                : `${formatInr(bundle.purchaseAmount)} · ${formatRp(bundle.rpCredited)}`}
                                        </p>
                                        {variableAmount && <p className="mt-1 text-sm font-semibold text-regx-orange">
                                            {formatRp(minAmount * multiplier)}–{formatRp(maxAmount * multiplier)} restricted RP
                                        </p>}
                                        <p className="mt-4 text-xs text-gray-500">
                                            {bundle.expiryDays ? `Valid for ${bundle.expiryDays} days` : 'No expiry'}
                                        </p>
                                        <ul className="mt-4 space-y-2 border-t border-gray-100 pt-4 text-sm text-gray-700">
                                            {(bundle.eligibleServices || []).map((item) => (
                                                <li key={`${item.serviceKey}:${item.dimension}`}>
                                                    {serviceName(item.serviceKey, serviceRates)}{item.dimension ? ` (${item.dimension})` : ''}
                                                </li>
                                            ))}
                                        </ul>
                                    </article>;
                                })}
                            </div>
                        </section>}
                    </>
                )}

                <section className="mx-auto mt-12 flex max-w-3xl flex-col items-center justify-between gap-5 rounded-2xl border border-orange-100 bg-orange-50/70 p-6 text-center sm:flex-row sm:text-left">
                    <div>
                        <h2 className="font-semibold text-gray-900">Ready to add RP to your wallet?</h2>
                        <p className="mt-1 text-sm text-gray-600">Sign in to choose an amount and complete a secure recharge.</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap justify-center gap-3">
                        <Link to="/login">
                            <Button variant="light">Sign in</Button>
                        </Link>
                        <Link to="/signup">
                            <Button>Get started <ArrowRight className="ml-2 h-4 w-4" /></Button>
                        </Link>
                    </div>
                </section>
            </div>
        </div>
    );
};

export default Pricing;
