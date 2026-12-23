import { X } from 'lucide-react'

export const codeOf = (c) => `${c.course_type}*${c.course_code}`
export const fullCode = (c) => (c.section ? `${codeOf(c)}*${c.section}` : codeOf(c))

/** The courses, as words in the sentence. New blocks fly out of these. */
export default function CourseList({ courses, paint, onRemove }) {
  return courses.map((c) => (
    <span key={fullCode(c)}>
      <span data-chip={codeOf(c)} style={paint(codeOf(c))} className="chip narrow">
        <span translate="no">{fullCode(c)}</span>
        <button type="button" aria-label={`Remove ${fullCode(c)}`} onClick={() => onRemove(c)}>
          <X size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      </span>{' '}
    </span>
  ))
}
