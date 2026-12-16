import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, IdCard, Network, Radio, Trophy } from 'lucide-react';

const services = [
    [IdCard, 'Athlete and club portals', 'Let athletes register once, manage their profiles and enter events throughout the season.'],
    [Network, 'Tournament management', 'Build draws around your sport’s rules, schedule matches and assign officials to tables or courts.'],
    [Radio, 'Live scoring and results', 'Give referees a scoring screen and publish results to venue displays and fans’ phones.'],
];

const projects = [
    ['FFFI', 'Sports organisation', 'Custom software development for FFFI.'],
    ['UPAWA', 'Arm wrestling', 'A federation platform for participant engagement and event management.'],
    ['Pro Panja League', 'National league', 'Athlete registration for arm wrestling events across India.'],
];

export default function CustomSportsApps() {
    return (
        <div className="mx-auto max-w-6xl space-y-9 pb-6">
            <section className="grid items-center gap-8 overflow-hidden rounded-2xl bg-[#18181b] p-6 text-white sm:p-10 xl:grid-cols-[3fr_2fr]">
                <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-orange-300">Custom sports apps</p>
                    <h1 className="mt-3 max-w-xl font-display text-3xl font-bold tracking-tight sm:text-4xl">
                        Software built for your sport and your events
                    </h1>
                    <p className="mt-4 max-w-xl leading-7 text-gray-300">
                        We build web and mobile applications for federations, leagues and organisers. Tell us how athletes qualify, how you run competitions and what fans need on match day.
                    </p>
                    <Link to="/contact" className="mt-6 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-3 text-sm font-semibold text-gray-900 hover:bg-orange-50">
                        Discuss your project <ArrowUpRight className="size-4" />
                    </Link>
                </div>
                <figure className="rounded-xl border border-white/15 bg-white/5 p-5">
                    <figcaption className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-orange-300">
                        <Trophy className="size-4" /> Sample match screen
                    </figcaption>
                    <div className="my-4 flex justify-between border-y border-white/10 py-3 text-sm text-gray-300">
                        <span>Men’s singles</span><span>Final · Court 1</span>
                    </div>
                    {['A. Sharma', 'R. Patel'].map((name, i) => (
                        <div key={name} className="mt-2 flex items-center justify-between gap-2 font-semibold">
                            <span>{name}</span>
                            <span className="flex gap-2 text-xl tabular-nums">
                                <span className="grid size-11 place-items-center rounded-lg bg-white/10">{i ? 17 : 21}</span>
                                <span className="grid size-11 place-items-center rounded-lg bg-orange-400 text-gray-950">{i ? 16 : 14}</span>
                            </span>
                        </div>
                    ))}
                </figure>
            </section>
            <section>
                <h2 className="font-display text-2xl font-bold text-gray-900">Our work in sports</h2>
                <div className="mt-4 divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white px-5">
                    {projects.map(([name, type, description]) => (
                        <article key={name} className="grid gap-2 py-5 sm:grid-cols-[1fr_2fr] sm:items-center">
                            <div>
                                <h3 className="font-bold text-gray-900">{name}</h3>
                                <p className="text-xs text-gray-500">{type}</p>
                            </div>
                            <p className="text-sm leading-6 text-gray-600">{description}</p>
                        </article>
                    ))}
                </div>
            </section>
            <section>
                <h2 className="font-display text-2xl font-bold text-gray-900">What we can build for you</h2>
                <div className="mt-4 grid gap-4 md:grid-cols-3">
                    {services.map(([Icon, title, description]) => (
                        <article key={title} className="rounded-2xl border border-gray-200 bg-white p-5">
                            <Icon className="mb-4 size-6 text-regx-orange" />
                            <h3 className="font-semibold text-gray-900">{title}</h3>
                            <p className="mt-2 text-sm leading-6 text-gray-600">{description}</p>
                        </article>
                    ))}
                </div>
            </section>
        </div>
    );
}
