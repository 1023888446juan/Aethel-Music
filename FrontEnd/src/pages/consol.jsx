/* =========================================================
   1. IMPORTS, ESTADO Y EFECTOS
   ========================================================= */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import lameBundleUrl from "lamejs/lame.all.js?url";
import "../styles/interfaces_navbar/consol.css";

import List, { LIBRARY_PLAYBACK_ORDER_KEY } from "../components/List";

import DeckA from "../components/consola/deckA";
import DeckB from "../components/consola/deckB";
import Mixer from "../components/consola/mixer";
import { useLibrary } from "../hooks/useLibrary";
import { api, loadEffectAudioUrl, loadTrackAudioUrl } from "../services/api";
import EffectManagerModal from "../components/consola/EffectManagerModal";

const STORAGE_KEYS = {
    colorMode: "aethel_color_mode",
    textSize: "aethel_text_size"
};

const MAX_PADS = 6;

let mp3EncoderLoadPromise = null;
function loadMp3Encoder() {
    if (typeof window === "undefined") {
        return Promise.reject(new Error("El codificador MP3 solo está disponible en el navegador."));
    }
    if (window.lamejs?.Mp3Encoder) return Promise.resolve(window.lamejs.Mp3Encoder);
    if (!mp3EncoderLoadPromise) {
        mp3EncoderLoadPromise = new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = lameBundleUrl;
            script.async = true;
            script.dataset.aethelMp3Encoder = "true";
            script.onload = () => {
                if (window.lamejs?.Mp3Encoder) resolve(window.lamejs.Mp3Encoder);
                else reject(new Error("No se pudo inicializar el codificador MP3."));
            };
            script.onerror = () => {
                mp3EncoderLoadPromise = null;
                reject(new Error("No se pudo cargar el codificador MP3."));
            };
            document.head.appendChild(script);
        });
    }
    return mp3EncoderLoadPromise;
}

function createEmptyPadSlots(deck) {
    return Array.from({ length: MAX_PADS }, (_, index) => ({
        id: index + 1,
        numero_pad: index + 1,
        deck,
        fk_id_efecto: null,
        effectId: null,
        name: `Pad ${index + 1}`
    }));
}

function mapDeckPads(deck, records, effects) {
    const byNumber = new Map((Array.isArray(records) ? records : []).map((pad) => [Number(pad.numero_pad), pad]));
    return createEmptyPadSlots(deck).map((slot) => {
        const record = byNumber.get(slot.numero_pad);
        const effectId = record?.fk_id_efecto ?? null;
        const effect = effects.find((item) => String(item.id_efecto) === String(effectId));
        return {
            ...slot,
            id: slot.numero_pad,
            id_pad: record?.id_pad,
            fk_id_efecto: effectId,
            effectId,
            name: effect?.nombre || `Pad ${slot.numero_pad}`
        };
    });
}

