import React, { useState } from 'react';
import {
    Award, Download, Eye, ExternalLink, FileSpreadsheet, IdCard, Image as ImageIcon,
    Loader2, Mail, MoreVertical, Settings, Trash2, Upload, Users,
} from 'lucide-react';
import { collectionState } from '../utils/certificateState';

const TONES = {
    todo: 'bg-amber-50 text-amber-800',
    ready: 'bg-blue-50 text-blue-700',
    done: 'bg-emerald-50 text-emerald-700',
    problem: 'bg-red-50 text-red-700',
    quiet: 'bg-gray-100 text-gray-600',
};

const mainButton =
    'inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors disabled:opacity-50';
const sideButton =
    'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2 py-2 text-xs font-medium text-gray-700 transition-colors hover:border-gray-300 hover:bg-gray-50 disabled:opacity-50';
const menuItem =
    'flex w-full items-center gap-2 px-3.5 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:hover:bg-transparent';

const CertificateCard = ({
    collection, busy, menuOpen, menuRef, onMenu,
    onOpen, onSetup, onPreview, onDownload, onDetails, onTemplate, onUpload, onSend, onDelete,
}) => {
    // The small copy, then the artwork itself, then the icon: whichever is the
    // first that shows (a PDF or a removed file never does).
    const [broken, setBroken] = useState([]);

    const isCertificate = collection.type === 'certificate';
    const TypeIcon = isCertificate ? Award : IdCard;
    const state = collectionState(collection);
    const artwork = [collection.thumbnailUrl, collection.templateUrl].find((url) => url && !broken.includes(url));
    const upToDate = collection.canDownload && !collection.canGenerate;

    const pick = (action) => () => { onMenu(false); action(); };

    return (
        <article className="flex flex-col rounded-xl border border-gray-200 bg-white transition-shadow hover:border-gray-300 hover:shadow-md">
            <button
                type="button"
                onClick={onOpen}
                aria-label={`Open ${collection.name}`}
                className="flex h-32 items-center justify-center overflow-hidden rounded-t-xl border-b border-gray-100 bg-gray-50 p-3 focus-visible:outline-2 focus-visible:outline-regx-orange"
            >
                {artwork ? (
                    <img
                        src={artwork}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="max-h-full max-w-full rounded object-contain shadow-sm"
                        onError={() => setBroken((urls) => [...urls, artwork])}
                    />
                ) : (
                    <TypeIcon className={`h-9 w-9 ${isCertificate ? 'text-orange-300' : 'text-blue-300'}`} />
                )}
            </button>

            <div className="flex flex-1 flex-col p-3">
                <div className="flex items-start gap-1">
                    <div className="min-w-0 flex-1">
                        <p className={`flex items-center gap-1 text-[11px] font-medium ${isCertificate ? 'text-orange-700' : 'text-blue-700'}`}>
                            <TypeIcon className="h-3 w-3" /> {isCertificate ? 'Certificate' : 'ID card'}
                        </p>
                        <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug text-gray-900" title={collection.name}>
                            {collection.name}
                        </h3>
                    </div>

                    <div className="relative -mr-1 shrink-0" ref={menuOpen ? menuRef : null}>
                        <button
                            type="button"
                            onClick={() => onMenu(!menuOpen)}
                            aria-label={`More actions for ${collection.name}`}
                            aria-haspopup="menu"
                            aria-expanded={menuOpen}
                            className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                        >
                            <MoreVertical className="h-5 w-5" />
                        </button>

                        {menuOpen && (
                            <div role="menu" className="absolute right-0 z-50 mt-1 w-52 rounded-xl border border-gray-200 bg-white py-1 shadow-lg">
                                <button type="button" role="menuitem" onClick={pick(onOpen)} className={menuItem}>
                                    <ExternalLink className="h-4 w-4 text-gray-400" /> Open
                                </button>
                                <button type="button" role="menuitem" onClick={pick(onSetup)} className={menuItem}>
                                    <Settings className="h-4 w-4 text-gray-400" /> Edit layout
                                </button>
                                <label role="menuitem" className={`${menuItem} cursor-pointer`}>
                                    <ImageIcon className="h-4 w-4 text-gray-400" /> {collection.hasTemplate ? 'Replace artwork' : 'Upload artwork'}
                                    <input
                                        type="file"
                                        className="sr-only"
                                        accept=".png,.jpg,.jpeg,.pdf,.svg"
                                        onChange={(event) => {
                                            onMenu(false);
                                            onTemplate(event.target.files?.[0]);
                                            event.target.value = '';
                                        }}
                                    />
                                </label>
                                <button type="button" role="menuitem" onClick={pick(onUpload)} className={menuItem}>
                                    <Upload className="h-4 w-4 text-gray-400" /> Upload a sheet
                                </button>
                                <button type="button" role="menuitem" disabled={!collection.isSetUp || busy} onClick={pick(onPreview)} className={menuItem}>
                                    <Eye className="h-4 w-4 text-gray-400" /> Preview
                                </button>
                                {collection.canDownload && (
                                    <>
                                        <button type="button" role="menuitem" disabled={busy} onClick={pick(onDownload)} className={menuItem}>
                                            <Download className="h-4 w-4 text-gray-400" /> {upToDate ? 'Download' : 'Download last batch'}
                                        </button>
                                        <button type="button" role="menuitem" disabled={busy} onClick={pick(onDetails)} className={menuItem}>
                                            <FileSpreadsheet className="h-4 w-4 text-gray-400" /> Download data sheet
                                        </button>
                                    </>
                                )}
                                {/* Only where emailing has been turned on in the layout page. */}
                                {collection.emailEnabled && (
                                    <button type="button" role="menuitem" onClick={pick(onSend)} className={menuItem}>
                                        <Mail className="h-4 w-4 text-gray-400" /> Send to users
                                    </button>
                                )}
                                <button
                                    type="button"
                                    role="menuitem"
                                    onClick={pick(onDelete)}
                                    className="mt-1 flex w-full items-center gap-2 border-t border-gray-100 px-3.5 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                                >
                                    <Trash2 className="h-4 w-4" /> Delete
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {collection.description && (
                    <p className="mt-0.5 line-clamp-1 text-xs text-gray-500" title={collection.description}>{collection.description}</p>
                )}

                <p className="mt-2 flex items-center gap-1 text-xs text-gray-500">
                    <Users className="h-3.5 w-3.5 text-gray-400" />
                    {collection.count.toLocaleString('en-IN')} {collection.count === 1 ? 'person' : 'people'},
                    {collection.split === 'category' ? ' one per category' : ' one each'}
                </p>

                <span className={`mt-2 self-start rounded-md px-2 py-0.5 text-[11px] font-semibold ${TONES[state.tone]}`}>
                    {state.label}
                </span>

                <div className="mt-auto flex gap-2 pt-3">
                    {!collection.isSetUp ? (
                        <button type="button" onClick={onSetup} disabled={busy} className={`${mainButton} bg-regx-orange text-white hover:bg-orange-600`}>
                            {busy ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" /> : <Settings className="h-3.5 w-3.5 shrink-0" />} Set up
                        </button>
                    ) : upToDate ? (
                        <>
                            <button type="button" onClick={onDownload} disabled={busy} className={`${mainButton} bg-emerald-600 text-white hover:bg-emerald-700`}>
                                {busy ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" /> : <Download className="h-3.5 w-3.5 shrink-0" />} Download
                            </button>
                            <button type="button" onClick={onDetails} disabled={busy} title="Certificate numbers and printed details, as an Excel sheet" className={sideButton}>
                                Data sheet
                            </button>
                        </>
                    ) : (
                        <>
                            <button type="button" onClick={onPreview} disabled={busy} title="See one before making them all" className={`${mainButton} bg-regx-orange text-white hover:bg-orange-600`}>
                                {busy ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" /> : <Eye className="h-3.5 w-3.5 shrink-0" />} Preview
                            </button>
                            <button type="button" onClick={onSetup} disabled={busy} title="Change the artwork or move the fields" className={sideButton}>
                                <Settings className="h-3.5 w-3.5 shrink-0" /> Layout
                            </button>
                        </>
                    )}
                </div>
            </div>
        </article>
    );
};

export default CertificateCard;
