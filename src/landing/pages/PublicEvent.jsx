import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowRight, Building2, Calendar, CalendarX, Mail, MapPin, MessageCircle, Navigation, Phone } from 'lucide-react';
import api from '../../services/api';
import Spinner from '../../shared/components/Spinner';
import EventLocationMap from '../../dashboard/components/EventLocationMap';
import { formatDateTime, parseServerDate } from '../../shared/utils/dates';
import { parseLatLng } from '../../shared/utils/mapLink';
import { encodeId, useRouteIds } from '../../shared/utils/ids';

const longDate = (value) => {
    const date = parseServerDate(value);

    return date
        ? date.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
        : null;
};

/** wa.me needs a country code; organisers type a plain ten-digit Indian number. */
const whatsappUrl = (number) => {
    const digits = number.replace(/\D/g, '');

    return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`;
};

const joined = (...parts) => parts.map((part) => (part ?? '').trim()).filter(Boolean).join(', ');

const Card = ({ title, children }) => (
    <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
        <h2 className="font-display font-bold text-lg text-gray-900 mb-4">{title}</h2>
        {children}
    </section>
);

const ContactLink = ({ icon: Icon, href, children }) => (
    <a
        href={href}
        {...(href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
        className="flex items-center gap-2.5 py-1.5 text-sm text-gray-600 hover:text-regx-orange transition-colors break-all"
    >
        <Icon className="w-4 h-4 text-gray-400 shrink-0" />
        {children}
    </a>
);

const FormCard = ({ form }) => {
    const note = form.open
        ? form.closes_at && `Closes ${formatDateTime(form.closes_at)}`
        : form.closed_reason;

    return (
        <li className="rounded-2xl border border-gray-200 p-5 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-gray-900 break-words">{form.name}</h3>
                {form.description && (
                    <p className="text-sm text-gray-500 mt-1 whitespace-pre-wrap break-words">{form.description}</p>
                )}
                {note && <p className={`text-xs mt-2 ${form.open ? 'text-gray-500' : 'font-semibold text-red-600'}`}>{note}</p>}
            </div>
            <Link
                to={form.public_url}
                className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                    form.open
                        ? 'bg-regx-orange text-white hover:bg-orange-600'
                        : 'border border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
            >
                {form.open ? 'Register' : 'View form'} <ArrowRight className="w-4 h-4" />
            </Link>
        </li>
    );
};

const Message = ({ title, children }) => (
    <div className="min-h-screen bg-[#Fbfaf8] pt-40 pb-24 px-4 text-center">
        <Helmet>
            <title>{`${title} | RegX`}</title>
            <meta name="robots" content="noindex" />
        </Helmet>
        <CalendarX className="w-12 h-12 text-gray-300 mx-auto mb-4" />
        <h1 className="font-display text-2xl font-bold text-gray-900 mb-2">{title}</h1>
        {children}
    </div>
);

/**
 * An event as anybody may see it, with the forms to register for it.
 *
 * Only events the organiser put in public Discover have this page; the API
 * answers "not found" for the rest.
 */
const EventPage = () => {
    const { id } = useRouteIds();
    const [attempt, setAttempt] = useState(0);
    const [loaded, setLoaded] = useState({ key: null, data: null, missing: false });
    const key = `${id}:${attempt}`;

    useEffect(() => {
        let current = true;

        api.get(`/public/events/${encodeURIComponent(id)}`)
            .then((response) => current && setLoaded({ key, data: response.data, missing: false }))
            .catch((error) => current && setLoaded({ key, data: null, missing: error.response?.status === 404 }));

        return () => {
            current = false;
        };
    }, [id, key]);

    const event = loaded.data?.event;
    const position = useMemo(() => parseLatLng(event?.map_link), [event?.map_link]);

    if (loaded.key !== key) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#Fbfaf8]">
                <Spinner size="lg" />
            </div>
        );
    }

    if (loaded.missing) {
        return (
            <Message title="Event not found">
                <p className="text-gray-500">This event does not exist, or is no longer public.</p>
            </Message>
        );
    }

    if (!event) {
        return (
            <Message title="Could not load this event">
                <button type="button" onClick={() => setAttempt((n) => n + 1)} className="text-regx-orange font-semibold hover:underline">
                    Try again
                </button>
            </Message>
        );
    }

    const forms = loaded.data.forms;
    const contact = event.contact;
    const date = longDate(event.date);
    const place = joined(event.venue, event.state);
    const address = joined(event.address, event.state, event.pincode);
    const hasContact = Boolean(contact.email || contact.phone || contact.whatsapp);
    const summary = event.short_description || [event.name, date, place].filter(Boolean).join(' · ');
    const url = `${window.location.origin}/event/${encodeId(event.id)}`;

    return (
        <div className="min-h-screen bg-[#Fbfaf8] pt-28 sm:pt-32 pb-24">
            <Helmet>
                <title>{`${event.name.trim()} | RegX`}</title>
                <meta name="description" content={summary} />
                <link rel="canonical" href={url} />
                <meta property="og:title" content={event.name.trim()} />
                <meta property="og:description" content={summary} />
                <meta property="og:url" content={url} />
            </Helmet>

            <div className="max-w-6xl mx-auto px-4">
                <header className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                    {event.banner_url && (
                        <img src={event.banner_url} alt="" className="w-full max-h-[420px] object-contain bg-gray-100" />
                    )}
                    <div className="p-6 md:p-8 flex flex-col sm:flex-row gap-5">
                        {event.logo_url && (
                            <img
                                src={event.logo_url}
                                alt=""
                                className="w-20 h-20 rounded-2xl border border-gray-200 bg-white object-contain shrink-0"
                            />
                        )}
                        <div className="min-w-0">
                            <p className="text-regx-orange text-xs font-bold tracking-wide mb-2">
                                {[event.type, event.subtype].filter(Boolean).join(' · ') || 'Event'}
                            </p>
                            <h1 className="font-display text-3xl md:text-4xl font-bold text-gray-900 tracking-tight break-words">
                                {event.name}
                            </h1>
                            {event.short_description && <p className="text-gray-500 mt-2">{event.short_description}</p>}
                            <div className="flex flex-wrap gap-x-6 gap-y-2 mt-4 text-sm font-medium text-gray-700">
                                {date && (
                                    <span className="flex items-center gap-2">
                                        <Calendar className="w-4 h-4 text-regx-orange shrink-0" /> {date}
                                    </span>
                                )}
                                {place && (
                                    <span className="flex items-center gap-2">
                                        <MapPin className="w-4 h-4 text-regx-orange shrink-0" /> {place}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                </header>

                <div className="grid lg:grid-cols-3 gap-6 mt-6 items-start">
                    <div className="lg:col-span-2 space-y-6">
                        <Card title="Registration">
                            {forms.length > 0 ? (
                                <ul className="space-y-3">
                                    {forms.map((form) => <FormCard key={form.id} form={form} />)}
                                </ul>
                            ) : (
                                <p className="text-sm text-gray-500">There is no registration form for this event yet.</p>
                            )}
                        </Card>

                        {event.description && (
                            <Card title="About this event">
                                <p className="text-gray-600 leading-relaxed whitespace-pre-wrap break-words">{event.description}</p>
                            </Card>
                        )}
                    </div>

                    <div className="space-y-6">
                        {(event.venue || address || event.map_link) && (
                            <Card title="Venue">
                                {event.venue && <p className="font-semibold text-gray-900 text-sm">{event.venue}</p>}
                                {address && <p className="text-sm text-gray-500 mt-1">{address}</p>}
                                {position && (
                                    <div className="mt-4 relative z-0">
                                        <EventLocationMap position={position} />
                                    </div>
                                )}
                                {event.map_link && (
                                    <a
                                        href={event.map_link}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-2 mt-4 text-sm font-semibold text-regx-orange hover:underline"
                                    >
                                        <Navigation className="w-4 h-4" /> Get directions
                                    </a>
                                )}
                            </Card>
                        )}

                        {(event.organizer_name || event.organization_name || hasContact) && (
                            <Card title="Organiser">
                                {event.organizer_name && <p className="font-semibold text-gray-900 text-sm">{event.organizer_name}</p>}
                                {event.organization_name && (
                                    <p className="flex items-center gap-2.5 text-sm text-gray-600 mt-1.5">
                                        <Building2 className="w-4 h-4 text-gray-400 shrink-0" />
                                        {[event.organization_relation_label, event.organization_name].filter(Boolean).join(' ')}
                                    </p>
                                )}
                                {hasContact && (
                                    <div className="mt-3 pt-3 border-t border-gray-100">
                                        {contact.phone && <ContactLink icon={Phone} href={`tel:${contact.phone}`}>{contact.phone}</ContactLink>}
                                        {contact.whatsapp && (
                                            <ContactLink icon={MessageCircle} href={whatsappUrl(contact.whatsapp)}>
                                                {contact.whatsapp} on WhatsApp
                                            </ContactLink>
                                        )}
                                        {contact.email && <ContactLink icon={Mail} href={`mailto:${contact.email}`}>{contact.email}</ContactLink>}
                                    </div>
                                )}
                            </Card>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

/** A plain number in the address is swapped for the event's code before anything shows. */
const PublicEvent = () => {
    const { id } = useParams();

    return /^\d+$/.test(id) ? <Navigate to={`/event/${encodeId(id)}`} replace /> : <EventPage />;
};

export default PublicEvent;
