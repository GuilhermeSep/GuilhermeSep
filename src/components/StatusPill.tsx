import type { Status } from '../lib/types'
const label: Record<Status, string> = { pending: 'Aguardando', confirmed: 'Confirmado', declined: 'Recusado', cancelled: 'Cancelado' }
export const StatusPill = ({ status }: { status: Status }) => <span className={`status status--${status}`}>{label[status]}</span>
