import React from 'react';
import { Loader2, Minus, Plus, RefreshCw, WifiOff } from 'lucide-react';
import '@fontsource-variable/inter';
import Spinner from '../shared/components/Spinner';
import { BIG_BUTTON, BUTTON, CARD, DARK, DETAIL, nameParts, ORANGE, PAGE, PLAIN, tidy } from './refereeStyle';

/** A referee page: its header, a warning while the connection is lost, and its content. */
export const RefereePage = ({ title, event, onRefresh, offline = false, children }) => (
    <div className={PAGE}>
        <div className="sticky top-0 z-10">
            <header className="border-b border-gray-200 bg-white">
                <div className="mx-auto flex max-w-[96rem] items-center gap-4 px-4 py-3 md:px-6">
                    <span className="hidden border-r border-gray-200 pr-4 font-display text-2xl font-bold leading-8 sm:block">Reg<span className="text-regx-orange">X</span></span>
                    <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-4">
                        <h1 className="shrink-0 text-[1.625rem] font-bold leading-8 tracking-tight sm:text-[1.75rem]">{title}</h1>
                        {event && <p className="truncate font-medium text-gray-600">{event}</p>}
                    </div>
                    {onRefresh && (
                        <button type="button" onClick={onRefresh} className={`${BUTTON} ${PLAIN}`}>
                            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Refresh
                        </button>
                    )}
                </div>
            </header>
            {offline && (
                <p role="status" className="flex items-center justify-center gap-2 bg-amber-300 px-4 py-2 font-medium">
                    <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" /> Connection lost. You can score again when it is back.
                </p>
            )}
        </div>
        {children}
    </div>
);

/** Before there is anything to show: still loading, or why it could not open. */
export const RefereeWaiting = ({ title, error, onRetry }) => (
    <div className={`${PAGE} grid place-items-center px-4`}>
        {error ? (
            <main className={`${CARD} w-full max-w-md p-6`}>
                <h1 className="text-xl font-bold">{title}</h1>
                <p className="mt-2 text-gray-700">{error}</p>
                <button type="button" onClick={onRetry} className={`${BUTTON} ${ORANGE} mt-4`}>Try again</button>
            </main>
        ) : <Spinner />}
    </div>
);

/** The match that comes after this one. */
export const NextMatch = ({ label, next }) => (
    <p className={`${CARD} mt-4 px-4 py-3`}>
        <span className={DETAIL}>{label}: </span>
        <span className="font-medium">{tidy(`${next.player1?.name} vs ${next.player2?.name}`)}</span>
        <span className={`block ${DETAIL}`}>{tidy(`${next.category}, ${next.round}`)}</span>
    </p>
);

/**
 * The two players of a match: who they are, their fouls, and who wins. Picking
 * a winner asks once more, so a stray tap never decides a match.
 */
export const MatchPlayers = ({ match, rules, picked, big = false, busy, savingWin, disabled, onFouls, onPick, onWin }) => (
    <>
        <div className="divide-y divide-gray-200">
            {[[match.player1, match.player2, 'bg-red-600'], [match.player2, match.player1, 'bg-blue-600']].map(([player, opponent, corner]) => {
                const chosen = picked?.id === player.id;
                const [name, rest] = nameParts(player.name);

                return (
                    <div key={player.id} className={`flex items-center gap-3 px-4 transition-colors ${big ? 'min-h-21 py-4' : 'min-h-17 py-3'} ${chosen ? 'bg-orange-50' : ''}`}>
                        <span className={`w-1 shrink-0 rounded-full ${big ? 'h-13' : 'h-10'} ${corner}`} aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                            <p className="flex flex-wrap items-baseline gap-x-2 [overflow-wrap:anywhere]">
                                <span className={`min-w-0 font-semibold leading-6 ${big ? 'text-lg' : 'text-base'}`}>{name}</span>
                                {rest && <span className="min-w-0 text-gray-600">{rest}</span>}
                                {player.bye && <span className={DETAIL}>(bye)</span>}
                            </p>
                            {rules.enabled && (
                                <FoulCount
                                    player={player}
                                    limit={rules.limit}
                                    big={big}
                                    saving={busy === `foul-${player.id}`}
                                    disabled={disabled}
                                    onChange={(fouls) => onFouls(player, opponent, fouls)}
                                />
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={() => onPick(player)}
                            disabled={disabled}
                            aria-label={`${player.name} wins`}
                            aria-pressed={chosen}
                            className={`${big ? `${BIG_BUTTON} w-24` : `${BUTTON} w-20`} ${chosen ? DARK : ORANGE}`}
                        >
                            Wins
                        </button>
                    </div>
                );
            })}
        </div>
        {picked && (
            <Question text={`${picked.name} wins this match?`} yes="Confirm" big={big} saving={savingWin} disabled={disabled}
                onYes={() => onWin(picked)} onNo={() => onPick(null)} />
        )}
    </>
);

/** A player's fouls, with one fewer and one more. */
const FoulCount = ({ player, limit, big, saving, disabled, onChange }) => {
    const step = `grid place-items-center rounded-md transition-colors disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-regx-orange ${big ? 'h-13 w-13' : 'h-11 w-11 lg:h-10 lg:w-10'} ${PLAIN}`;

    return (
        <div role="group" aria-label={`Fouls for ${player.name}`} className="mt-2 flex items-center gap-2">
            <span className={`mr-1 ${DETAIL}`}>Fouls</span>
            <button type="button" onClick={() => onChange(player.fouls - 1)} disabled={disabled || player.fouls === 0} className={step} aria-label={`One foul fewer for ${player.name}`}>
                <Minus className="h-4 w-4" />
            </button>
            <span className={`grid w-6 place-items-center font-semibold tabular-nums ${big ? 'text-lg' : 'text-base'} ${limit > 0 && player.fouls >= limit ? 'text-red-700' : ''}`}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : player.fouls}
            </span>
            <button type="button" onClick={() => onChange(player.fouls + 1)} disabled={disabled || player.fouls >= 20} className={step} aria-label={`One more foul for ${player.name}`}>
                <Plus className="h-4 w-4" />
            </button>
        </div>
    );
};

/** One question inside a table's card, with a way out. */
export const Question = ({ text, yes, danger = false, big = false, saving, disabled, onYes, onNo, children }) => {
    const button = big ? BIG_BUTTON : BUTTON;

    return (
        <div role="group" aria-label={text} className="space-y-3 border-t border-gray-200 bg-orange-50 px-4 py-3">
            <p role="status" className={`font-semibold [overflow-wrap:anywhere] ${big ? 'text-base' : ''}`}>{tidy(text)}</p>
            {children}
            <div className={`grid gap-2 ${yes ? 'grid-cols-2' : ''}`}>
                <button type="button" onClick={onNo} disabled={disabled} className={`${button} ${PLAIN}`}>Cancel</button>
                {yes && (
                    <button type="button" onClick={onYes} disabled={disabled} className={`${button} text-white ${danger ? 'bg-red-700 hover:bg-red-800' : 'bg-green-700 hover:bg-green-800'}`}>
                        {saving && <Loader2 className="h-4 w-4 animate-spin" />} {yes}
                    </button>
                )}
            </div>
        </div>
    );
};
