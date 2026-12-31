import React, { useEffect, useState } from 'react';
import { Download, FlaskConical } from 'lucide-react';
import api from '../services/api';

/**
 * Offers the newest beta build of the RegX Android app, when an admin has
 * published one. Renders nothing otherwise, or if the request fails.
 */
export default function BetaAppDownload() {
    const [beta, setBeta] = useState(null);

    useEffect(() => {
        let alive = true;
        api.get('/app/beta', { background: true })
            .then((result) => { if (alive) setBeta(result?.data?.beta || result?.beta || null); })
            .catch(() => {});
        return () => { alive = false; };
    }, []);

    if (!beta) return null;

    const mb = beta.sizeBytes ? ` · ${(beta.sizeBytes / 1048576).toFixed(1)} MB` : '';

    return (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700"><FlaskConical className="h-5 w-5" /></div>
            <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-gray-900">RegX Android app <span className="text-amber-700">beta {beta.version}</span></p>
                <p className="text-xs text-gray-500">{beta.notes || 'Try the testing version of the app and tell us what you find.'}{mb}</p>
            </div>
            <a href={beta.downloadUrl} download className="inline-flex items-center gap-2 rounded-lg bg-gray-900 px-4 py-2 text-sm font-bold text-white hover:bg-gray-800">
                <Download className="h-4 w-4" />Download beta
            </a>
        </div>
    );
}
