import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import '@fontsource-variable/oswald';
import '@fontsource-variable/exo-2';
import './arena.css';
import { hallMedia, logoHeights, scrollSpeeds } from './hallMedia';
import TableScreen from './TableScreen';
import { HoldDisplay } from './HoldBadge';
import ResultsScreen from './ResultsScreen';
import { CalendarDays, MapPin, UserRound, ChevronRight, Loader2, SkipForward, Trophy, WifiOff } from 'lucide-react';
import { STATUSES, accentFor, arenaHue, initials } from './boardStyle';
import api from '../services/api';
import useVisibleInterval from '../hooks/useVisibleInterval';
import { useRefreshShortcut } from './useRefreshShortcut';

/**
 * The hall screen: what is being pulled right now, in every category at once.
 *
 * Meant for a projector or a television above the tables, so it is read from a
 * distance — dark, several cards across, and nothing that needs clicking. It is
 * a public page: no sign-in, nothing an organiser would not put on a wall, and
 * it only ever reads.
 *
 * One card per category for now. When the fixture service knows which table a
 * match is on, a card becomes a table and little else changes.
 */

const REFRESH_SECONDS = 30;
const TABLE_REFRESH_SECONDS = 8;
const MIN_REFRESH_SECONDS = 1;
const MAX_REFRESH_SECONDS = 3600;

const refreshIntervalSeconds = (value, fallback) => {
    if (!/^\d+$/.test(value ?? '')) return fallback;

    const seconds = Number(value);
    if (!Number.isSafeInteger(seconds) || seconds <= 0) return fallback;

    return Math.min(MAX_REFRESH_SECONDS, Math.max(MIN_REFRESH_SECONDS, seconds));
};

