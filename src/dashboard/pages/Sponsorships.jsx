import React from 'react';
import { Handshake } from 'lucide-react';

export default function Sponsorships() {
    return (
        <section className="mx-auto max-w-5xl">
            <h1 className="font-display text-2xl font-bold text-gray-900">Explore Sponsorships</h1>
            <div className="relative mt-6 overflow-hidden rounded-2xl border border-orange-100 bg-gradient-to-b from-orange-50 to-white px-5 py-20 text-center sm:py-28">
                <div aria-hidden="true" className="absolute left-1/2 top-0 size-96 -translate-x-1/2 -translate-y-1/2 rounded-full border border-orange-200/60 ring-[46px] ring-orange-100/40" />
                <div className="relative mx-auto max-w-lg">
                    <Handshake className="mx-auto mb-6 size-16 rounded-2xl bg-white p-3.5 text-regx-orange shadow-sm" />
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">Coming soon</span>
                    <h2 className="mt-5 font-display text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">Find sponsors for your event</h2>
                    <p className="mt-4 leading-7 text-gray-600">
                        Soon you’ll be able to explore sponsorship opportunities that fit your sport, audience and event here in RegX.
                    </p>
                </div>
            </div>
        </section>
    );
}
