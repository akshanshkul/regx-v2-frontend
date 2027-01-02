import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../services/api';
import { MatchPlayers, NextMatch, RefereePage, RefereeWaiting } from './refereeParts';
import { BIG_BUTTON, CARD, DETAIL, PLAIN, tidy } from './refereeStyle';
import { messageOf, useRefereeLink } from './useRefereeLink';

/**
 * A referee's phone at one hall table: /ref/{token}?table=2
 *
 * Shows the match on that table and lets the referee record the winner and
 * fouls — nothing else. Picking a winner asks once more, so a stray tap never
 * decides a match. The table moves on to its next match by itself.
 */
const RefereeScreen = () => {
    const { token } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();
    const table = Number(searchParams.get('table')) || 0;

    const [busy, setBusy] = useState(null);
    const [picked, setPicked] = useState(null); // player awaiting confirmation

    const { state, load, apply, cancelPoll } = useRefereeLink(table ? `/public/referee/${token}?table=${table}` : null, busy);

    useEffect(() => {
        document.title = table ? `Referee · Table ${table}` : 'Referee';
    }, [table]);

    const data = state.data;
    const on = data?.table;
    const match = on?.match ?? null;
    const rules = data?.fouls ?? { enabled: false, limit: 0, auto: false };

    // A new match on the table clears a pending confirmation.
    useEffect(() => setPicked(null), [match?.id]);

    const recordWinner = async (player) => {
        cancelPoll();
        setBusy(`win-${player.id}`);

        try {
            const payload = await api.post(`/public/referee/${token}/winner`, {
                table, category: on.category, matchId: match.id, playerId: player.id,
            });
            apply(payload);
            toast.success(`${player.name} wins`);
        } catch (error) {
            toast.error(messageOf(error, 'Could not save the result'));
        } finally {
            setBusy(null);
            setPicked(null);
        }
    };

    const changeFouls = async (player, opponent, fouls) => {
        cancelPoll();
        setBusy(`foul-${player.id}`);

        try {
            const payload = await api.put(`/public/referee/${token}/fouls`, {
                table, category: on.category, matchId: match.id, playerId: player.id, fouls,
            });

            if (payload.outcome?.decided) {
                toast.success(`${opponent.name} wins on fouls`);
            } else if (payload.outcome?.limitReached) {
                // Ask-first rules: the referee confirms the win like any other.
                setPicked(opponent);
                toast(`${player.name} reached ${fouls} fouls — confirm ${opponent.name} as winner`, { icon: '⚠️' });
            }

            apply(payload);
        } catch (error) {
            toast.error(messageOf(error, 'Could not save the fouls'));
        } finally {
            setBusy(null);
        }
    };

    // ------------------------------------------------------------------ views

    if (!table) {
        return (
            <RefereePage title="Referee">
                <main className="mx-auto max-w-xl p-4 md:p-6">
                    <div className={`${CARD} p-4`}>
                        <p className="text-base font-semibold">Which table are you refereeing?</p>
                        <div className="mt-4 grid grid-cols-4 gap-2">
                            {Array.from({ length: 12 }, (_, i) => i + 1).map((t) => (
                                <button key={t} type="button" onClick={() => setSearchParams({ table: String(t) })} aria-label={`Table ${t}`} className={`${BIG_BUTTON} ${PLAIN}`}>
                                    {t}
                                </button>
                            ))}
                        </div>
                    </div>
                </main>
            </RefereePage>
        );
    }

    if (!data) return <RefereeWaiting title={`Could not open table ${table}`} error={state.error} onRetry={load} />;

    const held = Boolean(on?.holdText);
    const next = (on?.next?.length ? on.next : data.waiting ?? [])[0] ?? null;

    return (
        <RefereePage title={`Table ${table}`} event={data.event?.name || data.form?.name} onRefresh={load} offline={Boolean(state.error)}>
            <main className="mx-auto max-w-xl p-4 md:p-6">
                <section aria-label={`Table ${table}`} className={`${CARD} overflow-hidden`}>
                    <header className={`border-b px-4 py-3 ${held ? 'border-amber-300 bg-amber-100' : 'border-gray-200'}`}>
                        {held && <p role="status" className="mb-1 font-semibold text-amber-900 [overflow-wrap:anywhere]">On hold: {on.holdText}</p>}
                        <h2 className="text-base font-semibold leading-6 [overflow-wrap:anywhere]">{match ? tidy(on.category) : on?.reconnecting ? 'Reconnecting…' : held ? 'Result saved' : 'Table free'}</h2>
                        {match && <p className={DETAIL}>{match.round}</p>}
                    </header>
                    {match ? (
                        <MatchPlayers
                            big
                            match={match}
                            rules={rules}
                            picked={picked}
                            busy={busy}
                            savingWin={Boolean(busy?.startsWith('win-'))}
                            disabled={Boolean(state.error) || busy !== null}
                            onFouls={changeFouls}
                            onPick={setPicked}
                            onWin={recordWinner}
                        />
                    ) : (
                        <p className="px-4 py-6 text-gray-600">
                            {held ? 'This table stays on hold until the desk resumes it.' : 'The next match appears here by itself when it is called to this table.'}
                        </p>
                    )}
                </section>
                {next && <NextMatch label={on?.next?.length ? 'Next on this table' : 'Next to a free table'} next={next} />}
            </main>
        </RefereePage>
    );
};

export default RefereeScreen;
