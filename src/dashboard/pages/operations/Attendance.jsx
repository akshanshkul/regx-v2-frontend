import React, { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, X } from 'lucide-react';
import toast from 'react-hot-toast';

import api from '../../../services/api';
import usePlayerDesk from '../../../hooks/usePlayerDesk';
import { formatDateTime } from '../../../shared/utils/dates';
import DeskFormPicker from '../../components/DeskFormPicker';
import PlayerDesk, { When } from '../../components/PlayerDesk';
import { quietRowButton, rowButton } from '../../components/deskStyles';

const PAGE = { title: 'Attendance', to: '/operations/attendance' };
const LABELS = {
    done: 'Checked in', pending: 'Not arrived', share: 'Turnout',
    noneDone: 'Nobody has checked in yet.', nonePending: 'Everyone has checked in.',
};

const nameOf = (row) => row.participant || row.reference;

/**
 * Takes a picture from the device's camera, or lets a phone use its own camera
 * app through the file picker when the browser will not hand over the camera.
 */
const PhotoCapture = ({ player, onCancel, onTaken }) => {
    const video = useRef(null);
    const stream = useRef(null);
    const [ready, setReady] = useState(false);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let live = true;

        if (!navigator.mediaDevices?.getUserMedia) {
            setFailed(true);
            return undefined;
        }

        navigator.mediaDevices
            .getUserMedia({ video: { facingMode: 'user' }, audio: false })
            .then((media) => {
                if (!live) {
                    media.getTracks().forEach((track) => track.stop());
                    return;
                }

                stream.current = media;
                video.current.srcObject = media;
                setReady(true);
            })
            .catch(() => setFailed(true));

        return () => {
            live = false;
            stream.current?.getTracks().forEach((track) => track.stop());
        };
    }, []);

    const snap = () => {
        const { videoWidth: w, videoHeight: h } = video.current;
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 1024 / Math.max(w, h));

        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        canvas.getContext('2d').drawImage(video.current, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => blob && onTaken(blob), 'image/jpeg', 0.85);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50" role="dialog" aria-modal="true">
            <div className="w-full max-w-md bg-white rounded-lg overflow-hidden shadow-xl">
                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
                    <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">{player.participant || 'Player'}</p>
                        <p className="text-xs text-gray-500">{player.reference}</p>
                    </div>
                    <button type="button" onClick={onCancel} aria-label="Close" className="p-1.5 text-gray-400 hover:text-gray-700">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-4 space-y-4">
                    {!failed && (
                        <div className="relative aspect-[4/3] rounded-md bg-gray-900 overflow-hidden">
                            <video ref={video} autoPlay playsInline muted className="w-full h-full object-cover" />
                            {!ready && (
                                <div className="absolute inset-0 grid place-items-center text-gray-300">
                                    <Loader2 className="w-6 h-6 animate-spin" />
                                </div>
                            )}
                        </div>
                    )}

                    {failed && (
                        <p className="text-sm text-gray-600">
                            The camera is not available here. Use your device&apos;s camera app instead:
                        </p>
                    )}

                    <div className="flex gap-2">
                        {!failed && (
                            <button
                                type="button"
                                onClick={snap}
                                disabled={!ready}
                                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-gray-900 text-white text-sm font-medium hover:bg-gray-700 disabled:opacity-50"
                            >
                                <Camera className="w-4 h-4" /> Take photo &amp; check in
                            </button>
                        )}

                        <label className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer">
                            <input
                                type="file"
                                accept="image/*"
                                capture="user"
                                className="sr-only"
                                onChange={(e) => e.target.files?.[0] && onTaken(e.target.files[0])}
                            />
                            {failed ? 'Open camera' : 'Choose a file'}
                        </label>
                    </div>
                </div>
            </div>
        </div>
    );
};

