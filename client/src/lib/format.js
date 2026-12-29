export const STATUS_OPTIONS = [
  'Under review',
  'Planned',
  'In progress',
  'Done',
  'Declined',
];

export function formatDhakaDate(isoString) {
  if (!isoString) return '';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(isoString));
  } catch {
    return '';
  }
}

export function formatDhakaDateTime(isoString) {
  if (!isoString) return '';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(isoString));
  } catch {
    return '';
  }
}

export function getStatusStyle(status) {
  switch (status) {
    case 'Planned':
      return {
        color: '#d97706',
        borderColor: 'rgba(217, 119, 6, 0.35)',
        backgroundColor: 'rgba(217, 119, 6, 0.08)',
      };
    case 'In progress':
      return {
        color: 'var(--heat-500)',
        borderColor: 'var(--heat-border)',
        backgroundColor: 'var(--heat-soft)',
      };
    case 'Done':
      return {
        color: '#16a34a',
        borderColor: 'rgba(22, 163, 74, 0.35)',
        backgroundColor: 'rgba(22, 163, 74, 0.08)',
      };
    case 'Declined':
      return {
        color: 'var(--text-muted)',
        borderColor: 'var(--border-input)',
        backgroundColor: 'var(--bg-surface)',
      };
    default:
      return {
        color: 'var(--text-secondary)',
        borderColor: 'var(--border-input)',
        backgroundColor: 'transparent',
      };
  }
}
