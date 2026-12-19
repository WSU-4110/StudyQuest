function DifficultyPicker({ difficulties, value, onChange }) {
  const picked = difficulties.find((level) => level.id === value) ?? difficulties[0]

  return (
    <fieldset className="difficulty-picker pixel-panel">
      <legend className="difficulty-legend">Difficulty</legend>
      <div className="difficulty-options">
        {difficulties.map((level) => (
          <label
            key={level.id}
            className={`difficulty-option px-round is-${level.id}${level.id === picked.id ? ' is-picked' : ''}`}
          >
            <input
              type="radio"
              name="difficulty"
              value={level.id}
              checked={level.id === picked.id}
              onChange={() => onChange(level.id)}
            />
            <span className="difficulty-name">{level.name}</span>
            <span className="difficulty-summary">{level.summary}</span>
            {level.reward ? <span className="difficulty-reward">{level.reward}</span> : null}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export default DifficultyPicker
