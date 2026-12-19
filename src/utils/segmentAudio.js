import {
    timelineLayout,
    timelineDuration,
} from "./timeline.js";


function titleDuration(page) {
    return page?.enabled
        ? Number(page.duration || 5)
        : 0;
}


export function getSegmentAudio(
    options,
    item,
    assets,
    includeTitlePages = false,
) {

    const clips = options.clips || [];

    const layout = timelineLayout(clips);

    const selected = layout.find(
        clip => clip.id === item.id
    );

    if (!selected) {
        throw new Error(
            "Selected segment is unavailable."
        );
    }

    const speed = Number(options.speed || 1);

    const originalIntro = titleDuration(options.intro);
    const originalOutro = titleDuration(options.outro);

    const newIntro = includeTitlePages
        ? originalIntro
        : 0;

    const fullDuration =
        timelineDuration(clips) / speed +
        originalIntro +
        originalOutro;

    const segmentStart =
        originalIntro +
        selected.timelineStart / speed;

    const segmentEnd =
        originalIntro +
        selected.timelineEnd / speed;

    const result = [];

    for (const track of options.audio_tracks || []) {

        const asset = assets.find(
            asset => asset.id === track.asset_id
        );

        if (!asset) {
            throw new Error(
                "An audio recording is missing from the library."
            );
        }

        const audioDuration = Number(asset.duration);

        if (
            !Number.isFinite(audioDuration) ||
            audioDuration <= 0
        ) {
            throw new Error("Invalid audio duration.");
        }

        const offset = Number(track.offset || 0);

        const sourceStart = Number(
            track.source_start || 0
        );

        const available = Math.max(
            0,
            fullDuration - offset
        );

        let trackLength = track.loop
            ? available
            : Math.min(
                available,
                audioDuration - sourceStart
            );

        if (track.play_duration != null) {
            trackLength = Math.min(
                trackLength,
                Number(track.play_duration)
            );
        }

        const trackEnd = offset + trackLength;

        const left = Math.max(
            segmentStart,
            offset
        );

        const right = Math.min(
            segmentEnd,
            trackEnd
        );

        if (right - left < 0.001) continue;

        const elapsed = left - offset;

        result.push({

            ...track,

            offset:
                newIntro +
                left -
                segmentStart,

            source_start:
                sourceStart + elapsed,

            play_duration:
                right - left,

            envelope_duration:
                track.envelope_duration ??
                sourceStart + trackLength,

            volume: Number(track.volume ?? 0.3),

            fade_in: Number(track.fade_in || 0),

            fade_out: Number(track.fade_out || 0),

            loop: Boolean(track.loop),

        });
    }

    return result;
}
