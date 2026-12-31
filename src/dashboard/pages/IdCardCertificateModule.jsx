import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
    AlertCircle, Search, X, Trash2, FileSpreadsheet, Upload, IdCard, Award, FolderPlus,
    CheckCircle2, Loader2, Download,
} from 'lucide-react';
import CertificateCard from '../components/CertificateCard';
import { collectionState } from '../utils/certificateState';
import SendCertificatesModal from '../components/SendCertificatesModal';
import toast from 'react-hot-toast';
import { encodeId } from '../../shared/utils/ids';
import api from '../../services/api';
import { loadThemeFont } from '../../forms/themes';
import { readSheet } from '../utils/readSheet';
import {
    createCertificate,
    deleteCertificate,
    fetchCertificateForms,
    generateCertificates,
    refreshCertificates,
    sendCertificateData,
    uploadCertificateTemplate,
} from '../../store/slices/certificateSlice';

// ─────────────────────────────────────────────────────────────
// CONSTANTS & HELPERS
// ─────────────────────────────────────────────────────────────
const PAGE_SIZE = 12;

/**
 * The certificate service speaks in numbers; this page speaks in words.
 *
 * One place for the translation, because getting it wrong in one direction
 * creates an ID card collection that says "certificate" on the card.
 */
const TYPE_TO_API = { certificate: 1, idcard: 2 };
const TYPE_FROM_API = { 1: 'certificate', 2: 'idcard' };
const TYPE_LABEL = { certificate: 'Certificate', idcard: 'ID card' };

/**
 * A collection as the API keeps it, in the shape this page was written for.
 *
 * `public_id` rather than the row id is what every endpoint takes — the numeric
 * id never leaves the server.
 */
const fromApi = (row) => ({
    id: row.public_id,
    name: row.name,
    type: TYPE_FROM_API[Number(row.type)] ?? 'certificate',
    status: row.status || 'draft',
    count: Number(row.recipient_count ?? 0),
    description: row.description || '',
    formId: row.form_id ?? null,
    isSetUp: Boolean(row.is_set_up),
    hasTemplate: Boolean(row.has_template),
    canDownload: Boolean(row.can_download),
    canGenerate: Boolean(row.can_generate),
    templateUrl: row.template_url || null,
    thumbnailUrl: row.thumbnail ? `${api.defaults.baseURL}/${row.thumbnail}` : null,
    emailEnabled: Boolean(Number(row.email_enabled ?? 0)),
    // 'player': one certificate each, all their categories on it. 'category': one per category.
    split: row.split === 'category' ? 'category' : 'player',
});

/** The collection's name as a file name; a name with no Latin letters gets the plain one. */
const fileNameOf = (collection) =>
    collection.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    || (collection.type === 'idcard' ? 'id-cards' : 'certificates');

const PREVIEW_FONT_QUERIES = {
    'Libre Baskerville': 'Libre+Baskerville:wght@400;700',
    MonteCarlo: 'MonteCarlo',
    Kalam: 'Kalam:wght@300;400;700',
    Montserrat: 'Montserrat:wght@400;500;600;700',
    Ubuntu: 'Ubuntu:wght@400;500;700',
    'Dancing Script': 'Dancing+Script:wght@400;500;600;700',
    Pacifico: 'Pacifico',
    'Indie Flower': 'Indie+Flower',
    'Alex Brush': 'Alex+Brush',
    Marcellus: 'Marcellus',
    'Noto Sans Devanagari': 'Noto+Sans+Devanagari:wght@400;500;700',
    'Noto Serif Devanagari': 'Noto+Serif+Devanagari:wght@400;500;700',
};

const previewValue = (variable, data) => {
    const isCode = variable.kind === 'qrcode' || variable.kind === 'barcode';
    const sample = data[isCode ? variable.sourceKey || variable.var_key : variable.var_key];

    if (isCode && variable.payloadMode === 'custom') {
        return variable.payload || 'Enter code value';
    }

    if (sample !== undefined && sample !== null && typeof sample !== 'object' && sample !== '') {
        return String(sample);
    }

    if (variable.kind === 'text' && variable.fallback?.trim()) {
        return variable.fallback.trim();
    }

    if (variable.var_key === 'certificate_number') return 'CERT-2026-0001';
    if (variable.var_key === 'issue_date') {
        return new Date().toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });
    }

    return variable.label || variable.var_key;
};

const normalizePreviewVariables = (variables) => (Array.isArray(variables) ? variables : []).map((variable, index) => {
    const options = variable.options ?? {};
    const kind = options.kind || 'text';

    return {
        placementId: options.placement_id || `preview-${variable.id ?? index}`,
        var_key: variable.var_key,
        label: variable.label || variable.var_key,
        x: Number(variable.x) || 0,
        y: Number(variable.y) || 0,
        font_size: Number(variable.font_size) || 18,
        font_family: variable.font_family || 'Arial',
        color: variable.color || '#111827',
        align: variable.align || 'left',
        kind,
        fit: options.fit === 'cover' ? 'cover' : 'contain',
        payloadMode: options.payload_mode === 'custom' ? 'custom' : 'field',
        payload: String(options.payload ?? ''),
        sourceKey: options.source_key || variable.var_key,
        fallback: String(options.fallback ?? ''),
        w: Number(options.w) || (kind === 'image' ? 25 : kind === 'barcode' ? 40 : 18),
        h: Number(options.h) || (kind === 'image' ? 35 : kind === 'barcode' ? 12 : 18),
    };
});

