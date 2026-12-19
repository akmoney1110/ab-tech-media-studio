import assert from "node:assert/strict";

import {
    createClip,
    splitClip,
    duplicateClip,
    deleteClip,
    moveClip,
    removeRange,
    locateClip,
    timelineDuration,
    normalizeClips,
} from "../src/utils/timeline.js";

let passed = 0;

function test(name, callback) {
    callback();
    passed++;
    console.log("PASS:", name);
}

const asset = {
    id: "test-video",
    duration: 100,
};

const original = [createClip(asset)];

test("Automatic sequence creation", () => {
    assert.equal(original.length, 1);
    assert.equal(timelineDuration(original), 100);
});

const split = splitClip(original, 40);

test("Split at playhead", () => {
    assert.equal(split.length, 2);
    assert.equal(split[0].end, 40);
    assert.equal(split[1].start, 40);
    assert.equal(timelineDuration(split), 100);
});

const repeated = splitClip(split, 70);

test("Repeated splitting", () => {
    assert.equal(repeated.length, 3);
    assert.equal(timelineDuration(repeated), 100);
});

test("Unique clip identities", () => {
    assert.equal(
        new Set(repeated.map(c => c.id)).size,
        3
    );
});

test("Duplicate clip", () => {
    const result = duplicateClip(
        repeated,
        repeated[0].id
    );

    assert.equal(result.length, 4);
    assert.equal(timelineDuration(result), 140);
});

test("Delete clip", () => {
    const result = deleteClip(
        repeated,
        repeated[1].id
    );

    assert.equal(result.length, 2);
    assert.equal(timelineDuration(result), 70);
});

test("Rearrange clips", () => {
    const result = moveClip(
        repeated,
        repeated[2].id,
        repeated[0].id
    );

    assert.equal(result[0].start, 70);
    assert.equal(timelineDuration(result), 100);
});

test("Remove internal section", () => {
    const result = removeRange(
        original, 30, 50
    );

    assert.equal(result.length, 2);
    assert.equal(timelineDuration(result), 80);
});

test("Remove section across multiple clips", () => {
    const result = removeRange(
        repeated, 35, 75
    );

    assert.equal(timelineDuration(result), 60);
});

test("Speed-aware playhead", () => {
    const fast = [{
        ...createClip(asset),
        speed: 2,
    }];

    assert.equal(timelineDuration(fast), 50);

    assert.equal(
        locateClip(fast, 20).sourceTime,
        40
    );
});

test("Speed-aware splitting", () => {
    const fast = [{
        ...createClip(asset),
        speed: 2,
    }];

    const result = splitClip(fast, 20);

    assert.equal(result[0].end, 40);
    assert.equal(timelineDuration(result), 50);
});

test("Prevent splitting at clip boundary", () => {
    const result = splitClip(original, 0);
    assert.equal(result.length, 1);
});

test("Prevent deleting final clip", () => {
    const result = deleteClip(
        original,
        original[0].id
    );

    assert.equal(result.length, 1);
});

test("Prevent removing entire sequence", () => {
    const result = removeRange(
        original, 0, 100
    );

    assert.equal(timelineDuration(result), 100);
});

test("Restore saved project clips", () => {
    const result = normalizeClips([{
        asset_id: asset.id,
        start: 10,
        end: 60,
    }]);

    assert.ok(result[0].id);
    assert.equal(result[0].speed, 1);
    assert.equal(timelineDuration(result), 50);
});

test("Original source remains unchanged", () => {
    assert.equal(original[0].start, 0);
    assert.equal(original[0].end, 100);
});

console.log(
    `\n=== ALL ${passed} TIMELINE TESTS PASSED ===`
);
