import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { fetchLocations } from './locations';

const control =
    'w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm bg-white focus:ring-1 focus:ring-regx-orange focus:border-regx-orange outline-none disabled:bg-gray-50 disabled:text-gray-400';

const EMPTY_SCOPES = [];

const filterOptions = (options, filter = {}) => {
    const ids = new Set((Array.isArray(filter.ids) ? filter.ids : []).map(String));
    const mode = filter.mode || 'all';

    if (mode === 'selected') return options.filter((option) => ids.has(String(option.value)));
    if (mode === 'not_selected') return options.filter((option) => !ids.has(String(option.value)));
    return options;
};

const filterForField = (field, level, parentId, options) => {
    const settings = field.config?.locationOptions;
    if (!settings) return options;

    if (level === 'country') return filterOptions(options, settings);

    const scopes = Array.isArray(settings.scopes) ? settings.scopes : [];
    if (parentId) {
        const scope = scopes.find((item) => String(item.parentId) === String(parentId));
        if (scope) return filterOptions(options, scope);
        return scopes.length > 0 || settings.limitParents === true ? [] : options;
    }

    return [];
};

const LocationField = ({ field, level, hasParentField, parentId, value, onChange, disabled, error }) => {
    // The choices, with the parent they belong to. Null until the first list arrives.
    const [loaded, setLoaded] = useState(null);
    const [loading, setLoading] = useState(false);
    const [loadError, setLoadError] = useState('');
    const settings = field.config?.locationOptions;
    const scopes = Array.isArray(settings?.scopes) ? settings.scopes : EMPTY_SCOPES;
    const scopesRequired = !hasParentField || settings?.limitParents === true;
    const waiting = level !== 'country' && (hasParentField ? !parentId : scopes.length === 0);
    const options = loaded?.rows ?? [];

    useEffect(() => {
        if (waiting) {
            setLoaded(null);
            setLoadError('');
            setLoading(false);
            return undefined;
        }

        let live = true;
        setLoading(true);
        setLoadError('');

        const load = async () => {
            if (level === 'country') {
                return filterForField(field, level, null, await fetchLocations(level));
            }

            if (parentId) {
                const rows = await fetchLocations(level, parentId);
                if (scopesRequired && scopes.length === 0) return [];
                return filterForField(field, level, parentId, rows);
            }

            const groups = await Promise.all(scopes.map(async (scope) => ({
                scope,
                rows: filterOptions(await fetchLocations(level, scope.parentId), scope),
            })));
            const combined = groups.flatMap(({ rows }) => rows);
            const unique = Array.from(new Map(combined.map((row) => [String(row.value), row])).values());

            if (level === 'state' && groups.length > 1) {
                const countryRows = await fetchLocations('country');
                const countriesById = new Map(countryRows.map((country) => [String(country.value), country.label]));
                return unique.map((row) => ({
                    ...row,
                    label: `${row.label} — ${countriesById.get(String(row.parentValue)) || 'Country'}`,
                }));
            }

            if (level === 'district' && groups.length > 1) {
                const scopeCountryIds = settings?.scopeCountryIds || [];
                const countries = await fetchLocations('country');
                const countriesById = new Map(countries.map((country) => [String(country.value), country.label]));
                const stateGroups = await Promise.all(scopeCountryIds.map(async (countryId) => ({
                    countryId: String(countryId),
                    rows: await fetchLocations('state', countryId),
                })));
                const statesById = new Map();
                stateGroups.forEach(({ countryId, rows }) => {
                    rows.forEach((state) => statesById.set(String(state.value), {
                        name: state.label,
                        country: countriesById.get(countryId) || 'Country',
                    }));
                });

                return unique.map((row) => {
                    const state = statesById.get(String(row.parentValue));
                    return {
                        ...row,
                        label: state ? `${row.label} — ${state.name}, ${state.country}` : row.label,
                    };
                });
            }

            return unique;
        };

        load()
            .then((rows) => {
                if (live) setLoaded({ parentId, rows });
            })
            .catch((cause) => {
                console.error(`[Form] Could not load ${level} options:`, cause);
                if (live) {
                    setLoaded(null);
                    setLoadError(`Could not load ${level} options. Please try again.`);
                }
            })
            .finally(() => {
                if (live) setLoading(false);
            });

        return () => {
            live = false;
        };
    }, [field, level, parentId, scopes, scopes.length, settings?.scopeCountryIds, scopesRequired, waiting]);

    useEffect(() => {
        // Before this parent's own list has arrived nothing can be said about a
        // saved or filled-in choice: checking it then would clear a good answer.
        if (waiting || loading || loadError || !value || !loaded || loaded.parentId !== parentId) return;

        if (!loaded.rows.some((option) => String(option.value) === String(value))) {
            onChange(field.key, '');
        }
        // The form's change handler is recreated on render; the value and option
        // set determine whether the existing selection still belongs here.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [field.key, loaded, parentId, loading, loadError, waiting, value]);

    const placeholder = waiting
        ? `No ${level === 'state' ? 'country' : 'state'} scope configured`
        : loading
          ? 'Loading…'
          : `Select ${field.label.toLowerCase()}…`;

    return (
        <div>
            <div className="relative">
                <select
                    id={field.key}
                    value={value ?? ''}
                    disabled={disabled || waiting || loading || Boolean(loadError)}
                    onChange={(event) => onChange(field.key, event.target.value)}
                    className={`${control} ${error ? 'border-red-400' : ''}`}
                >
                    <option value="">{placeholder}</option>
                    {options.map((option) => (
                        <option key={option.value} value={option.value}>
                            {option.label}
                        </option>
                    ))}
                </select>

                {loading && (
                    <Loader2 className="w-4 h-4 animate-spin text-gray-400 absolute right-8 top-1/2 -translate-y-1/2 pointer-events-none" />
                )}
            </div>
            {loadError && <p role="alert" className="mt-1 text-xs text-red-600">{loadError}</p>}
        </div>
    );
};

export default LocationField;