function Consol() {
    const { songs, loadingSongs, libraryError } = useLibrary();
    const [colorMode, setColorMode] = useState(() => {
        const saved = localStorage.getItem(STORAGE_KEYS.colorMode);
        return saved === "light" || saved === "dark" ? saved : "dark";
    });

    const [textSize, setTextSize] = useState(() => {
        const saved = Number(localStorage.getItem(STORAGE_KEYS.textSize));
        return saved >= 80 && saved <= 130 ? saved : 100;
    });

    const [leftSong, setLeftSong] = useState(null);
    const [rightSong, setRightSong] = useState(null);
    const [libraryOrderIds, setLibraryOrderIds] = useState(() => {
        try {
            const saved = JSON.parse(localStorage.getItem(LIBRARY_PLAYBACK_ORDER_KEY) || "{}");
            return Array.isArray(saved.songIds) ? saved.songIds.map(String) : [];
        } catch {
            return [];
        }
    });
    const deckTrackRequestRef = useRef({ left: 0, right: 0 });
    useEffect(() => {
        const syncLibraryOrder = (event) => {
            const eventOrder = event?.detail?.songIds;
            if (Array.isArray(eventOrder)) {
                setLibraryOrderIds(eventOrder.map(String));
                return;
            }
            try {
                const saved = JSON.parse(localStorage.getItem(LIBRARY_PLAYBACK_ORDER_KEY) || "{}");
                setLibraryOrderIds(Array.isArray(saved.songIds) ? saved.songIds.map(String) : []);
            } catch {
                setLibraryOrderIds([]);
            }
        };
        window.addEventListener("aethel:library-order-updated", syncLibraryOrder);
        syncLibraryOrder();
        return () => window.removeEventListener("aethel:library-order-updated", syncLibraryOrder);
    }, []);
    const [songPicker, setSongPicker] = useState(null);
    const [songPickerBusy, setSongPickerBusy] = useState(false);
    const [songPickerError, setSongPickerError] = useState("");

    const [leftPlaying, setLeftPlaying] = useState(false);
    const [rightPlaying, setRightPlaying] = useState(false);

    const [leftCurrentTime, setLeftCurrentTime] = useState(0);
    const [leftDuration, setLeftDuration] = useState(0);

    const [rightCurrentTime, setRightCurrentTime] = useState(0);
    const [rightDuration, setRightDuration] = useState(0);

    const [leftVolume, setLeftVolume] = useState(70);
    const [rightVolume, setRightVolume] = useState(70);
    const [leftPadVolume, setLeftPadVolume] = useState(100);
    const [rightPadVolume, setRightPadVolume] = useState(100);

    const [crossfade, setCrossfade] = useState(50);
    const crossfadeRatio = Math.min(100, Math.max(0, crossfade)) / 100;
    const leftMixGain = Math.cos(crossfadeRatio * Math.PI / 2);
    const rightMixGain = Math.sin(crossfadeRatio * Math.PI / 2);

    const [effects, setEffects] = useState([]);
    const [leftPads, setLeftPads] = useState(() => createEmptyPadSlots("A"));
    const [rightPads, setRightPads] = useState(() => createEmptyPadSlots("B"));
    const [effectManager, setEffectManager] = useState(null);

    const [leftPlayingPads, setLeftPlayingPads] = useState([]);
    const [rightPlayingPads, setRightPlayingPads] = useState([]);
    const padAudioRef = useRef({ A: new Map(), B: new Map() });
    const padHoldTimersRef = useRef(new Map());
    const padAudioMixRef = useRef({
        A: { volume: leftVolume / 100, padVolume: leftPadVolume / 100, gain: leftMixGain },
        B: { volume: rightVolume / 100, padVolume: rightPadVolume / 100, gain: rightMixGain }
    });
    padAudioMixRef.current = {
        A: { volume: leftVolume / 100, padVolume: leftPadVolume / 100, gain: leftMixGain },
        B: { volume: rightVolume / 100, padVolume: rightPadVolume / 100, gain: rightMixGain }
    };

    useEffect(() => {
        Object.entries(padAudioRef.current).forEach(([deck, deckPads]) => {
            const outputSettings = padAudioMixRef.current[deck];
            deckPads.forEach((entry) => {
                if (entry.gain && entry.context) {
                    entry.gain.gain.setTargetAtTime(
                        Math.min(1, Math.max(0, outputSettings.volume * outputSettings.padVolume * outputSettings.gain)),
                        entry.context.currentTime,
                        0.015
                    );
                } else if (entry.audio) {
                    entry.audio.volume = Math.min(1, Math.max(0, outputSettings.volume * outputSettings.padVolume * outputSettings.gain));
                }
            });
        });
    }, [leftVolume, rightVolume, leftPadVolume, rightPadVolume, leftMixGain, rightMixGain]);

    const [leftShuffle, setLeftShuffle] = useState(false);
    const [rightShuffle, setRightShuffle] = useState(false);

    const [isRecording, setIsRecording] = useState(false);
    const [downloadPulse, setDownloadPulse] = useState(false);

    const audioEngineRef = useRef(null);
    const recordingTapRef = useRef(null);
    const recordingSilentGainRef = useRef(null);
    const mp3EncoderRef = useRef(null);
    const mp3ChunksRef = useRef([]);
    const mp3FrameRef = useRef(null);
    const [recordedMp3, setRecordedMp3] = useState(null);
    const [isEncoding, setIsEncoding] = useState(false);
    const [isPreparingRecord, setIsPreparingRecord] = useState(false);

    const getAudioEngine = useCallback(() => {
        if (typeof window === "undefined") return null;
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return null;
        if (!audioEngineRef.current) {
            const context = new AudioContextClass();
            const masterGain = context.createGain();
            masterGain.connect(context.destination);
            audioEngineRef.current = { context, masterGain };
        }
        const engine = audioEngineRef.current;
        if (engine.context.state === "suspended") engine.context.resume().catch(() => {});
        return engine;
    }, []);

    const textScale = textSize / 100;

    useEffect(() => {
        const syncPreferences = () => {
            const attrTheme = document.documentElement.getAttribute("data-theme");
            const savedTheme = localStorage.getItem(STORAGE_KEYS.colorMode);
            const nextTheme =
                attrTheme === "light" || attrTheme === "dark"
                    ? attrTheme
                    : savedTheme === "light" || savedTheme === "dark"
                        ? savedTheme
                        : "dark";

            const cssScale = Number(
                getComputedStyle(document.documentElement).getPropertyValue("--cfg-text-scale")
            );
            const savedText = Number(localStorage.getItem(STORAGE_KEYS.textSize));

            setColorMode(nextTheme);

            if (!Number.isNaN(cssScale) && cssScale > 0) {
                setTextSize(Math.round(cssScale * 100));
            } else if (savedText >= 80 && savedText <= 130) {
                setTextSize(savedText);
            }
        };

        syncPreferences();

        const observer = new MutationObserver(syncPreferences);
        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["data-theme", "style"]
        });

        window.addEventListener("storage", syncPreferences);

        return () => {
            observer.disconnect();
            window.removeEventListener("storage", syncPreferences);
        };
    }, []);

    useEffect(() => {
        let active = true;
        const loadEffectsAndPads = async () => {
            const hasSession = Boolean(localStorage.getItem("aethel_access_token") || localStorage.getItem("token"));
            if (!hasSession) {
                setEffects([]);
                setLeftPads(createEmptyPadSlots("A"));
                setRightPads(createEmptyPadSlots("B"));
                return;
            }
            try {
                const [effectRows, deckA, deckB] = await Promise.all([
                    api.effects(),
                    api.deckPads("A"),
                    api.deckPads("B")
                ]);
                if (!active) return;
                const safeEffects = Array.isArray(effectRows) ? effectRows : [];
                setEffects(safeEffects);
                setLeftPads(mapDeckPads("A", deckA, safeEffects));
                setRightPads(mapDeckPads("B", deckB, safeEffects));
            } catch {
                if (!active) return;
                setEffects([]);
                setLeftPads(createEmptyPadSlots("A"));
                setRightPads(createEmptyPadSlots("B"));
            }
        };
        loadEffectsAndPads();
        window.addEventListener("aethel-auth-change", loadEffectsAndPads);
        window.addEventListener("storage", loadEffectsAndPads);
        return () => {
            active = false;
            window.removeEventListener("aethel-auth-change", loadEffectsAndPads);
            window.removeEventListener("storage", loadEffectsAndPads);
        };
    }, []);

    /* =========================================================
       2. HANDLERS
       ========================================================= */

    const playFromConsoleSidebar = (song, meta = {}) => {
        window.dispatchEvent(new CustomEvent("aethel:request-playback", {
            detail: { song, meta }
        }));
    };

    const openSongPicker = (deck) => {
        const currentSong = deck === "left" ? leftSong : rightSong;
        setSongPicker({ deck, selectedId: currentSong?.id ? String(currentSong.id) : "" });
        setSongPickerError("");
    };

    const acceptSongSelection = async () => {
        if (!songPicker) return;
        const selectedSong = songs.find((song) => String(song.id) === songPicker.selectedId);
        if (!selectedSong) return;

        setSongPickerBusy(true);
        setSongPickerError("");
        try {
            const audioUrl = await loadTrackAudioUrl(selectedSong.id);
            const playableSong = { ...selectedSong, audioUrl };
            if (songPicker.deck === "left") {
                setLeftPlaying(false);
                setLeftSong(playableSong);
                setLeftCurrentTime(0);
                setLeftDuration(Number(selectedSong.duration) || 0);
            } else {
                setRightPlaying(false);
                setRightSong(playableSong);
                setRightCurrentTime(0);
                setRightDuration(Number(selectedSong.duration) || 0);
            }
            setSongPicker(null);
        } catch (error) {
            setSongPickerError(error.message || "No se pudo cargar la canción.");
        } finally {
            setSongPickerBusy(false);
        }
    };
    const orderedLibrarySongs = useMemo(() => {
        const songsById = new Map(songs.map((song) => [String(song.id), song]));
        const ordered = libraryOrderIds.map((id) => songsById.get(String(id))).filter(Boolean);
        const included = new Set(ordered.map((song) => String(song.id)));
        return [...ordered, ...songs.filter((song) => !included.has(String(song.id)))];
    }, [songs, libraryOrderIds]);

    const navigateDeckTrack = async (deck, step) => {
        if (!orderedLibrarySongs.length) return;
        const isLeftDeck = deck === "left";
        const currentSong = isLeftDeck ? leftSong : rightSong;
        const shuffleEnabled = isLeftDeck ? leftShuffle : rightShuffle;
        const setSong = isLeftDeck ? setLeftSong : setRightSong;
        const setPlaying = isLeftDeck ? setLeftPlaying : setRightPlaying;
        const setCurrentTime = isLeftDeck ? setLeftCurrentTime : setRightCurrentTime;
        const setDuration = isLeftDeck ? setLeftDuration : setRightDuration;
        const requestId = ++deckTrackRequestRef.current[deck];
        const currentIndex = orderedLibrarySongs.findIndex(
            (song) => String(song.id) === String(currentSong?.id)
        );
        let targetSong;

        if (step > 0 && shuffleEnabled && orderedLibrarySongs.length > 1) {
            const candidates = orderedLibrarySongs.filter(
                (song) => String(song.id) !== String(currentSong?.id)
            );
            targetSong = candidates[Math.floor(Math.random() * candidates.length)];
        } else {
            const targetIndex = currentIndex < 0
                ? (step > 0 ? 0 : orderedLibrarySongs.length - 1)
                : currentIndex + step;
            if (targetIndex < 0 || targetIndex >= orderedLibrarySongs.length) return;
            targetSong = orderedLibrarySongs[targetIndex];
        }

        if (!targetSong || String(targetSong.id) === String(currentSong?.id)) return;
        setPlaying(false);
        setCurrentTime(0);
        try {
            const audioUrl = await loadTrackAudioUrl(targetSong.id);
            if (requestId !== deckTrackRequestRef.current[deck]) return;
            setSong({ ...targetSong, audioUrl });
            setDuration(Number(targetSong.duration) || 0);
            setPlaying(true);
        } catch (error) {
            if (requestId === deckTrackRequestRef.current[deck]) {
                window.alert(error.message || "No se pudo cargar la canción en el deck.");
            }
        }
    };
    const toggleLeftPlay = () => {
        if (!leftSong) {
            return;
        }

        setLeftPlaying(
            (previous) => !previous
        );
    };

    const toggleRightPlay = () => {
        if (!rightSong) {
            return;
        }

        setRightPlaying(
            (previous) => !previous
        );
    };

    const toggleLeftShuffle = () => {
        setLeftShuffle(
            (previous) => !previous
        );
    };

    const toggleRightShuffle = () => {
        setRightShuffle(
            (previous) => !previous
        );
    };

    const updatePadAssignment = (deck, padNumber, effect) => {
        const setPads = deck === "A" ? setLeftPads : setRightPads;
        setPads((previous) => previous.map((item) => Number(item.numero_pad) === Number(padNumber)
            ? { ...item, fk_id_efecto: effect.id_efecto, effectId: effect.id_efecto, name: effect.nombre || `Efecto ${effect.id_efecto}` }
            : item));
    };

    const handleAssignEffect = async (deck, padNumber, effect) => {
        await api.assignDeckPadEffect(deck, padNumber, effect.id_efecto);
        updatePadAssignment(deck, padNumber, effect);
    };

    const handleClearEffect = async (deck, padNumber) => {
        await api.clearDeckPadEffect(deck, padNumber);
        const setPads = deck === "A" ? setLeftPads : setRightPads;
        setPads((previous) => previous.map((item) => Number(item.numero_pad) === Number(padNumber)
            ? { ...item, fk_id_efecto: null, effectId: null, name: `Pad ${padNumber}` }
            : item));
    };

    const handleUploadEffect = async (deck, file, targetPad) => {
        const result = await api.uploadEffect(file);
        const effectId = result?.efecto?.id_efecto;
        if (!effectId) throw new Error("El archivo se guardó, pero no se pudo identificar el efecto.");
        const effectRows = await api.effects();
        const safeEffects = Array.isArray(effectRows) ? effectRows : [];
        setEffects(safeEffects);
        const effect = safeEffects.find((item) => String(item.id_efecto) === String(effectId));
        if (targetPad && effect) await handleAssignEffect(deck, targetPad, effect);
    };

    const openEffectManagerForAdd = (deck) => {
        const pads = deck === "A" ? leftPads : rightPads;
        const target = pads.find((item) => !item.effectId)?.numero_pad ?? 1;
        setEffectManager({ deck, initialTargetPad: target });
    };

    const setPadHighlighted = (deck, padNumber, highlighted) => {
        const setActive = deck === "A" ? setLeftPlayingPads : setRightPlayingPads;
        setActive((current) => highlighted
            ? (current.includes(padNumber) ? current : [...current, padNumber])
            : current.filter((number) => number !== padNumber));
    };

    const stopPadPlayback = (deck, padNumber) => {
        const key = `${deck}:${padNumber}`;
        const timer = padHoldTimersRef.current.get(key);
        if (timer) window.clearTimeout(timer);
        padHoldTimersRef.current.delete(key);

        const padAudio = padAudioRef.current[deck];
        const entry = padAudio.get(padNumber);
        if (entry) {
            entry.cancelled = true;
            if (entry.audio) {
                entry.audio.loop = false;
                entry.audio.pause();
                entry.audio.currentTime = 0;
            }
            entry.source?.disconnect();
            entry.gain?.disconnect();
            padAudio.delete(padNumber);
        }
        setPadHighlighted(deck, padNumber, false);
    };

    const startPadPlayback = async (deck, padItem) => {
        const padNumber = Number(padItem?.numero_pad ?? padItem?.id);
        const effectId = padItem?.effectId ?? padItem?.fk_id_efecto;
        if (!Number.isInteger(padNumber) || !effectId) return;

        const padAudio = padAudioRef.current[deck];
        if (padAudio.has(padNumber)) {
            stopPadPlayback(deck, padNumber);
            return;
        }

        const engine = getAudioEngine();
        const entry = { audio: null, source: null, gain: null, context: engine?.context, loopRequested: false, cancelled: false };
        padAudio.set(padNumber, entry);
        setPadHighlighted(deck, padNumber, true);

        try {
            const audioUrl = await loadEffectAudioUrl(effectId);
            if (entry.cancelled || padAudio.get(padNumber) !== entry) return;

            const audio = new Audio(audioUrl);
            entry.audio = audio;
            const outputSettings = padAudioMixRef.current[deck];
            audio.volume = engine ? 1 : Math.min(1, Math.max(0, outputSettings.volume * outputSettings.padVolume * outputSettings.gain));
            audio.preload = "auto";
            if (engine) {
                entry.source = engine.context.createMediaElementSource(audio);
                entry.gain = engine.context.createGain();
                entry.gain.gain.value = Math.min(1, Math.max(0, outputSettings.volume * outputSettings.padVolume * outputSettings.gain));
                entry.source.connect(entry.gain);
                entry.gain.connect(engine.masterGain);
            }
            audio.loop = entry.loopRequested;
            audio.onended = () => {
                if (!audio.loop && padAudio.get(padNumber) === entry) {
                    stopPadPlayback(deck, padNumber);
                }
            };
            audio.onerror = () => {
                if (padAudio.get(padNumber) === entry) stopPadPlayback(deck, padNumber);
            };
            await audio.play();
        } catch (error) {
            if (padAudio.get(padNumber) === entry) stopPadPlayback(deck, padNumber);
            window.alert(error.message || "No se pudo reproducir el efecto.");
        }
    };

    const handlePadPointerDown = (deck, padItem) => {
        const padNumber = Number(padItem?.numero_pad ?? padItem?.id);
        if (!Number.isInteger(padNumber)) return;
        const key = `${deck}:${padNumber}`;
        const timer = window.setTimeout(() => {
            const entry = padAudioRef.current[deck].get(padNumber);
            if (!entry) return;
            entry.loopRequested = true;
            if (entry.audio) entry.audio.loop = true;
        }, 220);
        padHoldTimersRef.current.set(key, timer);
        void startPadPlayback(deck, padItem);
    };

    const handlePadPointerUp = (deck, padItem) => {
        const padNumber = Number(padItem?.numero_pad ?? padItem?.id);
        const key = `${deck}:${padNumber}`;
        const timer = padHoldTimersRef.current.get(key);
        if (timer) window.clearTimeout(timer);
        padHoldTimersRef.current.delete(key);

        const entry = padAudioRef.current[deck].get(padNumber);
        if (entry) {
            entry.loopRequested = false;
            if (entry.audio) entry.audio.loop = false;
        }
    };

    const handlePadKeyboard = (deck, padItem) => {
        void startPadPlayback(deck, padItem);
    };

    useEffect(() => () => {
        const engine = audioEngineRef.current;
        const recordingTap = recordingTapRef.current;
        if (engine && recordingTap) {
            engine.masterGain.disconnect(recordingTap);
            recordingTap.disconnect();
            recordingSilentGainRef.current?.disconnect();
        }
        if (engine && engine.context.state !== "closed") {
            engine.context.close().catch(() => {});
        }
        padHoldTimersRef.current.forEach((timer) => window.clearTimeout(timer));
        padHoldTimersRef.current.clear();
        Object.values(padAudioRef.current).forEach((deckPads) => {
            deckPads.forEach((entry) => {
                entry.cancelled = true;
                if (entry.audio) {
                    entry.audio.pause();
                    entry.audio.currentTime = 0;
                }
                entry.source?.disconnect();
                entry.gain?.disconnect();
            });
            deckPads.clear();
        });
    }, []);

    const handleToggleRecord = async () => {
        if (isRecording) {
            setIsRecording(false);
            const engine = audioEngineRef.current;
            const tap = recordingTapRef.current;
            if (engine && tap) {
                engine.masterGain.disconnect(tap);
                tap.disconnect();
                recordingSilentGainRef.current?.disconnect();
                recordingTapRef.current = null;
                recordingSilentGainRef.current = null;
            }
            const encoder = mp3EncoderRef.current;
            const frame = mp3FrameRef.current;
            if (!encoder || !frame || !mp3ChunksRef.current.length && !frame.cursor) {
                mp3EncoderRef.current = null;
                window.alert("La sesión no generó audio para guardar.");
                return;
            }
            setIsEncoding(true);
            window.setTimeout(() => {
                try {
                    if (frame.cursor) {
                        const finalChunk = encoder.encodeBuffer(
                            frame.left.subarray(0, frame.cursor),
                            frame.right.subarray(0, frame.cursor)
                        );
                        if (finalChunk.length) mp3ChunksRef.current.push(new Uint8Array(finalChunk));
                    }
                    const finalChunk = encoder.flush();
                    if (finalChunk.length) mp3ChunksRef.current.push(new Uint8Array(finalChunk));
                    setRecordedMp3(new Blob(mp3ChunksRef.current, { type: "audio/mpeg" }));
                } catch (error) {
                    window.alert(error.message || "No se pudo finalizar el MP3.");
                } finally {
                    mp3EncoderRef.current = null;
                    mp3FrameRef.current = null;
                    mp3ChunksRef.current = [];
                    setIsEncoding(false);
                }
            }, 0);
            return;
        }

        const engine = getAudioEngine();
        if (!engine) {
            window.alert("Este navegador no permite grabar el audio de la consola.");
            return;
        }
        setIsPreparingRecord(true);
        let Mp3Encoder;
        try {
            Mp3Encoder = await loadMp3Encoder();
        } catch (error) {
            window.alert(error.message || "No se pudo cargar el codificador MP3.");
            setIsPreparingRecord(false);
            return;
        }
        setIsPreparingRecord(false);
        setRecordedMp3(null);
        try {
            mp3EncoderRef.current = new Mp3Encoder(2, engine.context.sampleRate, 192);
            mp3ChunksRef.current = [];
            mp3FrameRef.current = {
                left: new Int16Array(1152),
                right: new Int16Array(1152),
                cursor: 0
            };
            const tap = engine.context.createScriptProcessor(4096, 2, 2);
            const silentGain = engine.context.createGain();
            silentGain.gain.value = 0;
            tap.onaudioprocess = (event) => {
                const input = event.inputBuffer;
                const left = input.getChannelData(0);
                const right = input.numberOfChannels > 1
                    ? input.getChannelData(1)
                    : left;
                const frame = mp3FrameRef.current;
                const encoder = mp3EncoderRef.current;
                if (!frame || !encoder) return;
                for (let i = 0; i < left.length; i += 1) {
                    frame.left[frame.cursor] = Math.max(-1, Math.min(1, left[i])) * 32767;
                    frame.right[frame.cursor] = Math.max(-1, Math.min(1, right[i])) * 32767;
                    frame.cursor += 1;
                    if (frame.cursor === frame.left.length) {
                        const encoded = encoder.encodeBuffer(frame.left, frame.right);
                        if (encoded.length) mp3ChunksRef.current.push(new Uint8Array(encoded));
                        frame.cursor = 0;
                    }
                }
            };
            engine.masterGain.connect(tap);
            tap.connect(silentGain);
            silentGain.connect(engine.context.destination);
            recordingTapRef.current = tap;
            recordingSilentGainRef.current = silentGain;
            setIsRecording(true);
        } catch (error) {
            window.alert(error.message || "No se pudo iniciar la grabación de la consola.");
        }
    };

    const handleDownloadSession = () => {
        setDownloadPulse(true);
        setTimeout(() => setDownloadPulse(false), 600);
        if (isEncoding) return;
        if (!recordedMp3) {
            window.alert("Graba una sesión y detenla antes de descargar el MP3.");
            return;
        }
        const url = URL.createObjectURL(recordedMp3);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `aethel-dj-sesion-${Date.now()}.mp3`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    return (
        <div
            className="consol-container"
            data-theme={colorMode}
            style={{ "--cfg-text-scale": textScale }}
        >

            {/* -----------------------------------------------------
                LISTA DE CANCIONES
            ----------------------------------------------------- */}

            <aside className="consol-playlist">

                <div className="consol-playlist-content">

                    <List
                        songs={songs}
                        loading={loadingSongs}
                        error={libraryError}
                        onSongSelect={playFromConsoleSidebar}
                        onPlayCollection={(queue, queueLabel) => {
                            if (queue.length) {
                                playFromConsoleSidebar(queue[0], { queue, queueLabel });
                            }
                        }}
                    />

                </div>

            </aside>


            {/* -----------------------------------------------------
                CONSOLA DJ
            ----------------------------------------------------- */}

            <main
                className="dj-console"
                data-theme={colorMode}
                style={{ "--cfg-text-scale": textScale }}
            >

                {/* -------------------------------------------------
                    HEADER
                ------------------------------------------------- */}

                <header className="console-header">

                    <div>

                        <span>
                            AETHEL MUSIC
                        </span>

                        <h1>
                            DJ CONSOLE
                        </h1>

                    </div>

                    <div className="console-header-actions">

                        <button
                            type="button"
                            className={`console-record-button ${
                                isRecording ? "is-recording" : ""
                            }`}
                            onClick={handleToggleRecord}
                            disabled={isPreparingRecord}
                            title={
                                isRecording
                                    ? "Detener grabación"
                                    : "Grabar sesión"
                            }
                        >
                            <span className="record-dot"></span>
                            <span>
                                {isRecording ? "GRABANDO" : isPreparingRecord ? "CARGANDO MP3" : "GRABAR"}
                            </span>
                        </button>

                        <button
                            type="button"
                            className={`console-download-button ${
                                downloadPulse ? "is-downloading" : ""
                            }`}
                            onClick={handleDownloadSession}
                            disabled={isEncoding}
                            title="Descargar sesión"
                        >
                            <span className="download-arrow">↓</span>
                            <span>
                                {isEncoding ? "PROCESANDO MP3" : "DESCARGAR MP3"}
                            </span>
                        </button>

                    </div>

                </header>


                {/* -------------------------------------------------
                    DECKS Y MIXER
                ------------------------------------------------- */}

                <div className="decks-container">

                    <DeckA
                        song={leftSong}
                        getAudioEngine={getAudioEngine}
                        onChooseSong={() => openSongPicker("left")}
                        playing={leftPlaying}
                        setPlaying={setLeftPlaying}
                        volume={leftVolume}
                        setVolume={setLeftVolume}
                        mixGain={leftMixGain}
                        pads={leftPads}
                        maxPads={MAX_PADS}
                        onAddEffect={() => openEffectManagerForAdd("A")}
                        activePads={leftPlayingPads}
                        shuffle={leftShuffle}
                        onPrevious={() => navigateDeckTrack("left", -1)}
                        onNext={() => navigateDeckTrack("left", 1)}
                        onTogglePlay={toggleLeftPlay}
                        onToggleShuffle={toggleLeftShuffle}
                        onPad={(padItem) => handlePadKeyboard("A", padItem)}
                        onPadPointerDown={(padItem) => handlePadPointerDown("A", padItem)}
                        onPadPointerUp={(padItem) => handlePadPointerUp("A", padItem)}
                        currentTime={leftCurrentTime}
                        setCurrentTime={setLeftCurrentTime}
                        duration={leftDuration}
                        setDuration={setLeftDuration}
                    />

                    <Mixer
                        crossfade={crossfade}
                        setCrossfade={setCrossfade}
                        padVolumeA={leftPadVolume}
                        setPadVolumeA={setLeftPadVolume}
                        padVolumeB={rightPadVolume}
                        setPadVolumeB={setRightPadVolume}
                    />

                    <DeckB
                        song={rightSong}
                        getAudioEngine={getAudioEngine}
                        onChooseSong={() => openSongPicker("right")}
                        playing={rightPlaying}
                        setPlaying={setRightPlaying}
                        volume={rightVolume}
                        setVolume={setRightVolume}
                        mixGain={rightMixGain}
                        pads={rightPads}
                        maxPads={MAX_PADS}
                        onAddEffect={() => openEffectManagerForAdd("B")}
                        activePads={rightPlayingPads}
                        shuffle={rightShuffle}
                        onPrevious={() => navigateDeckTrack("right", -1)}
                        onNext={() => navigateDeckTrack("right", 1)}
                        onTogglePlay={toggleRightPlay}
                        onToggleShuffle={toggleRightShuffle}
                        onPad={(padItem) => handlePadKeyboard("B", padItem)}
                        onPadPointerDown={(padItem) => handlePadPointerDown("B", padItem)}
                        onPadPointerUp={(padItem) => handlePadPointerUp("B", padItem)}
                        currentTime={rightCurrentTime}
                        setCurrentTime={setRightCurrentTime}
                        duration={rightDuration}
                        setDuration={setRightDuration}
                    />

                </div>

                {effectManager && (
                    <EffectManagerModal
                        key={`${effectManager.deck}-${effectManager.initialTargetPad ?? "none"}`}
                        deck={effectManager.deck}
                        initialTargetPad={effectManager.initialTargetPad}
                        pads={effectManager.deck === "A" ? leftPads : rightPads}
                        effects={effects}
                        onAssign={handleAssignEffect}
                        onClear={handleClearEffect}
                        onUpload={handleUploadEffect}
                        onClose={() => setEffectManager(null)}
                    />
                )}

                {songPicker && (
                    <div className="song-picker-backdrop" onMouseDown={(event) => {
                        if (event.target === event.currentTarget && !songPickerBusy) setSongPicker(null);
                    }}>
                        <section className="song-picker" role="dialog" aria-modal="true" aria-labelledby="song-picker-title">
                            <h2 id="song-picker-title">Elegir canción para {songPicker.deck === "left" ? "Deck A" : "Deck B"}</h2>
                            <p>Selecciona una canción de la biblioteca.</p>
                            <div className="song-picker-list">
                                {loadingSongs ? (
                                    <p className="song-picker-empty">Cargando canciones…</p>
                                ) : libraryError ? (
                                    <p className="song-picker-error">{libraryError}</p>
                                ) : songs.length === 0 ? (
                                    <p className="song-picker-empty">No hay canciones disponibles.</p>
                                ) : songs.map((song) => (
                                    <label className="song-picker-option" key={song.id}>
                                        <input type="radio" name="deck-song-selection" value={song.id} checked={songPicker.selectedId === String(song.id)} onChange={() => setSongPicker((current) => ({ ...current, selectedId: String(song.id) }))} />
                                        <span><strong>{song.title}</strong><small>{song.artist}</small></span>
                                    </label>
                                ))}
                            </div>
                            {songPickerError && <p className="song-picker-error">{songPickerError}</p>}
                            <div className="song-picker-actions">
                                <button type="button" className="song-picker-cancel" disabled={songPickerBusy} onClick={() => setSongPicker(null)}>Cancelar</button>
                                <button type="button" className="song-picker-accept" disabled={songPickerBusy || loadingSongs || !songPicker.selectedId || songs.length === 0} onClick={acceptSongSelection}>{songPickerBusy ? "Cargando…" : "Aceptar"}</button>
                            </div>
                        </section>
                    </div>
                )}
            </main>

        </div>
    );
}

export default Consol;




