import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import api from '../services/api';

/**
 * Banners, popups and announcement strips an admin sets up in the Tenext panel.
 *
 * Nothing here may get in the way of the page: if the request fails, or there
 * is nothing to show, the component renders nothing.
 */

const SCREENS = {
    home: '/dashboard',
    events: '/dashboard/my-events',
    registrations: '/events/registrations',
    forms: '/dashboard/forms',
    notifications: '/dashboard/notifications',
    profile: '/dashboard/profile',
};

const linkFor = (link) => {
    if (!link) return null;
    if (link.type === 'screen') return SCREENS[link.target] ? { to: SCREENS[link.target] } : null;
    if (link.type === 'event') return { to: `/event/${encodeURIComponent(link.target)}` };
    // The server only stores https links; this is a second check.
    if (link.type === 'url' && /^https:\/\//i.test(link.target)) return { href: link.target };
    return null;
};

const remembered = () => {
    try { return JSON.parse(localStorage.getItem('regx_promos') || '{}'); } catch { return {}; }
};
const remember = (id) => {
    try { localStorage.setItem('regx_promos', JSON.stringify({ ...remembered(), [id]: Date.now() })); } catch { /* storage unavailable */ }
};
const today = () => new Date().toDateString();

/** Whether this one has already been closed or shown too recently to show again. */
const hidden = (item) => {
    const at = remembered()[item.id];
    if (!at) return false;
    if (item.kind === 'popup') {
        if (item.frequency === 'once') return true;
        if (item.frequency === 'daily') return new Date(at).toDateString() === today();
        return false;
    }
    // A closed banner or strip stays closed for a day.
    return item.dismissible && new Date(at).toDateString() === today();
};

const count = (id, type) => {
    api.post(`/app/promotions/${id}/event`, { type }).catch(() => {});
};

const Action = ({ item, className, children, onClick }) => {
    const target = linkFor(item.link);
    const click = () => { count(item.id, 'click'); onClick?.(); };
    if (!target) return <div className={className}>{children}</div>;
    if (target.to) return <Link to={target.to} onClick={click} className={className}>{children}</Link>;
    return <a href={target.href} target="_blank" rel="noopener noreferrer" onClick={click} className={className}>{children}</a>;
};

export default function Promotions({ placement }) {
    const [items, setItems] = useState([]);
    const [closed, setClosed] = useState({});

    useEffect(() => {
        let alive = true;
        api.get('/app/promotions', { params: { platform: 'web', placement }, background: true })
            .then((result) => {
                if (!alive) return;
                const list = (result?.data?.promotions || result?.promotions || []).filter((item) => !hidden(item));
                setItems(list);
                list.forEach((item) => count(item.id, 'view'));
            })
            .catch(() => {});
        return () => { alive = false; };
    }, [placement]);

    const close = (item) => {
        remember(item.id);
        setClosed((current) => ({ ...current, [item.id]: true }));
    };

    // A popup that cannot be closed would trap the visitor, so every popup can be.
    const open = items.filter((item) => !closed[item.id]);
    const strips = open.filter((item) => item.kind === 'strip');
    const banners = open.filter((item) => item.kind === 'banner');
    const popup = open.find((item) => item.kind === 'popup');

    // Popups are remembered once shown, so they do not return on every visit.
    useEffect(() => { if (popup && popup.frequency !== 'always') remember(popup.id); }, [popup?.id]);

    if (open.length === 0) return null;

    return (
        <>
            {strips.map((item) => (
                <div key={item.id} className="relative bg-slate-900 px-10 py-2 text-center text-sm font-medium text-white">
                    <Action item={item} className="inline-flex flex-wrap items-center justify-center gap-2">
                        <span>{item.title}</span>
                        {item.link && <span className="underline">{item.link.label || 'Learn more'}</span>}
                    </Action>
                    {item.dismissible && <button type="button" aria-label="Close" onClick={() => close(item)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 hover:bg-white/10"><X size={14} /></button>}
                </div>
            ))}

            {banners.length > 0 && (
                <div className="mx-auto grid w-full max-w-6xl gap-4 px-4 py-4 sm:grid-cols-2">
                    {banners.map((item) => (
                        <div key={item.id} className="relative overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                            <Action item={item} className="block">
                                {item.imageUrl && <img src={item.imageUrl} alt="" loading="lazy" className="h-40 w-full object-cover" />}
                                <div className="p-4">
                                    <p className="font-bold text-gray-900">{item.title}</p>
                                    {item.body && <p className="mt-1 text-sm text-gray-500">{item.body}</p>}
                                    {item.link?.label && <span className="mt-3 inline-block rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-bold text-white">{item.link.label}</span>}
                                </div>
                            </Action>
                            {item.dismissible && <button type="button" aria-label="Close" onClick={() => close(item)} className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 shadow hover:bg-white"><X size={14} /></button>}
                        </div>
                    ))}
                </div>
            )}

            {popup && (
                <div className="fixed inset-0 z-[80] grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={popup.title} onClick={() => close(popup)}>
                    <div className="relative w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
                        <button type="button" aria-label="Close" onClick={() => close(popup)} className="absolute right-3 top-3 z-10 rounded-full bg-white/90 p-1.5 shadow hover:bg-white"><X size={16} /></button>
                        <Action item={popup} className="block" onClick={() => close(popup)}>
                            {popup.imageUrl && <img src={popup.imageUrl} alt="" className="max-h-56 w-full object-cover" />}
                            <div className="p-5">
                                <p className="text-lg font-black text-gray-900">{popup.title}</p>
                                {popup.body && <p className="mt-2 text-sm text-gray-600">{popup.body}</p>}
                                {popup.link && <span className="mt-4 inline-block rounded-lg bg-gray-900 px-4 py-2 text-sm font-bold text-white">{popup.link.label || 'Learn more'}</span>}
                            </div>
                        </Action>
                    </div>
                </div>
            )}
        </>
    );
}