/** The attendance desk for one form: who is registered, and who has arrived. */
const AttendanceDesk = ({ form }) => {
    const desk = usePlayerDesk(form, 'attended');
    const [busy, setBusy] = useState(null);
    const [capturing, setCapturing] = useState(null);
    const [enlarged, setEnlarged] = useState(null);

    useEffect(() => {
        if (!enlarged && !capturing) return undefined;

        const close = (event) => {
            if (event.key !== 'Escape') return;
            setEnlarged(null);
            setCapturing(null);
        };

        window.addEventListener('keydown', close);

        return () => window.removeEventListener('keydown', close);
    }, [enlarged, capturing]);

    /** Marks one player (arrived or not), with a photo if one was taken. */
    const mark = async (row, present, photo = null) => {
        if (!present && row.attendance?.photoUrl && !window.confirm(`Undo check-in for ${nameOf(row)}? Their photo will be removed too.`)) return;

        setBusy(row.id);

        try {
            const body = new FormData();
            body.append('present', present ? '1' : '0');
            if (photo) body.append('photo', photo, 'attendance.jpg');

            const response = await api.post(`/forms/${form.id}/submissions/${row.id}/attendance`, body);

            toast.success(`${nameOf(row)} ${present ? 'checked in' : 'marked as not arrived'}`);
            desk.patch(row.id, { attendance: response.data.attendance }, Number(present) - Number(Boolean(row.attendance?.at)));
        } catch (error) {
            toast.error(error?.response?.data?.messages?.photo || error?.response?.data?.message || 'Could not save attendance');
        } finally {
            setBusy(null);
            setCapturing(null);
        }
    };

    const actions = (row) => {
        const present = Boolean(row.attendance?.at);
        const working = busy === row.id;
        const photo = row.attendance?.photoUrl ? 'Retake photo' : present ? 'Add a photo' : 'Check in with a photo';

        return (
            <>
                <button type="button" disabled={working} onClick={() => mark(row, !present)} className={present ? quietRowButton : rowButton}>
                    {working ? <Loader2 className="h-4 w-4 animate-spin" /> : present ? 'Undo' : 'Check in'}
                </button>
                <button type="button" disabled={working} onClick={() => setCapturing(row)} title={photo} aria-label={`${photo}: ${nameOf(row)}`} className="grid h-8 w-8 place-items-center rounded-md border border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-50">
                    <Camera className="h-4 w-4" />
                </button>
            </>
        );
    };

    return (
        <>
            <PlayerDesk
                form={form}
                page={PAGE}
                desk={desk}
                labels={LABELS}
                isDone={(row) => Boolean(row.attendance?.at)}
                result={{ label: 'Check-in', field: 'attended_at', render: (row) => <When at={row.attendance.at} /> }}
                actions={actions}
                onPhoto={setEnlarged}
                dates
            />

            {capturing && (
                <PhotoCapture player={capturing} onCancel={() => setCapturing(null)} onTaken={(blob) => mark(capturing, true, blob)} />
            )}

            {enlarged && (
                <div role="dialog" aria-modal="true" aria-label={`Photo of ${nameOf(enlarged)}`} className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/70 p-4" onClick={() => setEnlarged(null)}>
                    <figure className="overflow-hidden rounded-lg bg-white">
                        <img src={enlarged.attendance.photoUrl} alt="" className="max-h-[75vh] max-w-full" />
                        <figcaption className="px-4 py-3 text-sm text-gray-500">
                            <span className="font-medium text-gray-900">{nameOf(enlarged)}</span> · {formatDateTime(enlarged.attendance.at)}
                        </figcaption>
                    </figure>
                </div>
            )}
        </>
    );
};

/** Attendance: pick a form, then mark who has arrived — with or without a photo. */
const Attendance = () => (
    <DeskFormPicker page={PAGE} hint="Choose a form to check players in." empty="No registration forms yet.">
        {(form) => <AttendanceDesk key={form.id} form={form} />}
    </DeskFormPicker>
);

export default Attendance;
