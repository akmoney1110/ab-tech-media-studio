export const MIN_CLIP_DURATION = 0.1;
export const MAX_CLIPS = 30;

export function createClip(asset, start = 0, end = asset.duration) {
    return {
        id: crypto.randomUUID(),
        asset_id: asset.id,
        start: Number(start),
        end: Number(end),
        speed: 1,
        volume: 1,
        mute: false,
    };
}

export function clipDuration(clip) {
    return Math.max(
        0,
        (clip.end - clip.start) / (clip.speed || 1)
    );
}

export function timelineDuration(clips) {
    return clips.reduce(
        (sum, clip) => sum + clipDuration(clip),
        0
    );
}

export function normalizeClips(clips) {
    return clips.map(clip => ({
        speed: 1,
        volume: 1,
        mute: false,
        ...clip,
        id: clip.id || crypto.randomUUID(),
    }));
}

export function timelineLayout(clips) {
    let offset = 0;

    return clips.map(clip => {
        const duration = clipDuration(clip);

        const item = {
            ...clip,
            duration,
            timelineStart: offset,
            timelineEnd: offset + duration,
        };

        offset += duration;

        return item;
    });
}

export function locateClip(clips, position) {
    const layout = timelineLayout(clips);

    const clip = layout.find(item =>
        position >= item.timelineStart &&
        position < item.timelineEnd
    );

    if (!clip) return null;

    return {
        ...clip,
        sourceTime:
            clip.start +
            (position - clip.timelineStart) * clip.speed,
    };
}

export function splitClip(clips, position) {
    if (clips.length >= MAX_CLIPS) return clips;

    const target = locateClip(clips, position);

    if (!target) return clips;

    const point = target.sourceTime;

    if (
        point - target.start < MIN_CLIP_DURATION ||
        target.end - point < MIN_CLIP_DURATION
    ) {
        return clips;
    }

    return clips.flatMap(clip =>
        clip.id !== target.id
            ? [clip]
            : [
                {...clip, end: point},
                {
                    ...clip,
                    id: crypto.randomUUID(),
                    start: point,
                },
            ]
    );
}

export function duplicateClip(clips, id) {
    if (clips.length >= MAX_CLIPS) return clips;

    return clips.flatMap(clip =>
        clip.id === id
            ? [
                clip,
                {...clip, id: crypto.randomUUID()},
            ]
            : [clip]
    );
}

export function deleteClip(clips, id) {
    if (clips.length <= 1) return clips;

    return clips.filter(clip => clip.id !== id);
}

export function moveClip(clips, sourceId, targetId) {
    if (sourceId === targetId) return clips;

    const next = [...clips];

    const from = next.findIndex(
        clip => clip.id === sourceId
    );

    const to = next.findIndex(
        clip => clip.id === targetId
    );

    if (from < 0 || to < 0) return clips;

    const [item] = next.splice(from, 1);

    next.splice(to, 0, item);

    return next;
}

export function removeRange(clips, start, end) {
    if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        end <= start
    ) return clips;

    const result = [];

    for (const item of timelineLayout(clips)) {
        const {
            timelineStart,
            timelineEnd,
            duration,
            ...clip
        } = item;

        if (
            end <= timelineStart ||
            start >= timelineEnd
        ) {
            result.push(clip);
            continue;
        }

        const left = Math.max(
            0,
            start - timelineStart
        );

        const right = Math.min(
            duration,
            end - timelineStart
        );

        if (left * clip.speed >= MIN_CLIP_DURATION) {
            result.push({
                ...clip,
                end: clip.start + left * clip.speed,
            });
        }

        if (
            (duration - right) * clip.speed
            >= MIN_CLIP_DURATION
        ) {
            result.push({
                ...clip,
                id: crypto.randomUUID(),
                start: clip.start + right * clip.speed,
            });
        }
    }

    if (!result.length || result.length > MAX_CLIPS) {
        return clips;
    }

    return result;
}

export function formatTime(seconds) {
    const value = Math.max(0, Number(seconds) || 0);
    const minutes = Math.floor(value / 60);
    const remainder = Math.floor(value % 60);
    const decimal = Math.floor((value % 1) * 10);

    return (
        String(minutes).padStart(2, "0") +
        ":" +
        String(remainder).padStart(2, "0") +
        "." +
        decimal
    );
}
