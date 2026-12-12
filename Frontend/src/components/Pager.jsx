// ◀ 1 / 3 ▶ under a paged list. Hidden when everything fits on one page.
export default function Pager({ page, pageCount, onChange, label }) {
  if (pageCount <= 1) return null

  return (
    <nav className="pager" aria-label={`${label} pages`}>
      <button
        type="button"
        className="pixel-btn pixel-btn--ghost pixel-btn--icon"
        aria-label={`Previous ${label.toLowerCase()}`}
        data-sound="carousel-prev"
        disabled={page === 0}
        onClick={() => onChange(page - 1)}
      >
        ◀
      </button>

      <span className="pager-count" aria-live="polite">
        {page + 1} / {pageCount}
      </span>

      <button
        type="button"
        className="pixel-btn pixel-btn--ghost pixel-btn--icon"
        aria-label={`Next ${label.toLowerCase()}`}
        data-sound="carousel-next"
        disabled={page === pageCount - 1}
        onClick={() => onChange(page + 1)}
      >
        ▶
      </button>
    </nav>
  )
}
