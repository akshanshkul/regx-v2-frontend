import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Loader2, Pause, Play } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { MatchPlayers, NextMatch, Question, RefereePage, RefereeWaiting } from './refereeParts';
import { BUTTON, CARD, DARK, DETAIL, nameParts, PLAIN, tidy } from './refereeStyle';
import { messageOf, useRefereeLink } from './useRefereeLink';

/**
 * Every table on one page: /ref-all/{token}
 *
 * For each table: record the winner and fouls of the match on it, change its
 * last result, and hold or resume it when the organiser has Hold switched on.
 * Anything that decides or undoes a match asks once more first, one question
 * at a time, and the question goes away if that table has moved on.
 */
const RefereeAllScreen = () => {
    const { token } = useParams();
    const base = `/public/referee-all/${token}`;

    const [busy, setBusy] = useState(null); // what is being saved
    const [ask, setAsk] = useState(null); // { kind: win | last | hold, table, matchId, player?, affected? }

    const { state, load, apply, cancelPoll } = useRefereeLink(base, busy);
    const data = state.data;

    useEffect(() => {
        document.title = 'Referee · All tables';
    }, []);

    const save = async (key, call, done) => {
        cancelPoll();
        setBusy(key);

        try {
            const payload = await call();
            apply(payload);
            setAsk(null);
            if (done) toast.success(done);
            return payload;
        } catch (error) {
            const refusal = error?.response?.data;

            if (refusal?.code === 'FOLLOWING_MATCHES_DECIDED') {
                // Its winner has already played on: say which matches go, and ask again.
                setAsk((current) => current && { ...current, affected: refusal.affected ?? [] });
            } else {
                setAsk(null);
                toast.error(messageOf(error, 'Could not save. Check the table and try again.'));
            }

            return null;
        } finally {
            setBusy(null);
        }
    };

    if (!data) return <RefereeWaiting title="Could not open the tables" error={state.error} onRetry={load} />;

    const rules = data.fouls ?? { enabled: false, limit: 0, auto: false };

    const actionsFor = (t) => {
        const target = { table: t.table, ...t.on };

        return {
            winner: (player) => save(`win-${t.table}`, () => api.post(`${base}/winner`, { ...target, playerId: player.id }), `Table ${t.table}: ${player.name} wins`),
            fouls: async (player, opponent, fouls) => {
                const payload = await save(`foul-${player.id}`, () => api.put(`${base}/fouls`, { ...target, playerId: player.id, fouls }));

                if (payload?.outcome?.decided) {
                    toast.success(`Table ${t.table}: ${opponent.name} wins on fouls`);
                } else if (payload?.outcome?.limitReached) {
                    // Ask-first rules: the referee confirms the win like any other.
                    setAsk({ kind: 'win', table: t.table, matchId: t.on.matchId, player: opponent });
                    toast(`${player.name} reached ${fouls} fouls — confirm ${opponent.name} as winner`, { icon: '⚠️' });
                }
            },
            last: (player, resetFollowing) => save(
                `last-${t.table}`,
                () => api.put(`${base}/last`, { table: t.table, category: t.last.category, matchId: t.last.id, playerId: player.id, resetFollowing }),
                `Table ${t.table}: winner changed to ${player.name}`
            ),
            hold: (player) => save(
                `hold-${t.table}`,
                () => api.put(`${base}/hold`, { ...target, held: Boolean(player), playerId: player?.id }),
                `Table ${t.table} ${player ? 'on hold' : 'resumed'}`
            ),
        };
    };

    const next = data.waiting?.[0];

    return (
        <RefereePage title="All tables" event={data.event?.name || data.form?.name} onRefresh={load} offline={Boolean(state.error)}>
            <main className="mx-auto max-w-[96rem] p-4 md:p-6">
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {data.tables.map((t) => (
                        <TableCard
                            key={t.table}
                            t={t}
                            rules={rules}
                            holdLabel={data.holdEnabled ? data.holdText : null}
                            busy={busy}
                            disabled={Boolean(state.error) || busy !== null}
                            // A question about a match that has left this table is dropped.
                            ask={ask?.table === t.table && ask.matchId === (ask.kind === 'last' ? t.last?.id : t.match?.id) ? ask : null}
                            onAsk={(question) => setAsk(question && { table: t.table, ...question })}
                            actions={actionsFor(t)}
                        />
                    ))}
                </div>
                {next && <NextMatch label="Next to a free table" next={next} />}
            </main>
        </RefereePage>
    );
};

const LastResult = ({ last }) => {
    const [winner, winnerId] = nameParts(last.winner);
    const [loser, loserId] = nameParts(last.loser);

    return (
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
            <p>
                <span className="font-semibold">{winner}</span> <span className="text-gray-600">{winnerId}</span> beat {loser} <span className="text-gray-600">{loserId}</span>
                {last.score && ` (${last.score})`}
            </p>
            <p className={`mt-1 ${DETAIL}`}>Last result: {tidy(`${last.category}, ${last.round}`)}</p>
        </div>
    );
};

/**
 * One table, in three parts that line up with the cards beside it: the table,
 * its match, and its last result.
 */
