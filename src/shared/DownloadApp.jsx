import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import api from '../services/api';

const ROW = 'flex items-center gap-2.5 px-3 py-2 rounded-lg mb-2 bg-regx-orange/10 border border-regx-orange/10 text-sm font-medium text-regx-orange';

/**
 * The sidebar's Download App row. It downloads the released Android app, or the
 * newest beta while nothing is released, and says "Soon" when there is neither.
 */
export default function DownloadApp() {
    const [app, setApp] = useState(null);

    useEffect(() => {
        let alive = true;
        const find = async () => {
            const release = (await api.get('/app/config', { background: true })).data?.appRelease;
            if (release?.downloadUrl) return { badge: `v${release.latestVersion}` };
            const beta = (await api.get('/app/beta', { background: true })).data?.beta;
            return beta ? { badge: `Beta ${beta.version}` } : null;
        };
        find().then((found) => { if (alive) setApp(found); }).catch(() => {});
        return () => { alive = false; };
    }, []);

    const content = (
        <>
            <Download className="w-5 h-5 shrink-0" />
            <span className="flex-1">Download App</span>
            <span className="text-[10px] bg-regx-orange/10 px-2 py-1 rounded-md">{app ? app.badge : 'Soon'}</span>
        </>
    );

    // A fixed address that forwards to a fresh link: the file links themselves expire.
    return app
        ? <a href={`${api.defaults.baseURL}/app/download`} target="_blank" rel="noreferrer" className={`${ROW} transition-colors hover:bg-regx-orange/20`}>{content}</a>
        : <div className={ROW}>{content}</div>;
}