const StatusPill = ({ status }) => {
    const { label, className, pulse } = STATUSES[status] ?? STATUSES.up_next;

    return (
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold tracking-wide ${className}`}>
            {pulse && <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />}
            {label}
        </span>
    );
};

/** A player's portrait spot: their photograph when there is one, otherwise their initials. */
const Portrait = ({ name, photo, size = 'sm', large = false }) => {
    // A photo that fails to load (an expired link) falls back to the initials.
    const [failed, setFailed] = React.useState(false);
    React.useEffect(() => setFailed(false), [photo]);
    return (
        <div
            className={`${large ? 'size-[clamp(3rem,min(16cqw,17dvh),12rem)] text-[clamp(0.875rem,min(4.5cqw,5dvh),3.5rem)]' : size === 'sm' ? 'w-9 h-9 text-[11px]' : 'w-12 h-12 text-sm'} rounded-lg shrink-0 grid place-items-center overflow-hidden font-bold text-white/90 bg-white/10 ring-1 ring-white/10`}
        >
            {photo && !failed
                ? <img src={photo} alt="" className="w-full h-full object-cover" onError={() => setFailed(true)} />
                : initials(name)}
        </div>
    );
};

/** "T3" — which table a match is called to. */
const TableBadge = ({ table, large = false }) =>
    table ? (
        <span
            className={`inline-flex items-center justify-center rounded-md bg-white text-black font-black tracking-wide shrink-0 ${
                large ? 'px-2 py-1 text-xs' : 'px-1.5 py-0.5 text-[10px]'
            }`}
            title={`Table ${table}`}
        >
            T{table}
        </span>
    ) : null;

/** A player's name, tagged when they reached this match on a bye, with their fouls. */
const Name = ({ player, fallback = '' }) =>
    player ? (
        <>
            {player.name}
            {player.fouls > 0 && (
                <span
                    className="ml-1.5 inline-flex items-center gap-0.5 align-middle"
                    title={`${player.fouls} foul${player.fouls === 1 ? '' : 's'}`}
                    aria-label={`${player.fouls} foul${player.fouls === 1 ? '' : 's'}`}
                >
                    {Array.from({ length: Math.min(player.fouls, 5) }, (_, i) => (
                        <span key={i} className="w-1.5 h-1.5 rounded-full bg-red-500" />
                    ))}
                </span>
            )}
            {player.bye && (
                <span
                    className="ml-1.5 inline-flex items-center gap-0.5 rounded px-1 py-px align-middle text-[9px] font-bold tracking-wide bg-white/10 text-gray-300"
                    title="Got a bye — advanced without playing the previous round"
                >
                    <SkipForward className="w-2.5 h-2.5" /> BYE
                </span>
            )}
        </>
    ) : fallback;

/** One line in a "next" list: who, from which category, which round. */
const NextLine = ({ match, accent, showCategory = true }) => {
    const [params] = useSearchParams();
    const layout = params.get('nml');
    const stacked = layout === '1';
    const card = layout === '3';

    return (
        <li data-layout={stacked ? 1 : card ? 3 : 2} className="next-match relative px-3 py-2 flex items-center gap-2.5">
            <span className={`absolute left-0 top-2 bottom-2 w-0.5 rounded-r ${accent.rail}`} />
            <div className="min-w-0 flex-1">
                {stacked ? (
                    <>
                        <p className="text-xs text-white whitespace-normal [overflow-wrap:anywhere] leading-tight"><Name player={match.player1} /></p>
                        <p className="text-xs text-gray-400 whitespace-normal [overflow-wrap:anywhere] leading-tight">
                            <span className="text-gray-600">vs</span> <Name player={match.player2} />
                        </p>
                    </>
                ) : card ? (
                    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1 text-center text-xs font-bold text-white">
                        <span className="whitespace-normal [overflow-wrap:anywhere]" title={match.player1?.name}><Name player={match.player1} /></span>
                        <span className="text-[10px] italic tracking-wide text-gray-400">VS</span>
                        <span className="whitespace-normal [overflow-wrap:anywhere]" title={match.player2?.name}><Name player={match.player2} /></span>
                    </div>
                ) : (
                    <p className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-xs font-semibold text-white leading-tight">
                        <span className="whitespace-normal [overflow-wrap:anywhere] text-left" title={match.player1?.name}><Name player={match.player1} /></span>
                        <span className="text-[10px] font-medium text-gray-400">VS</span>
                        <span className="whitespace-normal [overflow-wrap:anywhere] text-right" title={match.player2?.name}><Name player={match.player2} /></span>
                    </p>
                )}
                <p className={`text-[9px] text-gray-500 truncate ${stacked ? '' : 'mt-1 text-center'}`}>
                    {showCategory && match.category ? `${match.category.toUpperCase()} · ` : ''}
                    {match.round}
                </p>
            </div>
            {match.table ? <TableBadge table={match.table} /> : stacked && <ChevronRight className="w-4 h-4 text-gray-600 shrink-0" />}
        </li>
    );
};

/**
 * One hall table: the match being played on it, big enough to read from the
 * back, and — when each category has its own table — what follows on it.
 */
const TableCard = ({ table, accent, showNext, arena, vertical }) => {
    const match = table.match;
    const pending = match?.score1 == null || match?.score2 == null;

    return (
        <section
            style={arena ? { '--table-hue': arenaHue(table.table) } : undefined}
            data-scored={!pending}
            className={`hall-table @container min-w-0 flex-[1_1_calc((100%_+_0.75rem)/var(--columns)_-_0.75rem)] rounded-xl overflow-hidden bg-[#11151c] border ${match ? accent.border : 'border-white/5'} ${match ? accent.glow : ''} flex flex-col`}
        >
            <header className={`${match ? accent.header : 'bg-white/5'} px-3 py-2 flex items-center justify-between gap-2`}>
                <h2 className="text-white font-black tracking-widest text-[clamp(1rem,3.6cqw,2.25rem)]">TABLE {table.table}</h2>
                {table.holdText ? (
                    <span className="text-xs font-bold">PAUSED</span>
                ) : table.reconnecting ? (
                    <span className="text-xs font-bold text-amber-300">RETRYING</span>
                ) : match ? (
                    <StatusPill status="live" />
                ) : (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-bold tracking-wide bg-white/10 text-gray-400">
                        FREE
                    </span>
                )}
            </header>

            <div className="table-meta px-3 py-2 text-[clamp(0.6875rem,2.4cqw,1.375rem)] text-gray-400 flex items-center gap-2 border-b border-white/5 min-h-[2.25rem]">
                {match ? (
                    <>
                        <span className="text-gray-100 font-semibold truncate">{table.category?.toUpperCase()}</span>
                        <span className="text-gray-600">|</span>
                        <span className="shrink-0">{match.round}</span>
                    </>
                ) : (
                    <span className="truncate">
                        {table.reconnecting ? table.category : table.categories?.length
                            ? table.categories.join(' · ').toUpperCase()
                            : showNext
                              ? 'NO CATEGORY ON THIS TABLE'
                              : 'WAITING FOR THE NEXT MATCH'}
                    </span>
                )}
            </div>

            {table.holdText ? (
                <article className="col-span-2 grid grow place-items-center py-3">
                    <HoldDisplay text={table.holdText} />
                </article>
            ) : <>
            {/* Who just won here — for a few seconds after the result. */}
            {table.justWon && (
                <div className="px-3 py-1.5 flex items-center gap-2 bg-amber-400 text-gray-900 text-[11px] font-black tracking-wide min-w-0">
                    <Trophy className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">WINNER: {table.justWon.winner.toUpperCase()}</span>
                    <span className="ml-auto shrink-0 font-semibold opacity-70 truncate max-w-[45%]">def. {table.justWon.loser}</span>
                </div>
            )}

            <div className="duel relative grow min-h-[clamp(5rem,min(25cqw,22dvh),16rem)] py-3 bg-gradient-to-br from-white/[0.08] to-transparent flex items-center justify-center gap-3">
                {match ? (
                    <>
                        <Portrait name={match.player1?.name} photo={match.player1?.photo} large />
                        <span className={`text-[clamp(0.75rem,3cqw,2rem)] font-black tracking-widest ${accent.text}`}>VS</span>
                        <Portrait name={match.player2?.name} photo={match.player2?.photo} large />
                        {!vertical && (
                            <>
                                <p className="col-start-1"><span className="block"><Name player={match.player1} /></span></p>
                                <p className="col-start-3"><span className="block"><Name player={match.player2} /></span></p>
                            </>
                        )}
                    </>
                ) : (
                    <p className="text-[11px] text-gray-600 tracking-widest">{table.reconnecting ? 'RECONNECTING' : 'TABLE FREE'}</p>
                )}
                {match && <span className={`absolute bottom-0 left-0 right-0 h-0.5 ${accent.rail}`} />}
            </div>

            {(!pending || (vertical && match)) && (
                <div className="match-score px-2.5 py-3 grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 min-h-[4.5rem]">
                    {vertical && <p className="min-w-0 text-white font-bold text-[clamp(0.875rem,3.5cqw,2.75rem)] leading-snug break-words">{arena && match && <UserRound />}<Name player={match?.player1} fallback="—" /></p>}
                    {!pending ? (
                        <div className="flex items-center gap-1 shrink-0">
                            <span className={`size-[clamp(2rem,7cqw,5rem)] grid place-items-center rounded-md text-[clamp(1.125rem,4cqw,3rem)] font-black ${accent.score} text-white`}>
                                {match.score1}
                            </span>
                            <span className={`size-[clamp(2rem,7cqw,5rem)] grid place-items-center rounded-md text-[clamp(1.125rem,4cqw,3rem)] font-black bg-white/10 text-white`}>
                                {match.score2}
                            </span>
                        </div>
                    ) : <div />}
                    {vertical && <p className="min-w-0 text-right text-white font-bold text-[clamp(0.875rem,3.5cqw,2.75rem)] leading-snug break-words">{arena && match && <UserRound />}<Name player={match?.player2} fallback="—" /></p>}
                </div>
            )}

            {showNext && (
                <div className="table-queue border-t border-white/5 mt-auto">
                    <p className="px-3 pt-2 text-[10px] font-bold tracking-wide text-gray-500">NEXT ON TABLE {table.table}</p>
                    {table.next?.length ? (
                        <ul className="divide-y divide-white/5">
                            {table.next.map((m) => (
                                <NextLine key={`${m.category}-${m.id}`} match={m} accent={accent} showCategory={(table.categories?.length ?? 0) > 1} />
                            ))}
                        </ul>
                    ) : (
                        <p className="px-3 py-3 text-[11px] text-gray-600 tracking-widest">NOTHING MORE QUEUED</p>
                    )}
                </div>
            )}
            </>}
        </section>
    );
};

/** Automatic tables share one line: these go to whichever table frees next. */
const NextUpPanel = ({ waiting, arena }) => {
    const [expanded, setExpanded] = useState(false);
    const collapsible = arena && waiting.length > 5;
    const visible = collapsible && !expanded ? waiting.slice(0, 5) : waiting;
    return (
    <section className="hall-queue rounded-xl overflow-hidden bg-[#11151c] border border-white/5">
        <header className="px-3 py-2 flex items-center justify-between gap-2 border-b border-white/5">
            <h3 className="text-[11px] font-bold tracking-wide text-gray-300">NEXT UP · TO THE NEXT FREE TABLE</h3>
            {collapsible ? (
                <button className="rounded-full border border-sky-400 px-3 py-1 text-xs font-bold whitespace-nowrap" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                    {expanded ? 'SHOW LESS' : 'VIEW ALL (' + waiting.length + ')'}
                </button>
            ) : <span className="text-[10px] font-semibold text-gray-400 bg-white/5 rounded px-1.5 py-0.5">{waiting.length} WAITING</span>}
        </header>
        {waiting.length === 0 ? (
            <p className="px-3 py-6 text-[11px] text-gray-600 tracking-widest text-center">NO MATCHES WAITING</p>
        ) : (
            <ul className="grid sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 divide-white/5">
                {visible.map((m, i) => (
                    <NextLine key={`${m.category}-${m.id}`} match={m} accent={accentFor(i)} />
                ))}
            </ul>
        )}
    </section>
    );
};

const stateOf = (board) => {
    if (board.champion) return 'done';
    if (board.current) return 'live';

    return 'up_next';
};

/** The match being pulled in one category. */
const BoardCard = ({ board, accent, reconnecting }) => {
    const match = board.current;
    const pending = !match || match.score1 === null;

    return (
        <section className={`hall-board rounded-xl overflow-hidden bg-[#11151c] border ${accent.border} ${accent.glow} flex flex-col`}>
            <header className={`${accent.header} px-3 py-2 flex items-center justify-between gap-2`}>
                <h2 className="text-white font-extrabold tracking-wide text-sm sm:text-base truncate">
                    {board.category.toUpperCase()}
                </h2>
                <span className="flex items-center gap-1.5 shrink-0">
                    <TableBadge table={match?.table} large />
                    {reconnecting ? <span className="text-xs font-bold">RECONNECTING</span> : <StatusPill status={stateOf(board)} />}
                </span>
            </header>

            <div className="px-3 py-2 text-[11px] text-gray-400 flex items-center gap-2 border-b border-white/5">
                <span className="text-gray-200 font-medium truncate">{match?.round ?? (board.champion ? 'Finished' : 'Waiting')}</span>
                <span className="text-gray-600">|</span>
                <span className="shrink-0">{board.played} of {board.total} played</span>
            </div>

            {/* Where the camera feed or table photograph belongs. */}
            <div className="duel relative h-20 sm:h-28 2xl:h-32 bg-gradient-to-br from-white/[0.08] to-transparent flex items-center justify-center gap-3">
                {match ? (
                    <>
                        <Portrait name={match.player1?.name} photo={match.player1?.photo} size="lg" />
                        <span className={`text-xs font-black tracking-widest ${accent.text}`}>VS</span>
                        <Portrait name={match.player2?.name} photo={match.player2?.photo} size="lg" />
                    </>
                ) : board.champion ? (
                    <div className="text-center">
                        <Trophy className={`w-7 h-7 mx-auto mb-1 ${accent.text}`} />
                        <p className="text-white font-black tracking-wide">{board.champion.toUpperCase()}</p>
                        <p className="text-[10px] text-gray-500 tracking-widest">CHAMPION</p>
                    </div>
                ) : (
                    <p className="text-[11px] text-gray-600 tracking-widest">NOTHING TO PULL</p>
                )}
                <span className={`absolute bottom-0 left-0 right-0 h-0.5 ${accent.rail}`} />
            </div>

            {/* The score, which is what people look up to see. */}
            <div className="match-score px-2.5 py-3 grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 min-h-[4.5rem]">
                <div className="min-w-0">
                    <p className="text-white font-bold text-sm leading-snug break-words"><Name player={match?.player1} fallback="—" /></p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                    <span className={`w-8 h-8 grid place-items-center rounded-md text-lg font-black text-white ${pending ? 'bg-white/10 text-gray-500' : accent.score}`}>
                        {pending ? '–' : match.score1}
                    </span>
                    <span className={`w-8 h-8 grid place-items-center rounded-md text-lg font-black ${pending ? 'bg-white/10 text-gray-500' : 'bg-white/10 text-white'}`}>
                        {pending ? '–' : match.score2}
                    </span>
                </div>

                <div className="min-w-0 text-right">
                    <p className="text-white font-bold text-sm leading-snug break-words"><Name player={match?.player2} fallback="—" /></p>
                </div>
            </div>

            {/* How far this category has got. */}
            <div className="px-3 pb-3">
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <span
                        className={`block h-full ${accent.dot}`}
                        style={{ width: `${board.total ? Math.round((board.played / board.total) * 100) : 0}%` }}
                    />
                </div>
            </div>
        </section>
    );
};

/** What follows in that category. */
const UpcomingCard = ({ board, accent }) => (
    <section className="rounded-xl overflow-hidden bg-[#11151c] border border-white/5 flex flex-col h-full">
        <header className="px-3 py-2 flex items-center justify-between gap-2 border-b border-white/5">
            <h3 className="text-[11px] font-bold tracking-wide text-gray-300 truncate">
                UPCOMING · {board.category.toUpperCase()}
            </h3>
            {board.remaining > 0 && (
                <span className="text-[10px] font-semibold text-gray-400 bg-white/5 rounded px-1.5 py-0.5 shrink-0">
                    {board.remaining} MORE
                </span>
            )}
        </header>

        {board.upcoming.length === 0 ? (
            <p className="px-3 py-6 text-[11px] text-gray-600 tracking-widest text-center">
                {board.champion ? 'FINISHED' : 'WAITING ON RESULTS'}
            </p>
        ) : (
            <ul className="divide-y divide-white/5 flex-1 flex flex-col justify-around">
                {board.upcoming.map((match) => (
                    <NextLine key={match.id} match={match} accent={accent} showCategory={false} />
                ))}
            </ul>
        )}
    </section>
);

/** /draw/{token}: add ?rt=seconds to override the live board refresh interval. */
const DrawRoute = () => {
    const [searchParams] = useSearchParams();

    const fs = searchParams.get('fs');
    const fontFamily = fs === '2' ? '"Oswald Variable", sans-serif'
        : fs === '3' ? '"Exo 2 Variable", sans-serif' : undefined;

    return (
        <div className="contents" style={{ fontFamily }}>
            {searchParams.get('show') === 'results' ? <ResultsScreen /> : <PublicFixtureScreen />}
        </div>
    );
};

function SponsorStrip({ sources }) {
    const [params] = useSearchParams();
    const height = Number(params.get('logoHeight'));
    const speed = Number(params.get('scrollSpeed'));
    const [failed, setFailed] = useState([]);
    const logos = sources.filter(src => !failed.includes(src));
    return (
        <div className="sponsor-strip" style={{
            '--logo-count': logos.length,
            '--logo-height': logoHeights.includes(height) ? `${height}px` : undefined,
            '--scroll-duration': `${Math.max(24, logos.length * 6) / (scrollSpeeds.includes(speed) ? speed : 1)}s`,
        }}>
            {(logos.length > 1 ? [0, 1] : [0]).map(copy => (
                <div key={copy} className="sponsor-group" aria-hidden={copy === 1}>
                    {logos.map((src, i) => (
                        <img key={src + i} src={src} alt={copy ? '' : `Sponsor ${i + 1}`} referrerPolicy="no-referrer"
                            onError={() => setFailed(prev => prev.includes(src) ? prev : [...prev, src])} />
                    ))}
                </div>
            ))}
        </div>
    );
}

function FooterMedia({ media }) {
    const slot = useRef(null);
    const [visible, setVisible] = useState(false);
    useLayoutEffect(() => {
        const observer = new ResizeObserver(([{ contentRect }]) => {
            setVisible(media.type === 'sponsors' ? contentRect.height >= 96
                : contentRect.height >= 224 && contentRect.width >= 224);
        });
        observer.observe(slot.current);
        return () => observer.disconnect();
    }, [media.type]);

    // Absolute positioning keeps the media's intrinsic size out of table layout.
    return (
        <section ref={slot} aria-label="Event media"
            className={`relative flex-1 min-h-0 overflow-hidden ${media.type === 'sponsors' ? 'mt-auto max-h-[40dvh]' : ''}`}>
            {visible && (
                <div className={`absolute inset-3 flex justify-center gap-[2vw] ${media.type === 'sponsors' ? 'items-end' : 'items-center'}`}>
                    {media.type === 'sponsors' ? (
                        <SponsorStrip sources={media.sources} />
                    ) : media.type === 'youtube' ? (
                        <iframe title="Event video" className="h-full aspect-video max-w-full rounded-xl"
                            src={media.sources[0]} allow="autoplay; encrypted-media; fullscreen" allowFullScreen />
                    ) : (
                        <video src={media.sources[0]} className="w-full h-full object-contain" autoPlay muted loop playsInline controls />
                    )}
                </div>
            )}
        </section>
    );
}

const PublicFixtureScreen = () => {
    const { token } = useParams();
    const [searchParams] = useSearchParams();

    // ?table=2 shows that one table alone; see TableScreen for the options.
    const tableNo = Number(searchParams.get('table')) || null;
    const showtype = searchParams.get('showtype') === 'livestream' ? 'livestream' : 'normal';
    const refreshSeconds = refreshIntervalSeconds(
        searchParams.get('rt'),
        tableNo ? TABLE_REFRESH_SECONDS : REFRESH_SECONDS
    );

    const [state, setState] = useState({ loading: true, error: null, data: null });
    const [updatedAt, setUpdatedAt] = useState(null);

    const polling = useRef(null);
    const load = useCallback(async () => {
        if (polling.current) return;
        const controller = new AbortController();
        polling.current = controller;
        try {
            const data = await api.get(`/public/fixtures/${token}`, {
                params: { rt: refreshSeconds }, signal: controller.signal, timeout: 20000,
            });
            if (controller.signal.aborted) return;
            const partial = data.reconnecting?.length > 0;
            setState({ token, loading: false, error: partial ? 'Reconnecting' : null, data });
            if (!partial) setUpdatedAt(new Date());
        } catch (error) {
            if (controller.signal.aborted) return;
            const expired = [401, 403, 404, 410].includes(error?.response?.status);
            setState(current => ({
                token, loading: false,
                data: !expired && current.token === token ? current.data : null,
                error: error?.response?.data?.messages?.error || 'Could not reach the scoreboard',
            }));
        } finally {
            if (polling.current === controller) polling.current = null;
        }
    }, [refreshSeconds, token]);

    useRefreshShortcut(load);

    useEffect(() => {
        load();
        return () => {
            polling.current?.abort();
            polling.current = null;
        };
    }, [load]);

    // Poll the inexpensive saved hold state more frequently, keeping the
    // configured draw-cache lifetime in the request.
    const interval = state.data?.tables?.holdEnabled
        ? Math.min(3, refreshSeconds)
        : state.error ? Math.min(5, refreshSeconds) : refreshSeconds;
    // A streamed scoreboard must keep up even where the browser calls it hidden.
    useVisibleInterval(load, interval, showtype === 'livestream');

    const data = state.token === token ? state.data : null;
    const event = data?.event;
    const boards = data?.boards ?? [];
    // Empty when the organiser has not set up tables.
    const allTables = data?.tables?.count > 0 ? data.tables.list ?? [] : [];
    const range = /^(\d+)-(\d+)$/.exec(searchParams.get('tables') ?? searchParams.get('table') ?? '');
    const selectedTables = range && +range[1] > 0 && +range[2] >= +range[1]
        ? allTables.filter(({ table }) => table >= +range[1] && table <= +range[2])
        : allTables;
    const tables = searchParams.get('free') === 'show'
        ? selectedTables
        : selectedTables.filter(table => table.holdText || table.match || table.reconnecting);
    const layout = searchParams.get('layout');
    const hallRef = useRef(null);
    useLayoutEffect(() => {
        const hall = hallRef.current;
        if (!hall || layout !== 'horizontal') return;

        const queues = [...hall.querySelectorAll('.table-queue')];
        const groups = ['.table-meta', '.duel > p[class*="col-start"]', '.duel'].map(selector => [...hall.querySelectorAll(selector)]);
        const upcoming = [];
        for (const queue of queues) {
            queue.querySelectorAll('.next-match').forEach((row, index) => (upcoming[index] ??= []).push(row));
        }
        const reset = () => {
            for (const box of [...groups, ...upcoming].flat()) box.style.removeProperty('min-height');
            for (const queue of queues) queue.style.removeProperty('margin-top');
        };
        const equalize = boxes => {
            const height = Math.max(0, ...boxes.map(box => box.getBoundingClientRect().height));
            for (const box of boxes) box.style.minHeight = `${height}px`;
        };
        const align = () => {
            reset();
            // Size names before measuring their containing matchup.
            groups.forEach(equalize);
            upcoming.forEach(equalize);
            // Some tables also have a winner banner or a recorded score.
            const tops = queues.map(queue => queue.getBoundingClientRect().top);
            const lowest = Math.max(0, ...tops);
            queues.forEach((queue, i) => { queue.style.marginTop = `${lowest - tops[i]}px`; });
        };
        align();
        // Watch the content, not the boxes whose minimum heights we change.
        const observer = new ResizeObserver(align);
        hall.querySelectorAll('.table-meta > span, .duel > p > span, .duel > div, .next-match > div, .match-score, .hall-table > header').forEach(el => observer.observe(el));
        return () => {
            observer.disconnect();
            reset();
        };
    }, [data, layout, searchParams, tableNo]);

    useEffect(() => {
        // One table names itself (TableScreen).
        if (!tableNo) document.title = event?.name ? `${event.name} — live` : 'Live board';
    }, [event?.name, tableNo]);

    // A stream overlay stays invisible until it has something to show.
    if (tableNo && showtype === 'livestream' && !data) {
        return null;
    }

    if ((state.loading || state.token !== token) && !data) {
        return (
            <div className="min-h-screen bg-[#05070b] flex items-center justify-center text-gray-600">
                <Loader2 className="w-8 h-8 animate-spin" />
            </div>
        );
    }

    if (state.error && !data) {
        return (
            <div className="min-h-screen bg-[#05070b] flex items-center justify-center px-6 text-center">
                <div>
                    <WifiOff className="w-10 h-10 text-gray-700 mx-auto mb-4" />
                    <p className="text-gray-300 text-lg">{state.error}</p>
                </div>
            </div>
        );
    }

    if (tableNo) {
        return (
            <TableScreen
                data={data}
                tableNo={tableNo}
                showtype={showtype}
                view={searchParams.get('view') ?? 'banner'}
                color={searchParams.get('color') ?? 'classic'}
                pos={searchParams.get('pos') ?? 'bottom'}
                updatedAt={updatedAt}
                error={allTables.find(t => Number(t.table) === tableNo)?.reconnecting || (!data.reconnecting?.length && state.error)}
            />
        );
    }

    const arena = searchParams.get('ui') === '2';
    const media = hallMedia(searchParams.get('media'), searchParams.getAll('src'));
    const [firstWord, ...restOfName] = (event?.name ?? '').split(' ');

    return (
        <div className={`min-h-screen bg-[#05070b] text-white flex flex-col ${arena ? 'arena' : ''}`}>
            {arena ? (
                <header className="arena-head">
                    <div className="flex items-center gap-3 min-w-0">
                        {event?.logoUrl ? <img src={event.logoUrl} alt="" /> : <Trophy />}
                        <div className="min-w-0">
                            <h1 className="truncate">{event?.name}</h1>
                            <strong>{event?.year}</strong>
                            <p className="truncate">{event?.discipline || event?.organisation}</p>
                        </div>
                    </div>
                    <div className="text-center min-w-0">
                        <h2>{data.form?.name}</h2>
                        <div className="arena-type">{data.type}</div>
                    </div>
                    <div className="text-right min-w-0">
                        {event?.date && <b><CalendarDays /> {event.date}</b>}
                        <p className="truncate"><MapPin /> {event?.venue || event?.place}</p>
                    </div>
                </header>
            ) : (
            <header className="bg-gradient-to-r from-[#0b0f16] via-[#131922] to-[#0b0f16] border-b border-white/10">
                <div className="px-3 sm:px-4 py-2.5 sm:py-3 flex items-center gap-3 sm:gap-4 flex-wrap">
                    <div className="flex items-center gap-3 min-w-0">
                        {event?.logoUrl ? (
                            <img src={event.logoUrl} alt="" className="w-9 h-9 sm:w-11 sm:h-11 rounded-lg object-cover shrink-0 ring-1 ring-white/10" />
                        ) : (
                            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-lg bg-white/10 grid place-items-center text-xl sm:text-2xl shrink-0">🏆</div>
                        )}

                        <div className="min-w-0">
                            <p className="text-[10px] tracking-[0.2em] text-gray-400 leading-none">{firstWord.toUpperCase()}</p>
                            <h1 className="text-base sm:text-xl lg:text-2xl font-black leading-tight truncate">
                                {restOfName.join(' ').toUpperCase()}{' '}
                                {event?.year && <span className="text-regx-orange">{event.year}</span>}
                            </h1>
                            <p className="text-[10px] tracking-[0.18em] text-gray-500 leading-none truncate">
                                {(event?.tagline || event?.discipline || '').toUpperCase()}
                            </p>
                        </div>
                    </div>

                    <div className="hidden xl:block text-center flex-1 min-w-0">
                        <p className="text-lg font-black italic tracking-wide truncate">
                            {(data?.form?.name ?? '').toUpperCase()}
                        </p>
                        <p className="text-[10px] tracking-[0.2em] text-gray-500 truncate">{(data?.type ?? '').toUpperCase()}</p>
                    </div>

                    <div className="flex items-center gap-3 sm:gap-4 ml-auto">
                        {(event?.date || event?.venue) && (
                            <div className="flex items-center gap-2 text-right">
                                <CalendarDays className="w-4 h-4 sm:w-5 sm:h-5 text-gray-500 shrink-0" />
                                <div className="min-w-0">
                                    <p className="text-xs sm:text-sm font-bold leading-tight">{(event.date ?? '').toUpperCase()}</p>
                                    <p className="text-[10px] text-gray-500 leading-tight truncate max-w-[16rem]">
                                        {(event.venue || event.place || '').toUpperCase()}
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </header>
            )}

            {/* Categories */}
            <main className={`p-0 flex flex-col gap-0 min-h-0 ${media ? 'flex-none' : 'flex-1'}`}>
                {boards.length === 0 ? (
                    <p className="text-center text-gray-500 py-24 text-lg">{state.error ? 'Reconnecting to the live draw...' : 'No draw has been made yet.'}</p>
                ) : allTables.length && !selectedTables.length ? (
                    <p className="text-center py-24 text-lg">No tables in this range. Available tables are 1–{data.tables.count}.</p>
                ) : selectedTables.length && !tables.length ? (
                    <>
                        <p className="text-center text-gray-300 py-12 text-lg">No live matches on the selected tables.</p>
                        {data.tables.mode === 'auto' && <NextUpPanel arena={arena} waiting={data.tables.waiting ?? []} />}
                    </>
                ) : tables.length > 0 ? (
                    /* Tables in use: the hall as it stands, table by table. */
                    <>
                        <div
                            ref={hallRef}
                            data-hall-layout={layout}
                            className="flex flex-1 flex-wrap gap-3 [--columns:1] sm:[--columns:2] lg:[--columns:var(--wide)] 2xl:[--columns:var(--large)]"
                            style={{
                                '--table-count': tables.length,
                                '--wide': tables.length === 4 ? 2 : 3,
                                '--large': tables.length === 4 ? 2 : tables.length <= 6 ? 3 : 4,
                            }}
                        >
                            {tables.map((table) => (
                                <TableCard vertical={layout === 'vertical'} arena={arena} key={table.table} table={table} accent={accentFor(table.table - 1)} showNext={data.tables.mode === 'manual'} />
                            ))}
                        </div>

                        {data.tables.mode === 'auto' && <NextUpPanel arena={arena} waiting={data.tables.waiting ?? []} />}

                        {data.tables.mode === 'manual' && (data.tables.unassigned ?? []).length > 0 && (
                            <p className="text-[11px] text-gray-600 tracking-wide text-center">
                                NO TABLE YET: {data.tables.unassigned.join(' · ').toUpperCase()}
                            </p>
                        )}
                    </>
                ) : (
                    <>
                        <div className="flex flex-nowrap gap-3 overflow-x-auto pb-3">
                            {boards.map((board, index) => (
                                <BoardCard key={board.category} reconnecting={data.reconnecting?.includes(board.category)} board={board} accent={accentFor(index)} />
                            ))}
                        </div>

                        <div className="flex flex-nowrap gap-3 overflow-x-auto pb-3">
                            {boards.map((board, index) => (
                                <UpcomingCard key={board.category} board={board} accent={accentFor(index)} />
                            ))}
                        </div>
                    </>
                )}
            </main>
            {media && <FooterMedia media={media} />}

            {/* Footer: whose event this is, and that the board is live */}
            <footer className="border-t border-white/10 bg-[#0b0f16] px-4 py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-[11px] sm:text-xs font-bold tracking-wide truncate">
                        {[event?.name, event?.year].filter(Boolean).join(' ').toUpperCase()}
                    </p>
                    <p className="text-[9px] sm:text-[10px] text-gray-500 tracking-wide truncate">
                        {[event?.organisation, event?.place].filter(Boolean).join(' · ').toUpperCase()}
                    </p>
                </div>

                {arena && <p className="arena-tag truncate">{event?.tagline || event?.discipline}</p>}
                <div className="flex items-center gap-3 shrink-0">
                    {state.error ? (
                        <span role="status" className="rounded-md bg-amber-400/15 px-2 py-1 text-xs font-bold text-amber-300">
                            RECONNECTING{data.reconnecting?.length ? ' (' + data.reconnecting.length + ')' : '...'}
                        </span>
                    ) : (
                        <>
                            <span className="hidden sm:inline text-[10px] text-gray-600 tabular-nums">
                                {updatedAt && 'UPDATED ' + updatedAt.toLocaleTimeString()}
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-600 text-[11px] font-bold tracking-wide">
                                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> LIVE
                            </span>
                        </>
                    )}
                </div>
            </footer>
        </div>
    );
};

export default DrawRoute;
