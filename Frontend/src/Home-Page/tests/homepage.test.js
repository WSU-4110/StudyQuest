
import { describe, it, expect } from 'vitest';

import {
    getQuizPath,
    getScorePercentage,
    getUniqueRecentAttempts,
    getPlayedCards,
    getFillerCards,
    buildRecentStudysetCards,
    progressStats
} from '../homepage.js';

describe('getQuizPath', () => {
    it('returns the correct study set URL', () => {
        expect(getQuizPath(5)).toBe('/studysets/5');
    });
});
describe('getScorePercentage', () => {
    it('calculates the correct percentage', () => {
        expect(getScorePercentage({ correct: 8, total: 10 })).toBe(80);
    });

    it('returns null when total is zero', () => {
        expect(getScorePercentage({ correct: 0, total: 0 })).toBeNull();
    });

    it('returns null for a missing attempt', () => {
    expect(getScorePercentage(null)).toBeNull();
    });
    it('rounds to the nearest whole number', () => {
        expect(getScorePercentage({ correct: 2, total: 3 })).toBe(67);
    });
});

describe('getUniqueRecentAttempts', () => {
    it('removes duplicate study sets', () => {
        const attempts = [
            { study_set_title: 'Math' },
            { study_set_title: 'Science' },
            { study_set_title: 'Math' },
        ];

        expect(getUniqueRecentAttempts(attempts)).toHaveLength(2);
    });

    it('returns an empty array for undefined data', () => {
        expect(getUniqueRecentAttempts(undefined)).toEqual([]);
    });
});

describe('getPlayedCards', () => {
    it('matches attempts with existing study sets', () => {
        const attempts = [{ study_set_title: 'Math' }];
        const studySets = [{ id: 1, title: 'Math' }];

        expect(getPlayedCards(attempts, studySets)).toEqual([
            { attempt: attempts[0], set: studySets[0] },
        ]);
    });

    it('ignores attempts without matching study sets', () => {
        expect(
            getPlayedCards(
                [{ study_set_title: 'History' }],
                [{ id: 1, title: 'Math' }]
            )
        ).toEqual([]);
    });
});

describe('getFillerCards', () => {
    it('returns study sets that have not been played', () => {
        const studySets = [
            { id: 1, title: 'Math' },
            { id: 2, title: 'Science' },
        ];

        const playedCards = [{ set: studySets[0] }];

        expect(getFillerCards(studySets, playedCards)).toEqual([
            { attempt: null, set: studySets[1] },
        ]);
    });
});

describe('buildRecentStudysetCards', () => {
    it('combines played and unplayed study sets', () => {
        const attempts = [{ study_set_title: 'Math' }];
        const studySets = [
            { id: 1, title: 'Math' },
            { id: 2, title: 'Science' },
        ];

        expect(
            buildRecentStudysetCards(attempts, studySets)
        ).toHaveLength(2);
    });

    it('limits the cards to six', () => {
        const studySets = Array.from(
            { length: 8 },
            (_, i) => ({ id: i + 1, title: `Set ${i + 1}` })
        );

        expect(
            buildRecentStudysetCards([], studySets)
        ).toHaveLength(6);
    });
});

describe('progressStats', () => {
    it('calculates the average score correctly', () => {
        const attempts = [
            { correct: 8, total: 10 },
            { correct: 6, total: 10 },
        ];

        expect(progressStats(attempts)[0].value).toBe('70%');
    });

    it('returns a dash when there are no scored attempts', () => {
        expect(progressStats([])[0].value).toBe('–');
    });

    it('counts all quizzes taken', () => {
        const attempts = [
            { correct: 8, total: 10 },
            { correct: 0, total: 0 },
        ];

        expect(progressStats(attempts)[1].value).toBe(2);
    });
});
