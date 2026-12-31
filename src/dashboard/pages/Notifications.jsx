import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowRight, Bell, Check, Clock, Trash2, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';

import {
    clearNotifications,
    fetchNotifications,
    markAllNotificationsRead,
    markNotificationRead,
    selectNotifications,
    selectNotificationsStatus,
    selectUnreadCount,
} from '../../store/slices/notificationsSlice';
import { encodeId } from '../../shared/utils/ids';
import { notificationLink, timeAgo } from '../notifications';

/** The server sends the newest fifty, so a full list may not be all of them. */
const LIST_LIMIT = 50;

const plainButton = 'inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50';

const Notifications = () => {
    const dispatch = useDispatch();
    const navigate = useNavigate();

    const notifications = useSelector(selectNotifications);
    const unread = useSelector(selectUnreadCount);
    const status = useSelector(selectNotificationsStatus);

    const [activeTab, setActiveTab] = useState('all'); // 'all' | 'unread'

    const loading = status === 'idle' || (status === 'loading' && notifications.length === 0);

    const load = useCallback(() => {
        dispatch(fetchNotifications())
            .unwrap()
            .catch((message) => toast.error(message || 'Could not load notifications'));
    }, [dispatch]);

    useEffect(load, [load]);

    const run = (action, done) =>
        dispatch(action)
            .unwrap()
            .then(() => done && toast.success(done))
            .catch((message) => toast.error(message || 'Something went wrong'));

    const handleClearAll = () => {
        if (!window.confirm('Clear all notifications? This cannot be undone.')) return;

        run(clearNotifications(), 'Notifications cleared');
    };

    const open = (notification) => {
        if (!notification.read_at) dispatch(markNotificationRead(notification.id));

        const link = notificationLink(notification, encodeId);

        if (link) navigate(link);
    };

    const filtered = notifications.filter((n) => activeTab === 'all' || !n.read_at);
    const tabs = [
        ['all', 'All notifications', notifications.length >= LIST_LIMIT ? `${LIST_LIMIT}+` : notifications.length],
        ['unread', 'Unread', unread],
    ];

    return (
        <div data-white-page className="mx-auto max-w-8xl pb-16">
            <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-regx-orange/10 text-regx-orange">
                    <Bell className="h-5 w-5" />
                </span>
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">Notifications</h1>
                    <p className="text-sm text-gray-500">New registrations and activity across your events.</p>
                </div>
            </div>

            <div className="mb-4 mt-6 flex flex-col-reverse gap-3 border-b border-gray-200 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex gap-6" role="tablist" aria-label="Filter notifications">
                    {tabs.map(([key, label, total]) => (
                        <button
                            key={key}
                            type="button"
                            role="tab"
                            aria-selected={activeTab === key}
                            onClick={() => setActiveTab(key)}
                            className={`-mb-px whitespace-nowrap border-b-2 pb-3 text-sm font-medium transition-colors ${
                                activeTab === key ? 'border-regx-orange text-regx-orange' : 'border-transparent text-gray-500 hover:text-gray-900'
                            }`}
                        >
                            {label} {!loading && <span className="tabular-nums">({total})</span>}
                        </button>
                    ))}
                </div>

                <div className="flex gap-2 sm:pb-2.5">
                    <button
                        type="button"
                        onClick={() => run(markAllNotificationsRead(), 'All notifications marked as read')}
                        disabled={unread === 0}
                        className={`${plainButton} px-3`}
                    >
                        <Check className="h-4 w-4" /> Mark all as read
                    </button>
                    <button
                        type="button"
                        onClick={handleClearAll}
                        disabled={notifications.length === 0}
                        className={`${plainButton} w-9 hover:text-red-600`}
                        title="Clear all"
                        aria-label="Clear all notifications"
                    >
                        <Trash2 className="h-4 w-4" />
                    </button>
                </div>
            </div>

            {loading ? (
                <div className="space-y-2" role="status" aria-label="Loading notifications">
                    {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="flex animate-pulse items-center gap-4 rounded-lg border border-gray-200 bg-white px-4 py-3.5">
                            <div className="h-9 w-9 shrink-0 rounded-full bg-gray-100" />
                            <div className="flex-1 space-y-2">
                                <div className="h-3 w-32 rounded bg-gray-100" />
                                <div className="h-3 w-2/3 rounded bg-gray-100" />
                            </div>
                        </div>
                    ))}
                </div>
            ) : filtered.length === 0 ? (
                <div className="rounded-lg border border-gray-200 bg-white px-4 py-14 text-center">
                    {status === 'failed' && notifications.length === 0 ? (
                        <>
                            <h2 className="text-sm font-semibold text-gray-900">Notifications could not be loaded</h2>
                            <button type="button" onClick={load} className={`${plainButton} mt-3 px-3`}>Try again</button>
                        </>
                    ) : (
                        <>
                            <h2 className="text-sm font-semibold text-gray-900">
                                {notifications.length === 0 ? 'Nothing here yet' : 'No unread notifications'}
                            </h2>
                            <p className="mt-1 text-sm text-gray-500">
                                {notifications.length === 0
                                    ? 'When someone registers on one of your forms, it shows up here.'
                                    : 'You have read everything.'}
                            </p>
                        </>
                    )}
                </div>
            ) : (
                <ul className="space-y-2">
                    {filtered.map((notification) => {
                        const isRead = !!notification.read_at;
                        const link = notificationLink(notification, encodeId);
                        const Icon = notification.type === 'registration' ? UserPlus : Bell;

                        return (
                            <li
                                key={notification.id}
                                className="flex flex-col gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3.5 transition-colors hover:border-gray-300 md:flex-row md:items-center md:gap-5"
                            >
                                <div className="flex min-w-0 flex-1 items-start gap-3.5">
                                    <span className={`relative grid h-9 w-9 shrink-0 place-items-center rounded-full ${isRead ? 'bg-gray-100 text-gray-500' : 'bg-regx-orange/10 text-regx-orange'}`}>
                                        <Icon className="h-4 w-4" />
                                        {!isRead && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-regx-orange" />}
                                    </span>

                                    <div className="min-w-0">
                                        <h2 className={`text-sm ${isRead ? 'font-medium text-gray-700' : 'font-semibold text-gray-900'}`}>
                                            {notification.title}
                                            {!isRead && <span className="sr-only"> (unread)</span>}
                                        </h2>
                                        <p className="mt-0.5 break-words text-sm text-gray-600">{notification.message}</p>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                                    <span className="flex items-center gap-1.5 whitespace-nowrap text-xs text-gray-500 md:w-32 md:self-stretch md:border-l md:border-gray-200 md:py-2 md:pl-5">
                                        <Clock className="h-3.5 w-3.5" />
                                        {timeAgo(notification.created_at)}
                                    </span>

                                    <div className="ml-auto flex items-center justify-end gap-2 md:w-52">
                                        {!isRead && (
                                            <button
                                                type="button"
                                                onClick={() => run(markNotificationRead(notification.id))}
                                                className="grid h-8 w-8 place-items-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
                                                title="Mark as read"
                                                aria-label={`Mark as read: ${notification.message}`}
                                            >
                                                <Check className="h-4 w-4" />
                                            </button>
                                        )}
                                        {link && (
                                            <button
                                                type="button"
                                                onClick={() => open(notification)}
                                                className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg bg-regx-orange/10 px-3 text-xs font-semibold text-regx-orange transition-colors hover:bg-regx-orange/20"
                                            >
                                                View registrations <ArrowRight className="h-3.5 w-3.5" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
};

export default Notifications;