const TableCard = ({ t, rules, holdLabel, busy, disabled, ask, onAsk, actions }) => {
    const { match, last } = t;
    const held = t.holdText !== null;
    const other = last && (last.winnerId === last.player1.id ? last.player2 : last.player1);

    return (
        <section aria-label={`Table ${t.table}`} className={`${CARD} row-span-3 grid grid-rows-subgrid gap-y-0 overflow-hidden`}>
            <header className={`flex min-h-18 items-start gap-4 border-b px-4 py-3 ${held ? 'border-amber-300 bg-amber-100' : 'border-gray-200'}`}>
                <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                        <h2 className="shrink-0 text-xl font-bold leading-6 tracking-tight">Table {t.table}</h2>
                        {held
                            ? <p role="status" title={t.holdText} className="truncate font-semibold text-amber-900"><span className="sr-only">On hold: </span>{t.holdText}</p>
                            : match && <p className={`truncate ${DETAIL}`}>{match.round}</p>}
                    </div>
                    <p className={`mt-1 [overflow-wrap:anywhere] ${DETAIL}`}>
                        {match ? tidy(held ? `${t.category}, ${match.round}` : t.category) : t.reconnecting ? 'Reconnecting…' : held ? 'Result saved' : 'Table free'}
                    </p>
                </div>
                {held ? (
                    <button type="button" onClick={() => actions.hold(null)} disabled={disabled} className={`${BUTTON} ${DARK}`}>
                        {busy === `hold-${t.table}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" aria-hidden="true" />} Resume
                    </button>
                ) : holdLabel && match && (
                    <button
                        type="button"
                        onClick={() => onAsk({ kind: 'hold', matchId: match.id })}
                        disabled={disabled}
                        title="Put this table on hold"
                        className={`${BUTTON} ${PLAIN} max-w-[45%]`}
                    >
                        <Pause className="h-4 w-4 shrink-0" aria-hidden="true" /> <span className="truncate">{holdLabel}</span>
                    </button>
                )}
            </header>

            <div>
                {match ? (
                    <>
                        <MatchPlayers
                            match={match}
                            rules={rules}
                            picked={ask?.kind === 'win' ? ask.player : null}
                            busy={busy}
                            savingWin={busy === `win-${t.table}`}
                            disabled={disabled}
                            onFouls={actions.fouls}
                            onPick={(player) => onAsk(player && { kind: 'win', matchId: match.id, player })}
                            onWin={actions.winner}
                        />
                        {ask?.kind === 'hold' && (
                            <Question text="Who asked for it?" disabled={disabled} onNo={() => onAsk(null)}>
                                <div className="grid gap-2">
                                    {[match.player1, match.player2].map((player) => (
                                        <button key={player.id} type="button" onClick={() => actions.hold(player)} disabled={disabled} className={`${BUTTON} ${PLAIN} min-w-0`}>
                                            <span className="truncate">{player.name}</span>
                                        </button>
                                    ))}
                                </div>
                            </Question>
                        )}
                    </>
                ) : !t.reconnecting && (
                    <p className="px-4 py-6 text-gray-600">{held ? 'This table stays on hold until you resume it.' : 'The next match comes here by itself.'}</p>
                )}
                {t.next?.[0] && (
                    <p className={`border-t border-gray-200 px-4 py-2 ${DETAIL}`}>
                        Next here: <span className="font-medium text-regx-dark">{tidy(`${t.next[0].player1?.name} vs ${t.next[0].player2?.name}`)}</span>
                    </p>
                )}
            </div>

            <footer className="border-t border-gray-200 bg-gray-50">
                <div className="flex min-h-18 items-start gap-4 px-4 py-3">
                    {last ? (
                        <>
                            <LastResult last={last} />
                            <button type="button" onClick={() => onAsk({ kind: 'last', matchId: last.id })} disabled={disabled} className={`${BUTTON} ${PLAIN} w-20`}>Change</button>
                        </>
                    ) : <p className={DETAIL}>No result on this table yet</p>}
                </div>
                {ask?.kind === 'last' && (
                    <Question
                        text={`Change the winner to ${other.name}?`}
                        yes={ask.affected ? 'Clear and change' : 'Change'}
                        danger={Boolean(ask.affected)}
                        saving={busy === `last-${t.table}`}
                        disabled={disabled}
                        onYes={() => actions.last(other, Boolean(ask.affected))}
                        onNo={() => onAsk(null)}
                    >
                        {ask.affected && (
                            <div className="text-red-700">
                                <p className="font-medium">{ask.affected.length} later match{ask.affected.length === 1 ? '' : 'es'} will be cleared and played again:</p>
                                <ul className="mt-1">
                                    {ask.affected.map((item) => <li key={item.id}>Round {item.round}, match {item.match_number}</li>)}
                                </ul>
                            </div>
                        )}
                        {last.score && <p className={DETAIL}>This does not change the score. Ask the desk if it is wrong too.</p>}
                    </Question>
                )}
            </footer>
        </section>
    );
};

export default RefereeAllScreen;
