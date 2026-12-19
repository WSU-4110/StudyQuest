import './TitledName.css'

export function titleKey(title) {
  return String(title ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function TitledName({ name, title }) {
  const key = titleKey(title)
  return (
    <span className={key ? `titled-name titled-name--${key}` : 'titled-name'}>
      {name}
    </span>
  )
}

export default TitledName
