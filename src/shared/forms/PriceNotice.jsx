import React from 'react';
import { CalendarClock } from 'lucide-react';
import { priceNotice } from './priceDates';

/** What the fee does by date, told before anyone starts filling the form in. */
const PriceNotice = ({ schema }) => {
    const lines = priceNotice(schema);
    if (lines.length === 0) return null;

    return (
        <div className="rf-card mb-6 flex items-start gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-regx-orange" aria-hidden="true" />
            <div className="space-y-0.5 text-sm text-gray-700">
                {lines.map((line) => <p key={line}>{line}</p>)}
            </div>
        </div>
    );
};

export default PriceNotice;
