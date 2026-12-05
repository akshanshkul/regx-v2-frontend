import React from 'react';
import { Link } from 'react-router-dom';
import {
    ArrowLeft,
    ArrowRight,
    Camera,
    ExternalLink,
    Globe2,
    MapPin,
    PackageCheck,
    Palette,
    Shirt,
    Sparkles,
    Trophy,
    Truck,
} from 'lucide-react';

const apparel = [
    { name: 'T-shirts & team jerseys', description: 'Match-day kits made for your team colours.' },
    { name: 'Lowers & shorts', description: 'Comfortable options for training and competition.' },
    { name: 'Sweatshirts & hoodies', description: 'Layer up before, during and after the game.' },
    { name: 'Headbands & accessories', description: 'Finish the kit with practical team essentials.' },
    { name: 'Sports jackets', description: 'A coordinated look for the whole squad.' },
];

const sports = ['Cricket', 'Arm wrestling', 'American football', 'Kabaddi'];

const TeamKitsComingSoon = () => (
    <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
            <div>
                <p className="text-sm font-semibold uppercase tracking-[0.16em] text-regx-orange">Winnerz Bracket · Sportswear</p>
                <h1 className="mt-1 text-3xl font-bold tracking-tight text-gray-900">Team Kits</h1>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-sm font-semibold text-amber-800">
                <Sparkles className="h-4 w-4" />
                Coming soon
            </span>
        </header>

        <section className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-orange-950 px-6 py-10 text-white shadow-lg sm:px-10 lg:px-12 lg:py-14">
            <div aria-hidden="true" className="absolute -right-20 -top-24 -z-10 h-80 w-80 rounded-full bg-regx-orange/20 blur-3xl" />
            <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_0.8fr]">
                <div>
                    <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-orange-100">
                        <Trophy className="h-4 w-4" />
                        Tournament-ready teamwear
                    </span>
                    <h2 className="mt-5 max-w-2xl text-3xl font-bold leading-tight sm:text-4xl lg:text-5xl">
                        Your team. Your colours. Your kit.
                    </h2>
                    <p className="mt-4 max-w-2xl text-base leading-7 text-slate-300 sm:text-lg">
                        A complete sports apparel builder is on the way. Create a coordinated look for your team,
                        personalize the details, and get ready for your next tournament.
                    </p>
                    <div className="mt-7 flex flex-wrap gap-3">
                        <div className="rounded-xl border border-white/10 bg-white/10 px-4 py-3">
                            <p className="text-2xl font-bold text-white">2,000+</p>
                            <p className="mt-0.5 text-xs text-slate-300">apparel options</p>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-white/10 px-4 py-3">
                            <p className="text-lg font-bold text-white">India & beyond</p>
                            <p className="mt-0.5 text-xs text-slate-300">team orders supported</p>
                        </div>
                    </div>
                    <a
                        href="https://www.instagram.com/official_winnerz_bracket/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-5 inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/15"
                    >
                        <Camera className="h-4 w-4" />
                        Follow Winnerz Bracket
                        <ExternalLink className="h-3.5 w-3.5 text-slate-300" />
                    </a>
                </div>

                <div className="mx-auto w-full max-w-sm">
                    <div className="relative rounded-3xl border border-white/15 bg-white/[0.08] p-5 shadow-2xl backdrop-blur-sm">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-orange-200">Kit preview</span>
                            <span className="rounded-full bg-emerald-400/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200">Customizable</span>
                        </div>
                        <div className="mt-5 flex min-h-48 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-400 to-orange-600">
                            <div className="relative grid h-36 w-36 place-items-center rounded-[2rem] border border-white/30 bg-white/15 shadow-inner">
                                <Shirt className="h-24 w-24 text-white drop-shadow-md" strokeWidth={1.3} />
                                <span className="absolute bottom-5 rounded bg-slate-950/75 px-2 py-0.5 text-[10px] font-bold tracking-widest text-white">YOUR TEAM</span>
                            </div>
                        </div>
                        <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-950/50 px-4 py-3">
                            <div>
                                <p className="text-sm font-semibold text-white">Build a kit together</p>
                                <p className="mt-0.5 text-xs text-slate-400">Colours · names · numbers</p>
                            </div>
                            <Palette className="h-5 w-5 text-orange-300" />
                        </div>
                    </div>
                    <p className="mt-3 text-center text-xs text-slate-400">A preview of what your team can create.</p>
                </div>
            </div>
        </section>

        <section className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
                <div className="flex items-start gap-4">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-orange-50 text-regx-orange">
                        <Shirt className="h-5 w-5" />
                    </span>
                    <div>
                        <h3 className="text-xl font-bold text-gray-900">A complete kit for every player</h3>
                        <p className="mt-1 text-sm leading-6 text-gray-500">
                            Explore 2,000+ apparel options, from match-day clothing to training layers and accessories.
                        </p>
                    </div>
                </div>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                    {apparel.map((item) => (
                        <div key={item.name} className="rounded-xl border border-gray-100 bg-gray-50/70 p-4">
                            <h4 className="text-sm font-semibold text-gray-900">{item.name}</h4>
                            <p className="mt-1 text-xs leading-5 text-gray-500">{item.description}</p>
                        </div>
                    ))}
                </div>
            </div>

            <div className="space-y-5">
                <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-7">
                    <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                            <Trophy className="h-5 w-5" />
                        </span>
                        <h3 className="text-lg font-bold text-gray-900">Made for your sport</h3>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-gray-500">
                        Teamwear for tournaments, clubs and squads across different sports.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                        {sports.map((sport) => (
                            <span key={sport} className="rounded-full bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-700">
                                {sport}
                            </span>
                        ))}
                        <span className="rounded-full bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-700">And more</span>
                    </div>
                </div>

                <div className="rounded-2xl border border-orange-100 bg-orange-50/70 p-6 sm:p-7">
                    <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-regx-orange shadow-sm">
                            <Truck className="h-5 w-5" />
                        </span>
                        <h3 className="text-lg font-bold text-gray-900">Delivery wherever you play</h3>
                    </div>
                    <div className="mt-4 space-y-3 text-sm text-gray-600">
                        <p className="flex items-start gap-2.5">
                            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-regx-orange" />
                            Delivery available all across India.
                        </p>
                        <p className="flex items-start gap-2.5">
                            <Globe2 className="mt-0.5 h-4 w-4 shrink-0 text-regx-orange" />
                            International team orders are supported too.
                        </p>
                        <p className="flex items-start gap-2.5">
                            <PackageCheck className="mt-0.5 h-4 w-4 shrink-0 text-regx-orange" />
                            Designed for teams ordering together.
                        </p>
                    </div>
                </div>
            </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-gray-200 pt-5">
            <p className="text-sm text-gray-500">We’re building a better way to kit out your whole team.</p>
            <Link to="/dashboard" className="inline-flex items-center gap-2 text-sm font-semibold text-regx-orange hover:text-orange-700">
                <ArrowLeft className="h-4 w-4" />
                Back to dashboard
                <ArrowRight className="h-4 w-4" />
            </Link>
        </footer>
    </div>
);

export default TeamKitsComingSoon;
