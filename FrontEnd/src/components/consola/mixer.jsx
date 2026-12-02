function Mixer({ crossfade, setCrossfade, padVolumeA, setPadVolumeA, padVolumeB, setPadVolumeB }) {
    const handleCrossfadeChange = (event) => {
        setCrossfade(Number(event.target.value));
    };

    return (
        <section className="mixer">
            <div className="mixer-title">MIXER</div>
            <div className="crossfader">
                <span>A</span>
                <div className="crossfader-control">
                    <div className="crossfader-ticks" aria-hidden="true">
                        {[0, 16.67, 33.33, 50, 66.67, 83.33, 100].map((position) => (
                            <span
                                key={position}
                                className={position === 50 ? "crossfader-tick is-center" : "crossfader-tick"}
                                style={{ left: `${position}%` }}
                            />
                        ))}
                    </div>
                    <input
                        type="range"
                        min="0"
                        max="100"
                        value={crossfade}
                        style={{ "--crossfade-progress": `${crossfade}%` }}
                        onChange={handleCrossfadeChange}
                        aria-label="Crossfader entre Deck A y Deck B"
                        aria-valuetext={`${crossfade === 50 ? "Centro" : crossfade < 50 ? "Mezcla hacia A" : "Mezcla hacia B"}: ${crossfade}%`}
                    />
                </div>
                <span>B</span>
            </div>
            <div className="mixer-pad-levels">
                <label className="mixer-pad-level">
                    <span><strong>PAD A</strong><output>{padVolumeA}%</output></span>
                    <input
                        type="range"
                        min="0"
                        max="100"
                        value={padVolumeA}
                        style={{ "--pad-volume-progress": `${padVolumeA}%` }}
                        onChange={(event) => setPadVolumeA(Number(event.target.value))}
                        aria-label="Volumen de los pads del Deck A"
                    />
                </label>
                <label className="mixer-pad-level">
                    <span><strong>PAD B</strong><output>{padVolumeB}%</output></span>
                    <input
                        type="range"
                        min="0"
                        max="100"
                        value={padVolumeB}
                        style={{ "--pad-volume-progress": `${padVolumeB}%` }}
                        onChange={(event) => setPadVolumeB(Number(event.target.value))}
                        aria-label="Volumen de los pads del Deck B"
                    />
                </label>
            </div>
        </section>
    );
}

export default Mixer;
