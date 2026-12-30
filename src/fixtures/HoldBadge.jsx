import React from 'react';
import { Pause } from 'lucide-react';

export default function HoldBadge({ text }) {
    return (
        <div role="status" className="mx-auto flex w-fit max-w-full items-center justify-center gap-1.5 rounded-lg bg-amber-300 px-2.5 py-1 text-center text-sm font-bold leading-tight text-amber-950 shadow-sm">
            <Pause aria-hidden="true" className="size-4 shrink-0 fill-current motion-safe:animate-pulse" />
            <span className="min-w-0 [overflow-wrap:anywhere]">{text || 'Hold'}</span>
        </div>
    );
}

export function HoldDisplay({ text }) {
    return (
        <div role="status" className="flex w-full flex-col items-center justify-center gap-4 p-3 text-center text-amber-300">
            <span className="relative grid size-[clamp(2rem,20cqw,4rem)] place-items-center rounded-full bg-amber-300/15">
                <span className="absolute inset-1 rounded-full border border-current motion-safe:animate-ping" />
                <Pause aria-hidden="true" className="size-1/2 fill-current motion-safe:animate-pulse" />
            </span>
            <span className="max-w-full text-[clamp(1rem,8cqw,2rem)] font-black leading-tight [overflow-wrap:anywhere]">{text || 'Hold'}</span>
        </div>
    );
}
