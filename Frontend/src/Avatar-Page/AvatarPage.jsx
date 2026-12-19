import { Link, useLocation, useNavigate } from 'react-router-dom'
import { SIGNED_IN_HOME } from '../components/RouteGuards.jsx'
import AvatarEditor from './AvatarEditor.jsx'
import useAvatarEditor from './useAvatarEditor.js'
import './AvatarPage.css'

export default function AvatarPage() {
  const navigate = useNavigate()
  const firstTime = useLocation().state?.firstTime === true
  const editor = useAvatarEditor()

  async function handleSave() {
    try {
      await editor.save()
      if (firstTime) navigate(SIGNED_IN_HOME)
      else editor.setMessage('Avatar saved!')
    } catch (error) {
      editor.setMessage(error.message)
    }
  }

  return (
    <section className="avatar-page">
      <h1>{firstTime ? 'Welcome! Create your character' : 'Create your character'}</h1>

      <AvatarEditor
        editor={editor}
        leading={
          firstTime && (
            <Link className="pixel-btn pixel-btn--ghost" to={SIGNED_IN_HOME}>
              Skip for now
            </Link>
          )
        }
        trailing={
          <button
            type="button"
            className="pixel-btn pixel-btn--gold"
            disabled={editor.busy}
            onClick={handleSave}
          >
            {editor.status === 'saving' ? 'Saving…' : 'Save'}
          </button>
        }
      />
    </section>
  )
}
