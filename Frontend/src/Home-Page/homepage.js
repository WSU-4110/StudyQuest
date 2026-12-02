export const getQuizPath = (setId) => `/studysets/${setId}`;
export function getScorePercentage(attempt) {
    if (!attempt || attempt.total <= 0) return null;

    return Math.round((attempt.correct / attempt.total) * 100);
}

export function getUniqueRecentAttempts(data) {
    const opened = new Set();
    const recent = [];

    for (const attempt of data ?? []) {
        if (opened.has(attempt.study_set_title)) continue;

        opened.add(attempt.study_set_title);
        recent.push(attempt);
    }

    return recent;
}

export function getPlayedCards(attempts, studySets) {
    return attempts
        .map((attempt) => ({
            attempt,
            set: studySets.find(
                (s) => s.title === attempt.study_set_title
            ),
        }))
        .filter((card) => card.set);
}

export function getFillerCards(studySets, playedCards) {
    const playedIds = new Set(
        playedCards.map((card) => card.set.id)
    );

    return studySets
        .filter((s) => !playedIds.has(s.id))
        .map((set) => ({ attempt: null, set }));
}

export function buildRecentStudysetCards(
    attempts,
    studySets,
    max = 6
) {
    const playedCards = getPlayedCards(attempts, studySets);
    const fillerCards = getFillerCards(studySets, playedCards);

    return [...playedCards, ...fillerCards].slice(0, max);
}

export function progressStats(attempts) {
    const scored = attempts.filter((a) => a.total > 0);

    const average = scored.length
        ? Math.round(
              (scored.reduce(
                  (sum, a) => sum + a.correct / a.total,
                  0
              ) / scored.length) * 100
          )
        : null;

    return [
        {
            label: "Average score",
            value: average !== null ? `${average}%` : "–",
        },
        {
            label: "Quizzes taken",
            value: attempts.length,
        },
    ];
}
