import React, { useEffect, useMemo, useRef, useState } from 'react';
import { fetchLocations } from '../../shared/forms/locations';

const input =
    'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-regx-orange focus:border-regx-orange outline-none';

const MODES = [
    ['all', 'All'],
    ['selected', 'Selected only'],
    ['not_selected', 'All except selected'],
];

const EMPTY_SCOPES = [];
const normalizeIds = (ids) => (Array.isArray(ids) ? ids.map(String) : []);

const LocationOptionsSettings = ({ field, schema, onChange }) => {
    const level = field.type;
    const parentType = level === 'state' ? 'country' : level === 'district' ? 'state' : null;
    const parentField = parentType
        ? (schema.fields || []).find((item) => item.type === parentType && item.enabled !== false)
        : null;
    const settings = field.config?.locationOptions || {};
    const configuredScopes = Array.isArray(settings.scopes) ? settings.scopes : EMPTY_SCOPES;
    const [countries, setCountries] = useState([]);
    const [statesByCountry, setStatesByCountry] = useState({});
    const [optionsByParent, setOptionsByParent] = useState({});
    const [countryQuery, setCountryQuery] = useState('');
    const [childQuery, setChildQuery] = useState('');
    const [loadingCountries, setLoadingCountries] = useState(true);
    const [loadingStates, setLoadingStates] = useState(false);
    const [loadingOptions, setLoadingOptions] = useState({});
    const [loadError, setLoadError] = useState('');
    const requestedOptions = useRef(new Set());
    const statesRequest = useRef(0);
    const mounted = useRef(false);

    const selectedCountryIds = useMemo(
        () => level === 'state'
            ? normalizeIds(configuredScopes.map((scope) => scope.parentId))
            : normalizeIds(settings.scopeCountryIds),
        [level, configuredScopes, settings.scopeCountryIds]
    );
    const selectedParentIds = useMemo(
        () => level === 'district' ? normalizeIds(configuredScopes.map((scope) => scope.parentId)) : selectedCountryIds,
        [level, configuredScopes, selectedCountryIds]
    );

    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);
    useEffect(() => {
        let active = true;
        fetchLocations('country')
            .then((rows) => {
                if (active) setCountries(rows);
            })
            .catch((error) => {
                console.error('[FormBuilder] Could not load countries for location settings:', error);
                if (active) setLoadError('Could not load countries. Check your connection and try again.');
            })
            .finally(() => {
                if (active) setLoadingCountries(false);
            });

        return () => { active = false; };
    }, []);

    useEffect(() => {
        if (level !== 'district' || selectedCountryIds.length === 0) return undefined;

        let active = true;
        const requestId = ++statesRequest.current;
        setLoadingStates(true);
        setLoadError('');

        Promise.all(selectedCountryIds.map(async (countryId) => [
            countryId,
            await fetchLocations('state', countryId),
        ]))
            .then((entries) => {
                if (active) setStatesByCountry(Object.fromEntries(entries));
            })
            .catch((error) => {
                console.error('[FormBuilder] Could not load states for location settings:', error);
                if (active) setLoadError('Could not load states. Check your connection and try again.');
            })
            .finally(() => {
                if (mounted.current && requestId === statesRequest.current) setLoadingStates(false);
            });

        return () => { active = false; };
    }, [level, selectedCountryIds]);

    const childParents = useMemo(() => {
        if (level === 'state') return countries;
        if (level !== 'district') return [];
        return selectedCountryIds.flatMap((countryId) => statesByCountry[countryId] || []);
    }, [level, countries, selectedCountryIds, statesByCountry]);

    useEffect(() => {
        if (level === 'country') return undefined;

        const idsToLoad = selectedParentIds.filter((id) =>
            !optionsByParent[id] && !requestedOptions.current.has(id)
        );
        if (idsToLoad.length === 0) return undefined;

        let active = true;
        idsToLoad.forEach((id) => requestedOptions.current.add(id));
        if (mounted.current) {
            setLoadingOptions((previous) => ({
                ...previous,
                ...Object.fromEntries(idsToLoad.map((id) => [id, true])),
            }));
        }
        setLoadError('');

        Promise.all(idsToLoad.map(async (parentId) => [
            parentId,
            await fetchLocations(level, parentId),
        ]))
            .then((entries) => {
                if (mounted.current) setOptionsByParent((previous) => ({ ...previous, ...Object.fromEntries(entries) }));
            })
            .catch((error) => {
                console.error(`[FormBuilder] Could not load ${level} options:`, error);
                if (active && mounted.current) setLoadError(`Could not load ${level} options. Check your connection and try again.`);
            })
            .finally(() => {
                idsToLoad.forEach((id) => requestedOptions.current.delete(id));
                if (mounted.current) {
                    setLoadingOptions((previous) => {
                        const next = { ...previous };
                        idsToLoad.forEach((id) => delete next[id]);
                        return next;
                    });
                }
            });

        return () => { active = false; };
    }, [level, selectedParentIds, optionsByParent]);

    const commit = (locationOptions) => {
        onChange({
            ...field,
            config: { ...(field.config || {}), locationOptions },
        });
    };

    const setCountryFilter = (patch) => commit({
        ...settings,
        mode: settings.mode || 'all',
        ids: normalizeIds(settings.ids),
        ...patch,
    });

    const toggleCountry = (countryId, checked) => {
        const nextScopes = [...(settings.scopes || [])];
        const existingIndex = nextScopes.findIndex((scope) => String(scope.parentId) === String(countryId));

        if (checked && existingIndex === -1) {
            nextScopes.push({ parentId: String(countryId), mode: 'all', ids: [] });
        } else if (!checked && existingIndex !== -1) {
            nextScopes.splice(existingIndex, 1);
        }

        commit({ ...settings, scopes: nextScopes });
    };

    const toggleScopeCountry = (countryId, checked) => {
        const current = normalizeIds(settings.scopeCountryIds);
        const nextCountries = checked
            ? [...new Set([...current, String(countryId)])]
            : current.filter((id) => id !== String(countryId));
        const validStates = new Set(
            nextCountries.flatMap((id) => (statesByCountry[id] || []).map((state) => String(state.value)))
        );
        const scopes = (settings.scopes || []).filter((scope) => validStates.has(String(scope.parentId)));
        commit({ ...settings, scopeCountryIds: nextCountries, scopes });
    };

    const toggleState = (state, checked) => {
        const currentScopes = [...(settings.scopes || [])];
        const stateId = String(state.value);
        const existingIndex = currentScopes.findIndex((scope) => String(scope.parentId) === stateId);

        if (checked && existingIndex === -1) {
            currentScopes.push({ parentId: stateId, mode: 'all', ids: [] });
        } else if (!checked && existingIndex !== -1) {
            currentScopes.splice(existingIndex, 1);
        }

        commit({ ...settings, scopes: currentScopes });
    };

    const updateScope = (parentId, patch) => {
        const scopes = (settings.scopes || []).map((scope) =>
            String(scope.parentId) === String(parentId)
                ? { ...scope, ...patch, parentId: String(parentId), ids: normalizeIds(patch.ids ?? scope.ids) }
                : scope
        );
        commit({ ...settings, scopes });
    };

    const modeSelect = (value, onSelect) => (
        <select className={input} value={value || 'all'} onChange={(event) => onSelect(event.target.value)}>
            {MODES.map(([mode, label]) => <option key={mode} value={mode}>{label}</option>)}
        </select>
    );

    const visibleCountries = countries.filter((country) =>
        country.label.toLowerCase().includes(countryQuery.trim().toLowerCase())
    );

    const countryFieldOptions = () => (
        <>
            <label className="block text-xs font-medium text-gray-600">Which countries should appear?</label>
            {modeSelect(settings.mode, (mode) => setCountryFilter({ mode }))}
            {settings.mode !== 'all' && (
                <>
                    <input
                        className={input}
                        value={countryQuery}
                        onChange={(event) => setCountryQuery(event.target.value)}
                        placeholder="Find a country"
                    />
                    <OptionList
                        items={visibleCountries}
                        selectedIds={normalizeIds(settings.ids)}
                        loading={loadingCountries}
                        onToggle={(option, checked) => {
                            const ids = normalizeIds(settings.ids);
                            setCountryFilter({
                                ids: checked
                                    ? [...new Set([...ids, String(option.value)])]
                                    : ids.filter((id) => id !== String(option.value)),
                            });
                        }}
                    />
                </>
            )}
        </>
    );

    if (level === 'country') {
        return (
            <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-3 space-y-2">
                <p className="text-xs font-semibold text-gray-700">Country options</p>
                {countryFieldOptions()}
                {loadError && <p className="text-xs text-red-600">{loadError}</p>}
                <p className="text-[11px] text-gray-500">The country field can also be omitted while state/district fields use their configured parent scope.</p>
            </div>
        );
    }

    const configureContext = !parentField || settings.limitParents === true;
    const showParentChoices = !parentField || settings.limitParents === true;
    const selectedScope = (parentId) => (settings.scopes || [])
        .find((scope) => String(scope.parentId) === String(parentId));

    return (
        <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-3 space-y-3">
            <div>
                <p className="text-xs font-semibold text-gray-700">
                    {level === 'state' ? 'State options by country' : 'District options by state'}
                </p>
                <p className="text-[11px] text-gray-500 mt-1">
                    {parentField
                        ? `The ${parentType} field is on this form. Its selected value provides the parent context.`
                        : `No ${parentType} field is on this form. Choose parent locations here; participants will only see ${level} options.`}
                </p>
            </div>

            {parentField && (
                <label className="flex items-start gap-2 text-xs text-gray-700 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={settings.limitParents === true}
                        onChange={(event) => commit({
                            ...settings,
                            limitParents: event.target.checked,
                            ...(event.target.checked ? {} : { scopes: [] }),
                        })}
                        className="w-4 h-4 rounded accent-regx-orange mt-0.5"
                    />
                    <span>Limit to selected {parentType === 'country' ? 'countries' : 'states'} and configure options for each</span>
                </label>
            )}

            {!showParentChoices && (
                <p className="text-[11px] text-gray-500">
                    All valid {level} options are shown under the selected {parentType}.
                </p>
            )}

            {showParentChoices && (
                <>
                    {level === 'district' && (
                        <>
                            <label className="block text-xs font-medium text-gray-600">
                                Choose countries containing the states to configure
                            </label>
                            <input
                                className={input}
                                value={countryQuery}
                                onChange={(event) => setCountryQuery(event.target.value)}
                                placeholder="Find a country"
                            />
                            <OptionList
                                items={visibleCountries}
                                selectedIds={normalizeIds(settings.scopeCountryIds)}
                                loading={loadingCountries}
                                onToggle={(option, checked) => toggleScopeCountry(option.value, checked)}
                            />
                            {loadingStates && <p className="text-xs text-gray-500">Loading states…</p>}
                        </>
                    )}

                    {level === 'state' && (
                        <>
                            <label className="block text-xs font-medium text-gray-600">
                                Select countries to configure
                            </label>
                            <input
                                className={input}
                                value={countryQuery}
                                onChange={(event) => setCountryQuery(event.target.value)}
                                placeholder="Find a country"
                            />
                            <OptionList
                                items={visibleCountries}
                                selectedIds={selectedCountryIds}
                                loading={loadingCountries}
                                onToggle={(option, checked) => toggleCountry(option.value, checked)}
                            />
                        </>
                    )}

                    {level === 'district' && (
                        <>
                            <label className="block text-xs font-medium text-gray-600">Select states to configure</label>
                            <input
                                className={input}
                                value={childQuery}
                                onChange={(event) => setChildQuery(event.target.value)}
                                placeholder="Find a state"
                            />
                            <OptionList
                                items={childParents.filter((state) =>
                                    state.label.toLowerCase().includes(childQuery.trim().toLowerCase())
                                )}
                                selectedIds={selectedParentIds}
                                loading={loadingStates}
                                onToggle={(option, checked) => toggleState(option, checked)}
                                secondaryLabel={(state) => {
                                    const countryId = state.parentValue;
                                    return countries.find((country) => String(country.value) === String(countryId))?.label;
                                }}
                            />
                        </>
                    )}

                    {selectedParentIds.map((parentId) => {
                        const scope = selectedScope(parentId) || { parentId, mode: 'all', ids: [] };
                        const parent = childParents.find((option) => String(option.value) === String(parentId));
                        const available = optionsByParent[parentId] || [];
                        const filteredOptions = available.filter((option) =>
                            option.label.toLowerCase().includes(childQuery.trim().toLowerCase())
                        );

                        return (
                            <div key={parentId} className="border-t border-blue-100 pt-3 space-y-2">
                                <p className="text-xs font-semibold text-gray-700">
                                    {parent?.label || `${parentType} ${parentId}`}
                                </p>
                                {modeSelect(scope.mode, (mode) => updateScope(parentId, { mode }))}
                                {scope.mode !== 'all' && (
                                    <>
                                        <input
                                            className={input}
                                            value={childQuery}
                                            onChange={(event) => setChildQuery(event.target.value)}
                                            placeholder={`Find ${level}s`}
                                        />
                                        <OptionList
                                            items={filteredOptions}
                                            selectedIds={normalizeIds(scope.ids)}
                                            loading={Boolean(loadingOptions[parentId])}
                                            onToggle={(option, checked) => {
                                                const ids = normalizeIds(scope.ids);
                                                updateScope(parentId, {
                                                    ids: checked
                                                        ? [...new Set([...ids, String(option.value)])]
                                                        : ids.filter((id) => id !== String(option.value)),
                                                });
                                            }}
                                        />
                                    </>
                                )}
                            </div>
                        );
                    })}
                </>
            )}

            {loadError && <p className="text-xs text-red-600">{loadError}</p>}
            {configureContext && selectedParentIds.length === 0 && !loadingCountries && (
                <p className="text-xs text-amber-700">
                    Choose at least one {parentType} scope to limit the available {level} options.
                </p>
            )}
        </div>
    );
};

function OptionList({ items, selectedIds, loading, onToggle, secondaryLabel }) {
    if (loading) return <p className="text-xs text-gray-500">Loading locations…</p>;
    if (items.length === 0) return <p className="text-xs text-gray-500">No locations found for this scope.</p>;

    return (
        <div className="max-h-40 overflow-y-auto rounded border border-gray-200 bg-white p-2 space-y-1">
            {items.map((item) => (
                <label key={item.value} className="flex items-start gap-2 text-xs text-gray-700 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={selectedIds.includes(String(item.value))}
                        onChange={(event) => onToggle(item, event.target.checked)}
                        className="w-3.5 h-3.5 rounded accent-regx-orange mt-0.5"
                    />
                    <span>
                        {item.label}
                        {secondaryLabel?.(item) ? (
                            <span className="text-gray-400"> — {secondaryLabel(item)}</span>
                        ) : null}
                    </span>
                </label>
            ))}
        </div>
    );
}

export default LocationOptionsSettings;