// ─────────────────────────────────────────────────────────────
// MAIN PAGE
// ─────────────────────────────────────────────────────────────
const IdCardCertificateModule = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const {
        collections: storedCollections,
        status: collectionsStatus,
        error: collectionsError,
        forms: storedForms,
        formsStatus,
    } = useSelector((state) => state.certificates);

    // ── Collections State ──────────────────────────────────────
    const collections = useMemo(() => storedCollections.map(fromApi), [storedCollections]);
    const isLoading = collectionsStatus === 'idle' || collectionsStatus === 'loading';
    const [busyId, setBusyId] = useState(null);
    // The collection whose "Send to users" window is open.
    const [mailTarget, setMailTarget] = useState(null);

    // Forms this account owns, so a collection can be pointed at the people who
    // registered on one. Fetched when the create dialog is first opened.
    const forms = storedForms;

    // ── UI State ───────────────────────────────────────────────
    const [searchQuery, setSearchQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState('all');
    const [currentPage, setCurrentPage] = useState(1);
    const [activeMenuId, setActiveMenuId] = useState(null);
    const menuRef = useRef(null);
    // Creating charges the wallet: held here because a second click can arrive before the button is redrawn.
    const creating = useRef(false);

    // ── Modal States ───────────────────────────────────────────
    const location = useLocation();
    const requestedType = location.state?.create;
    const [createCollectionOpen, setCreateCollectionOpen] = useState(['certificate', 'idcard'].includes(requestedType));
    useEffect(() => {
        if (createCollectionOpen) dispatch(fetchCertificateForms());
    }, [createCollectionOpen, dispatch]);
    const [newCollection, setNewCollection] = useState({ name: '', type: requestedType === 'idcard' ? 'idcard' : 'certificate', description: '', formId: '' });

    const [uploadModalOpen, setUploadModalOpen] = useState(false);
    const [uploadTarget, setUploadTarget] = useState(null); // { collection, mode: 'certificate'|'idcard' }
    const [parsedRows, setParsedRows] = useState([]);
    const [parsedHeaders, setParsedHeaders] = useState([]);
    const [uploadFileName, setUploadFileName] = useState('');
    const [isParsing, setIsParsing] = useState(false);
    const [isUploading, setIsUploading] = useState(false);

    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [selectedCollection, setSelectedCollection] = useState(null);
    const [previewTarget, setPreviewTarget] = useState(null);
    const [previewContent, setPreviewContent] = useState(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [previewWidth, setPreviewWidth] = useState(0);
    const previewCanvasRef = useRef(null);

    // ── Click outside to close menu ────────────────────────────
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setActiveMenuId(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // ── Filtering & Pagination ─────────────────────────────────
    /**
     * Reads the collections back from the server.
     *
     * Called after anything that changes one rather than patching the row in
     * place: status moves on the certificate service's schedule, not ours, and
     * a locally-guessed "generated" that turns out to be "failed" is worse than
     * a second request.
     */
    useEffect(() => {
        dispatch(refreshCertificates());
    }, [dispatch]);

    useEffect(() => {
        if (collectionsError && collectionsStatus === 'failed') {
            toast.error(collectionsError);
        }
    }, [collectionsError, collectionsStatus]);

    // Never fails the action before it: a list that cannot be read again shows its own message.
    const load = () => dispatch(refreshCertificates());

    const errorMessage = (error, fallback) =>
        error?.response?.data?.message || error?.message || (typeof error === 'string' ? error : fallback);

    const counts = useMemo(() => ({
        all: collections.length,
        certificate: collections.filter((c) => c.type === 'certificate').length,
        idcard: collections.filter((c) => c.type === 'idcard').length,
    }), [collections]);

    const filteredCollections = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();

        return collections.filter((c) => (
            (typeFilter === 'all' || c.type === typeFilter)
            && (!q || [c.name, c.description, TYPE_LABEL[c.type], collectionState(c).label]
                .some((text) => text.toLowerCase().includes(q)))
        ));
    }, [collections, searchQuery, typeFilter]);

    const totalPages = Math.max(1, Math.ceil(filteredCollections.length / PAGE_SIZE));

    useEffect(() => {
        if (currentPage > totalPages) setCurrentPage(totalPages);
    }, [currentPage, totalPages]);

    const paginatedCollections = filteredCollections.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE
    );

    const rangeStart = filteredCollections.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
    const rangeEnd = Math.min(currentPage * PAGE_SIZE, filteredCollections.length);

    // ── Handlers ───────────────────────────────────────────────
    /** Forgets "open the create box" too, or a refresh would open it again. */
    const closeCreate = () => {
        setCreateCollectionOpen(false);
        if (location.state?.create) navigate(location.pathname, { replace: true, state: null });
    };

    const openCreate = (type) => {
        setNewCollection((current) => ({ ...current, type }));
        setCreateCollectionOpen(true);
    };

    /**
     * Creates the collection here and in the certificate service at once — the
     * server does both, so a collection that exists on one side and not the
     * other is not a state this page can produce.
     */
    const handleCreateCollection = async () => {
        if (!newCollection.name.trim()) {
            toast.error('Collection name is required.');
            return;
        }
        if (creating.current) return;

        creating.current = true;
        setBusyId('create');

        try {
            await dispatch(createCertificate({
                name: newCollection.name.trim(),
                description: newCollection.description.trim() || null,
                type: TYPE_TO_API[newCollection.type] ?? 1,
                form_id: newCollection.formId || null,
            })).unwrap();

            toast.success('Collection created.');
            closeCreate();
            setNewCollection({ name: '', type: 'certificate', description: '', formId: '' });
            await load();
        } catch (error) {
            toast.error(errorMessage(error, 'Could not create the collection.'));
        } finally {
            creating.current = false;
            setBusyId(null);
        }
    };

    const handleDeleteCollection = async () => {
        if (!selectedCollection) return;

        setBusyId(selectedCollection.id);

        try {
            await dispatch(deleteCertificate(selectedCollection.id)).unwrap();
            toast.success('Collection deleted.');
            setDeleteModalOpen(false);
            setSelectedCollection(null);
            await load();
        } catch (error) {
            toast.error(errorMessage(error, 'Could not delete the collection.'));
        } finally {
            setBusyId(null);
        }
    };

    /** The template the certificates are drawn on. */
    const handleTemplate = async (collection, file) => {
        if (!file) return;

        setBusyId(collection.id);

        const body = new FormData();
        body.append('template', file);

        try {
            await dispatch(uploadCertificateTemplate({ id: collection.id, body })).unwrap();
            toast.success('Template uploaded.');
            await load();
        } catch (error) {
            toast.error(errorMessage(error, 'Could not upload the template.'));
        } finally {
            setBusyId(null);
        }
    };

    /**
     * Renders them.
     *
     * Sends the recipients first: with no rows given the server takes everyone
     * on the attached form, which is the normal case and the reason this lives
     * in RegX rather than in the certificate service. A collection with no form
     * already has its people: the sheet that was uploaded.
     */
    const handleGenerateNow = async (collection, rows = null) => {
        setBusyId(collection.id);

        try {
            if (rows || collection.formId) {
                const sent = await dispatch(sendCertificateData({ id: collection.id, rows })).unwrap();

                toast.success(sent.message || 'Recipients sent.');
            }

            const result = await dispatch(generateCertificates(collection.id)).unwrap();

            toast.success(result.message || 'Certificates generated.');
            await load();
            setPreviewTarget(null);
            setPreviewContent(null);

            return true;
        } catch (error) {
            toast.error(errorMessage(error, 'Could not generate the certificates.'));

            return false;
        } finally {
            setBusyId(null);
        }
    };

    const handlePreview = async (collection) => {
        setPreviewTarget(collection);
        setPreviewContent(null);
        setPreviewLoading(true);
        setPreviewWidth(0);

        try {
            const response = await api.get(`/certificates/${collection.id}/variables`);
            const data = response?.data ?? {};

            if (!data.templateUrl) {
                throw new Error('Upload the artwork and finish the layout before previewing.');
            }

            const variables = normalizePreviewVariables(data.variables);

            setPreviewContent({
                templateUrl: data.templateUrl,
                previewData: data.previewData ?? {},
                variables,
                page: data.page ?? { width: 297, height: 210 },
            });
        } catch (error) {
            setPreviewTarget(null);
            toast.error(errorMessage(error, 'Could not load the preview.'));
        } finally {
            setPreviewLoading(false);
        }
    };

    const closePreview = () => {
        if (previewTarget && busyId === previewTarget.id) return;
        setPreviewTarget(null);
        setPreviewContent(null);
    };

    useEffect(() => {
        if (!previewCanvasRef.current || typeof ResizeObserver === 'undefined') return undefined;

        const observer = new ResizeObserver(([entry]) => {
            setPreviewWidth(entry.contentRect.width);
        });
        observer.observe(previewCanvasRef.current);

        return () => observer.disconnect();
    }, [previewTarget, previewContent]);

    useEffect(() => {
        previewContent?.variables.forEach(({ font_family: fontFamily }) => {
            const font = PREVIEW_FONT_QUERIES[fontFamily];
            if (!font) return;

            loadThemeFont({
                key: `certificate-${fontFamily.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
                font,
            });
        });
    }, [previewContent]);

    /**
     * The whole batch as one file.
     *
     * Fetched through our own API rather than linked to directly: the
     * credentials for the certificate service live on the server and must not
     * be handed to a browser.
     */
    const handleDownload = async (collection) => {
        setBusyId(collection.id);

        try {
            const blob = await api.get(`/certificates/${collection.id}/download`, { responseType: 'blob' });

            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');

            link.href = url;
            link.download = `${fileNameOf(collection)}.${blob.type.includes('zip') ? 'zip' : 'pdf'}`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (error) {
            // The reason arrives as a file too, because a file is what was asked for.
            const reply = await error?.response?.data?.text?.().then(JSON.parse).catch(() => null);
            toast.error(reply?.message || 'Could not download the file. Please try again.');
        } finally {
            setBusyId(null);
        }
    };

    const handleDownloadDetails = async (collection, variables = null) => {
        setBusyId(collection.id);

        try {
            let exportVariables = variables;
            if (!exportVariables) {
                const setup = await api.get(`/certificates/${collection.id}/variables`);
                exportVariables = normalizePreviewVariables(setup?.data?.variables);
            }

            if (!exportVariables.some((variable) => variable.var_key === 'certificate_number')) {
                throw new Error('Add the certificate number field to this layout before exporting details.');
            }

            const response = await api.get(`/certificates/${collection.id}/generated?include_data=1`);
            const files = response?.data?.generated?.files ?? [];

            if (!Array.isArray(files) || files.length === 0) {
                throw new Error('Generate certificates first to download their details.');
            }

            const orderedVariables = [
                ...exportVariables.filter((variable) => variable.var_key === 'certificate_number'),
                ...exportVariables.filter((variable) => variable.var_key !== 'certificate_number'),
            ];
            const seenColumns = new Set();
            const columns = orderedVariables.reduce((result, variable) => {
                const isCode = variable.kind === 'qrcode' || variable.kind === 'barcode';
                const isCustomCode = isCode && variable.payloadMode === 'custom';
                const key = isCustomCode
                    ? `custom:${variable.placementId}`
                    : isCode ? variable.sourceKey || variable.var_key : variable.var_key;

                if (!key || seenColumns.has(key)) return result;
                seenColumns.add(key);
                result.push({
                    key,
                    label: isCustomCode
                        ? `${variable.label} (code value)`
                        : variable.label || variable.var_key,
                    value: isCustomCode ? variable.payload : undefined,
                    kind: variable.kind,
                });

                return result;
            }, []);

            const rows = files.map((file) => columns.map((column) => {
                if (column.value !== undefined) return column.value;

                let value = file.data_snapshot?.[column.key];
                if (value === undefined || value === null) {
                    if (column.key === 'certificate_number') value = file.certificate_number;
                    else if (column.key === 'reference') value = file.reference;
                }

                if (Array.isArray(value)) {
                    return value.map((item) => item?.name ?? item).join('; ');
                }
                if (value && typeof value === 'object') {
                    return value.name ?? value.value ?? '';
                }

                return value ?? '';
            }));
            const ExcelJS = (await import('exceljs')).default;
            const workbook = new ExcelJS.Workbook();
            workbook.creator = 'RegX';
            workbook.created = new Date();

            const worksheet = workbook.addWorksheet('Certificate Details', {
                views: [{ state: 'frozen', ySplit: 1 }],
            });
            worksheet.addRow(columns.map((column) => column.label));
            rows.forEach((row) => worksheet.addRow(row));

            const header = worksheet.getRow(1);
            header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
            header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEC4D2D' } };
            worksheet.autoFilter = {
                from: { row: 1, column: 1 },
                to: { row: worksheet.rowCount, column: worksheet.columnCount },
            };
            worksheet.columns = columns.map((column, index) => {
                const longest = rows.reduce(
                    (max, row) => Math.max(max, String(row[index] ?? '').length),
                    String(column.label).length
                );

                return { width: Math.min(Math.max(longest + 2, 12), 40) };
            });

            const buffer = await workbook.xlsx.writeBuffer();
            const blob = new Blob([buffer], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');

            link.href = url;
            link.download = `${fileNameOf(collection)}-details.xlsx`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (error) {
            toast.error(errorMessage(error, 'Could not download certificate details.'));
        } finally {
            setBusyId(null);
        }
    };

    const openUploadModal = (collection) => {
        setUploadTarget(collection);
        setParsedRows([]);
        setParsedHeaders([]);
        setUploadFileName('');
        setUploadModalOpen(true);
        setActiveMenuId(null);
    };

    const handleFileChange = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;

        setUploadFileName(file.name);
        setParsedRows([]);
        setParsedHeaders([]);
        setIsParsing(true);

        try {
            const { headers, rows } = await readSheet(file);
            // A column needs a name to be printed, and the first of two with the same name wins.
            const columns = headers
                .map((name, index) => ({ name, index }))
                .filter(({ name, index }) => name !== '' && headers.indexOf(name) === index);

            if (rows.length === 0 || columns.length === 0) {
                toast.error('No rows found. Put the column names in the first row and one person on each row below.');
                return;
            }

            setParsedHeaders(columns.map(({ name }) => name));
            setParsedRows(rows.map((cells) => Object.fromEntries(columns.map(({ name, index }) => [name, cells[index]]))));
        } catch {
            toast.error('Could not read that file. Use .xlsx or .csv with the column names in the first row.');
        } finally {
            setIsParsing(false);
        }
    };

    // On a form's collection, Generate takes the people on the form, so a sheet
    // is only used by generating from it there and then.
    const generatesFromSheet = Boolean(uploadTarget?.formId && uploadTarget.isSetUp);

    /** Sends the rows that were read out of the spreadsheet. */
    const handleUpload = async () => {
        if (parsedRows.length === 0 || isUploading) return;

        setIsUploading(true);

        try {
            if (generatesFromSheet) {
                if (await handleGenerateNow(uploadTarget, parsedRows)) setUploadModalOpen(false);
                return;
            }

            const response = await dispatch(sendCertificateData({ id: uploadTarget.id, rows: parsedRows })).unwrap();

            toast.success(response.message || `${parsedRows.length} people sent.`);
            setUploadModalOpen(false);
            await load();
        } catch (error) {
            toast.error(errorMessage(error, 'Could not send the sheet.'));
        } finally {
            setIsUploading(false);
        }
    };

    // Escape closes whichever box is open, unless it is in the middle of something.
    useEffect(() => {
        const onKey = (event) => {
            if (event.key !== 'Escape' || busyId || isUploading) return;
            if (activeMenuId) setActiveMenuId(null);
            else if (previewTarget) closePreview();
            else if (createCollectionOpen) closeCreate();
            else if (uploadModalOpen) setUploadModalOpen(false);
            else if (deleteModalOpen) setDeleteModalOpen(false);
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    });

    // ── Render ─────────────────────────────────────────────────
    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 font-display">
                        ID Cards & Certificates
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Upload your artwork, place the names on it, then make one for everybody at once.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => openCreate(typeFilter === 'idcard' ? 'idcard' : 'certificate')}
                    className="flex items-center justify-center gap-2 bg-regx-orange hover:bg-orange-600 text-white px-4 py-2.5 rounded-lg font-medium transition-colors shrink-0"
                >
                    <FolderPlus className="w-5 h-5" />
                    Create collection
                </button>
            </div>

            {/* Main Card */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm">
                {/* Toolbar */}
                <div className="p-4 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
                        {[['all', 'All'], ['certificate', 'Certificates'], ['idcard', 'ID cards']].map(([key, label]) => (
                            <button
                                key={key}
                                type="button"
                                aria-pressed={typeFilter === key}
                                onClick={() => { setTypeFilter(key); setCurrentPage(1); }}
                                className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${typeFilter === key
                                    ? 'border-regx-orange bg-orange-50 text-regx-orange'
                                    : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                                    }`}
                            >
                                {label} <span className="ml-0.5 tabular-nums opacity-70">{counts[key]}</span>
                            </button>
                        ))}
                    </div>
                    <div className="relative w-full sm:max-w-xs">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            type="search"
                            value={searchQuery}
                            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                            aria-label="Search collections"
                            placeholder="Search collections"
                            className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-regx-orange/20 focus:border-regx-orange transition-all"
                        />
                    </div>
                </div>

                {/* Grid */}
                <div className="p-4 min-h-[300px]">
                    {collections.length === 0 && isLoading ? (
                        <div role="status" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                            <span className="sr-only">Loading your collections</span>
                            {Array.from({ length: 4 }, (_, index) => (
                                <div key={index} aria-hidden="true" className="animate-pulse rounded-xl border border-gray-200">
                                    <div className="h-32 rounded-t-xl bg-gray-100" />
                                    <div className="space-y-3 p-3">
                                        <div className="h-3 w-3/4 rounded bg-gray-100" />
                                        <div className="h-3 w-1/2 rounded bg-gray-100" />
                                        <div className="h-8 rounded-lg bg-gray-100" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : collections.length === 0 && collectionsStatus === 'failed' ? (
                        <div className="py-16 text-center">
                            <AlertCircle className="mx-auto h-8 w-8 text-red-400" />
                            <p className="mt-3 text-sm font-semibold text-gray-900">Your collections could not be loaded</p>
                            <p className="mt-1 text-sm text-gray-500">Nothing has been lost. Check your connection and try again.</p>
                            <button type="button" onClick={load} className="mt-4 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
                                Try again
                            </button>
                        </div>
                    ) : collections.length === 0 ? (
                        <div className="py-14 text-center">
                            <Award className="mx-auto h-9 w-9 text-orange-300" />
                            <p className="mt-3 text-sm font-semibold text-gray-900">No collections yet</p>
                            <p className="mx-auto mt-1 max-w-sm text-sm text-gray-500">
                                A collection is one design, printed for everybody on a form or a sheet. What do you want to make first?
                            </p>
                            <div className="mt-4 flex flex-wrap justify-center gap-2">
                                <button type="button" onClick={() => openCreate('certificate')} className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
                                    <Award className="h-4 w-4 text-orange-500" /> Certificates
                                </button>
                                <button type="button" onClick={() => openCreate('idcard')} className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
                                    <IdCard className="h-4 w-4 text-blue-500" /> ID cards
                                </button>
                            </div>
                        </div>
                    ) : filteredCollections.length === 0 ? (
                        <div className="py-16 text-center">
                            <p className="text-sm font-semibold text-gray-900">
                                {searchQuery.trim() ? 'No collections match your search' : `No ${typeFilter === 'idcard' ? 'ID cards' : 'certificates'} yet`}
                            </p>
                            <button
                                type="button"
                                onClick={() => { setSearchQuery(''); setTypeFilter('all'); }}
                                className="mt-2 text-sm font-medium text-regx-orange hover:underline"
                            >
                                Show all collections
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                            {paginatedCollections.map((collection) => (
                                <CertificateCard
                                    key={collection.id}
                                    collection={collection}
                                    busy={busyId === collection.id}
                                    menuOpen={activeMenuId === collection.id}
                                    menuRef={menuRef}
                                    onMenu={(open) => setActiveMenuId(open ? collection.id : null)}
                                    onOpen={() => navigate(`/dashboard/certificates/collection/${encodeId(collection.id)}`)}
                                    onSetup={() => navigate(`/dashboard/certificates/setup/${encodeId(collection.id)}`)}
                                    onPreview={() => handlePreview(collection)}
                                    onDownload={() => handleDownload(collection)}
                                    onDetails={() => handleDownloadDetails(collection)}
                                    onTemplate={(file) => handleTemplate(collection, file)}
                                    onUpload={() => openUploadModal(collection)}
                                    onSend={() => setMailTarget(collection)}
                                    onDelete={() => { setSelectedCollection(collection); setDeleteModalOpen(true); }}
                                />
                            ))}
                        </div>
                    )}
                </div>

                {/* Pagination */}
                {filteredCollections.length > 0 && (
                    <div className="px-4 py-3 border-t border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <p className="text-xs text-gray-500">
                            Showing <span className="font-medium text-gray-700">{rangeStart}–{rangeEnd}</span> of{' '}
                            <span className="font-medium text-gray-700">{filteredCollections.length}</span>
                        </p>
                        {totalPages > 1 && (
                            <div className="flex flex-wrap items-center gap-1">
                                <button
                                    type="button"
                                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                    disabled={currentPage === 1}
                                    className="px-2.5 py-1.5 rounded-lg text-sm text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:hover:bg-transparent transition-colors"
                                >
                                    Previous
                                </button>
                                {Array.from({ length: totalPages }).map((_, i) => (
                                    <button
                                        key={i}
                                        type="button"
                                        aria-current={currentPage === i + 1 ? 'page' : undefined}
                                        onClick={() => setCurrentPage(i + 1)}
                                        className={`w-8 h-8 rounded-lg text-sm font-medium transition-colors ${currentPage === i + 1
                                            ? 'bg-regx-orange text-white'
                                            : 'text-gray-600 hover:bg-gray-100'
                                            }`}
                                    >
                                        {i + 1}
                                    </button>
                                ))}
                                <button
                                    type="button"
                                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                    disabled={currentPage === totalPages}
                                    className="px-2.5 py-1.5 rounded-lg text-sm text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:hover:bg-transparent transition-colors"
                                >
                                    Next
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {previewTarget && (
                <div
                    className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4 py-6"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) closePreview();
                    }}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="certificate-preview-title"
                        className="bg-white rounded-2xl w-full max-w-5xl max-h-[92vh] overflow-hidden shadow-2xl flex flex-col"
                    >
                        <div className="flex items-center justify-between gap-4 p-4 border-b border-gray-100 shrink-0">
                            <div className="flex items-center gap-3 min-w-0">
                                <span className={`p-2 rounded-xl ${previewTarget.type === 'idcard' ? 'bg-blue-50 text-blue-600' : 'bg-orange-50 text-orange-600'}`}>
                                    {previewTarget.type === 'idcard'
                                        ? <IdCard className="w-5 h-5" />
                                        : <Award className="w-5 h-5" />}
                                </span>
                                <div className="min-w-0">
                                    <h2 id="certificate-preview-title" className="font-bold text-gray-900 truncate">
                                        Preview · {previewTarget.name}
                                    </h2>
                                    <p className="text-xs text-gray-500">
                                        Review one sample before generating the full collection.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={closePreview}
                                disabled={busyId === previewTarget.id}
                                aria-label="Close preview"
                                className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg disabled:opacity-40"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-4 sm:p-6 overflow-y-auto">
                            {previewLoading && (
                                <div className="min-h-64 flex items-center justify-center gap-2 text-sm text-gray-500">
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    Preparing one-item preview…
                                </div>
                            )}

                            {!previewLoading && previewContent && (
                                <div className="space-y-3">
                                    <p className="text-xs text-gray-500">
                                        This is a sample only; previewing does not create or replace generated files.
                                    </p>
                                    <div className="flex justify-center rounded-xl bg-gray-50 border border-gray-200 p-3 sm:p-5 overflow-auto">
                                        <div
                                            ref={previewCanvasRef}
                                            className="relative w-full rounded-lg overflow-hidden border border-gray-200 bg-white shadow-sm"
                                            style={{
                                                aspectRatio: `${previewContent.page.width} / ${previewContent.page.height}`,
                                                maxWidth: previewContent.page.width >= previewContent.page.height ? 960 : 520,
                                            }}
                                        >
                                            <img
                                                src={previewContent.templateUrl}
                                                alt=""
                                                className="absolute inset-0 w-full h-full object-contain"
                                            />
                                            {previewContent.variables.map((variable) => {
                                                const sample = previewContent.previewData[variable.var_key];
                                                const samplePhoto = variable.kind === 'image' && sample?._type === 'image'
                                                    ? sample
                                                    : null;
                                                const page = previewContent.page;
                                                const width = previewWidth || 600;
                                                const fontSize = variable.font_size * (25.4 / 72) * (width / Math.max(1, page.width));
                                                const isImage = variable.kind === 'image';

                                                return (
                                                    <div
                                                        key={variable.placementId}
                                                        style={{
                                                            left: `${variable.x}%`,
                                                            top: `${variable.y}%`,
                                                            color: variable.color,
                                                            fontFamily: variable.font_family === 'Georgia' ? 'Times New Roman' : variable.font_family,
                                                            fontSize: `${fontSize}px`,
                                                            lineHeight: 1,
                                                            transform: `translate(${isImage ? '-50%' : variable.align === 'center' ? '-50%' : variable.align === 'right' ? '-100%' : '0'}, -50%)`,
                                                        }}
                                                        className="absolute whitespace-nowrap"
                                                    >
                                                        {variable.kind === 'text' ? (
                                                            previewValue(variable, previewContent.previewData)
                                                        ) : (
                                                            <span
                                                                className="relative flex items-center justify-center overflow-hidden text-[9px] text-gray-600 bg-white/70"
                                                                style={{
                                                                    width: `${Math.max(14, (variable.w / 100) * width)}px`,
                                                                    height: `${Math.max(10, (variable.h / 100) * width * (page.height / page.width))}px`,
                                                                    backgroundImage: samplePhoto?.url
                                                                        ? undefined
                                                                        : 'repeating-linear-gradient(45deg, rgba(17,24,39,.12) 0 3px, transparent 3px 6px)',
                                                                    border: '1px solid rgba(17,24,39,.35)',
                                                                }}
                                                            >
                                                                {samplePhoto?.url ? (
                                                                    <img
                                                                        src={samplePhoto.url}
                                                                        alt=""
                                                                        className="absolute inset-0 w-full h-full"
                                                                        style={{ objectFit: variable.fit }}
                                                                    />
                                                                ) : (
                                                                    variable.kind === 'qrcode'
                                                                        ? 'QR'
                                                                        : variable.kind === 'barcode' ? '|||' : 'PHOTO'
                                                                )}
                                                            </span>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                    <p className="text-[11px] text-gray-500 text-center">
                                        {previewContent.page.width} × {previewContent.page.height} mm · one sample
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="flex flex-col-reverse sm:flex-row sm:justify-between sm:items-center gap-3 p-4 bg-gray-50 border-t border-gray-100 shrink-0">
                            <button
                                type="button"
                                onClick={closePreview}
                                disabled={busyId === previewTarget.id}
                                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-40"
                            >
                                Close
                            </button>
                            <div className="flex flex-col-reverse sm:flex-row gap-2">
                                {previewTarget.canDownload && (
                                    <button
                                        type="button"
                                        onClick={() => handleDownload(previewTarget)}
                                        disabled={previewLoading || busyId === previewTarget.id}
                                        className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 disabled:opacity-40"
                                    >
                                        {busyId === previewTarget.id
                                            ? <Loader2 className="w-4 h-4 animate-spin" />
                                            : <Download className="w-4 h-4" />}
                                        Download previous batch
                                    </button>
                                )}
                                {previewContent?.variables.some((variable) => variable.var_key === 'certificate_number') && (
                                    <button
                                        type="button"
                                        onClick={() => handleDownloadDetails(previewTarget, previewContent.variables)}
                                        disabled={!previewTarget.canDownload || previewLoading || busyId === previewTarget.id}
                                        title={previewTarget.canDownload
                                            ? 'Download the certificate number and fields printed on each generated item'
                                            : 'Generate the collection before downloading its details'}
                                        className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 disabled:opacity-40"
                                    >
                                        {busyId === previewTarget.id
                                            ? <Loader2 className="w-4 h-4 animate-spin" />
                                            : <FileSpreadsheet className="w-4 h-4" />}
                                        Download details sheet
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => handleGenerateNow(previewTarget)}
                                    disabled={previewLoading || !previewContent || busyId === previewTarget.id || (!previewTarget.formId && previewTarget.count === 0)}
                                    title={!previewTarget.formId && previewTarget.count === 0 ? 'Upload a sheet of people first' : undefined}
                                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-regx-orange rounded-lg hover:bg-orange-600 disabled:opacity-40 disabled:hover:bg-regx-orange"
                                >
                                    {busyId === previewTarget.id
                                        ? <Loader2 className="w-4 h-4 animate-spin" />
                                        : <Award className="w-4 h-4" />}
                                    {previewTarget.canDownload ? 'Regenerate all' : 'Generate all'} {previewTarget.type === 'idcard' ? 'ID cards' : 'certificates'}
                                </button>
                            </div>
                        </div>
                    </section>
                </div>
            )}

            {/* ═══════════════════════════════════════════════════
                CREATE COLLECTION MODAL
            ═══════════════════════════════════════════════════ */}
            {createCollectionOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm px-4">
                    <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
                        <div className="flex justify-between items-center p-4 border-b border-gray-100">
                            <h3 className="font-bold text-gray-900 text-lg">Create collection</h3>
                            <button type="button" aria-label="Close" onClick={closeCreate} disabled={busyId === 'create'} className="text-gray-400 hover:text-gray-600">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-5 space-y-4">
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">Collection Name</label>
                                <input
                                    type="text"
                                    value={newCollection.name}
                                    onChange={(e) => setNewCollection({ ...newCollection, name: e.target.value })}
                                    placeholder="e.g., Annual Sports Meet 2025"
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-regx-orange focus:ring-1 focus:ring-regx-orange"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">Type</label>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => setNewCollection({ ...newCollection, type: 'certificate' })}
                                        className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border transition-colors ${newCollection.type === 'certificate'
                                            ? 'bg-orange-50 text-orange-600 border-orange-300'
                                            : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
                                            }`}
                                    >
                                        <Award className="w-4 h-4" /> Certificate
                                    </button>
                                    <button
                                        onClick={() => setNewCollection({ ...newCollection, type: 'idcard' })}
                                        className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border transition-colors ${newCollection.type === 'idcard'
                                            ? 'bg-blue-50 text-blue-600 border-blue-300'
                                            : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
                                            }`}
                                    >
                                        <IdCard className="w-4 h-4" /> ID Card
                                    </button>
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">Description (optional)</label>
                                <textarea
                                    value={newCollection.description}
                                    onChange={(e) => setNewCollection({ ...newCollection, description: e.target.value })}
                                    rows={3}
                                    placeholder="Brief description of this collection..."
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-regx-orange focus:ring-1 focus:ring-regx-orange resize-none"
                                />
                            </div>

                            {/*
                              * Which form the recipients come from. This is the
                              * reason certificates live in RegX rather than being
                              * done in the certificate service directly — the
                              * people are already here, so nobody has to export a
                              * spreadsheet and import it again.
                              */}
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">
                                    Make these for
                                </label>
                                <select
                                    value={newCollection.formId || ''}
                                    onChange={(e) => setNewCollection({ ...newCollection, formId: e.target.value })}
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white outline-none focus:border-regx-orange focus:ring-1 focus:ring-regx-orange"
                                >
                                    <option value="">{formsStatus === 'loading' ? 'Loading your forms…' : 'People in a sheet I will upload'}</option>
                                    {forms.map((form) => (
                                        <option key={form.id} value={form.id}>
                                            {form.name}
                                            {form.submission_count ? ` — ${form.submission_count} registered` : ''}
                                        </option>
                                    ))}
                                </select>
                                <p className="text-[11px] text-gray-500 mt-1">
                                    {newCollection.formId
                                        ? 'Everyone registered on that form, minus anyone hidden — and on a form that needs approving, only the approved ones.'
                                        : formsStatus === 'failed'
                                            ? 'Your forms could not be loaded. Close this box and open it again to retry.'
                                            : 'If people registered on a form, choose it now. It cannot be added later.'}
                                </p>
                            </div>
                        </div>
                        <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={closeCreate}
                                disabled={busyId === 'create'}
                                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleCreateCollection}
                                disabled={busyId === 'create'}
                                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-regx-orange rounded-lg hover:bg-orange-600 disabled:opacity-60"
                            >
                                {busyId === 'create' && <Loader2 className="w-4 h-4 animate-spin" />}
                                {busyId === 'create' ? 'Creating…' : 'Create'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ═══════════════════════════════════════════════════
                UPLOAD MODAL (Excel / CSV)
            ═══════════════════════════════════════════════════ */}
            {uploadModalOpen && uploadTarget && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm px-4 py-8">
                    <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden shadow-2xl flex flex-col">
                        <div className="flex justify-between items-center p-4 border-b border-gray-100 shrink-0">
                            <div>
                                <h3 className="font-bold text-gray-900 text-lg">
                                    Upload a sheet of people
                                </h3>
                                <p className="text-xs text-gray-500 mt-0.5">{uploadTarget.name}</p>
                            </div>
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={() => setUploadModalOpen(false)}
                                disabled={isUploading}
                                className="text-gray-400 hover:text-gray-600"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 overflow-y-auto">
                            {uploadTarget.formId && (
                                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                                    This collection is made for the people on its form. {generatesFromSheet
                                        ? 'Continuing makes this batch for the people in your sheet instead. The next time you generate from the preview, it goes back to the form.'
                                        : 'Finish its layout first, then come back here to make a batch from a sheet.'}
                                </p>
                            )}

                            {/* File Drop Area */}
                            <label className="block">
                                <div className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center hover:border-regx-orange hover:bg-orange-50/30 transition-colors cursor-pointer">
                                    <FileSpreadsheet className="w-10 h-10 text-gray-400 mx-auto mb-3" />
                                    <p className="text-sm font-medium text-gray-700">
                                        {uploadFileName || 'Choose an Excel or CSV file'}
                                    </p>
                                    <p className="text-xs text-gray-500 mt-1">
                                        .xlsx or .csv, with the column names in the first row and one person on each row
                                    </p>
                                    <input
                                        type="file"
                                        accept=".csv,.xlsx"
                                        onChange={handleFileChange}
                                        className="hidden"
                                    />
                                </div>
                            </label>

                            {/* Parsing State */}
                            {isParsing && (
                                <div className="flex items-center justify-center gap-2 py-6 text-gray-500">
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    <span className="text-sm">Reading the file…</span>
                                </div>
                            )}

                            {/* Preview Table */}
                            {!isParsing && parsedRows.length > 0 && (
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <CheckCircle2 className="w-5 h-5 text-green-600" />
                                            <p className="text-sm font-medium text-gray-900">
                                                {parsedRows.length} {parsedRows.length === 1 ? 'person' : 'people'} found
                                            </p>
                                        </div>
                                        <span className="text-xs text-gray-500">
                                            {parsedHeaders.length} {parsedHeaders.length === 1 ? 'column' : 'columns'}
                                        </span>
                                    </div>

                                    <div className="border border-gray-200 rounded-xl overflow-hidden">
                                        <div className="overflow-x-auto max-h-[320px]">
                                            <table className="w-full text-sm">
                                                <thead className="bg-gray-50 sticky top-0">
                                                    <tr>
                                                        <th className="px-3 py-2 text-left text-[11px] font-semibold text-gray-600 uppercase tracking-wider border-b border-gray-200">
                                                            #
                                                        </th>
                                                        {parsedHeaders.map((h, i) => (
                                                            <th key={i} className="px-3 py-2 text-left text-[11px] font-semibold text-gray-600 uppercase tracking-wider border-b border-gray-200 whitespace-nowrap">
                                                                {h}
                                                            </th>
                                                        ))}
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {parsedRows.slice(0, 50).map((row, idx) => (
                                                        <tr key={idx} className="hover:bg-orange-50/30">
                                                            <td className="px-3 py-2 text-xs text-gray-400 border-b border-gray-100">
                                                                {idx + 1}
                                                            </td>
                                                            {parsedHeaders.map((h, i) => (
                                                                <td key={i} className="px-3 py-2 text-xs text-gray-700 border-b border-gray-100 whitespace-nowrap">
                                                                    {String(row[h] ?? '')}
                                                                </td>
                                                            ))}
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                        {parsedRows.length > 50 && (
                                            <div className="px-3 py-2 bg-gray-50 text-center text-xs text-gray-500 border-t border-gray-200">
                                                Showing first 50 of {parsedRows.length} rows
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                        </div>

                        <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-between items-center gap-3 shrink-0">
                            <button
                                type="button"
                                onClick={() => setUploadModalOpen(false)}
                                disabled={isUploading}
                                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-60"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleUpload}
                                disabled={isUploading || parsedRows.length === 0 || Boolean(uploadTarget.formId && !uploadTarget.isSetUp)}
                                className="px-4 py-2 text-sm font-medium text-white bg-regx-orange rounded-lg hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                            >
                                {isUploading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" /> {generatesFromSheet ? 'Generating…' : 'Uploading…'}
                                    </>
                                ) : (
                                    <>
                                        <Upload className="w-4 h-4" /> {generatesFromSheet ? 'Generate from this sheet' : 'Upload'}
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {mailTarget && <SendCertificatesModal collection={mailTarget} onClose={() => setMailTarget(null)} />}

            {/* ═══════════════════════════════════════════════════
                DELETE MODAL
            ═══════════════════════════════════════════════════ */}
            {deleteModalOpen && selectedCollection && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm px-4">
                    <div className="bg-white rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl">
                        <div className="p-6 text-center">
                            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-4">
                                <Trash2 className="w-6 h-6" />
                            </div>
                            <h3 className="font-bold text-gray-900 text-xl mb-2">Delete collection?</h3>
                            <p className="text-gray-500 text-sm mb-1">Are you sure you want to delete</p>
                            <p className="font-semibold text-gray-900 text-sm mb-4 text-balance">
                                "{selectedCollection.name}"?
                            </p>
                            <p className="text-red-500 text-xs font-medium bg-red-50 py-2 rounded-lg">
                                This action cannot be undone.
                            </p>
                        </div>
                        <div className="p-4 bg-gray-50 border-t border-gray-100 flex gap-3">
                            <button
                                type="button"
                                onClick={() => { setDeleteModalOpen(false); setSelectedCollection(null); }}
                                disabled={busyId === selectedCollection.id}
                                className="flex-1 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleDeleteCollection}
                                disabled={busyId === selectedCollection.id}
                                className="flex-1 py-2.5 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-60"
                            >
                                {busyId === selectedCollection.id ? 'Deleting…' : 'Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default IdCardCertificateModule;