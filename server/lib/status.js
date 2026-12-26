export const POST_STATUSES = [
  'Under review',
  'Planned',
  'In progress',
  'Done',
  'Declined',
];

export const DEFAULT_STATUS = 'Under review';
export const MAX_STATUS_NOTE_LENGTH = 280;

export function isValidStatus(status) {
  return typeof status === 'string' && POST_STATUSES.includes(status);
}

export function validateStatusUpdate({ status, status_note } = {}) {
  if (!isValidStatus(status)) {
    return {
      error: `Invalid status. Allowed values: ${POST_STATUSES.join(', ')}.`,
    };
  }

  let normalizedNote;
  if (status_note !== undefined) {
    if (status_note === null) {
      normalizedNote = null;
    } else if (typeof status_note !== 'string') {
      return { error: 'Status note must be text.' };
    } else {
      const trimmed = status_note.trim();
      if (trimmed.length > MAX_STATUS_NOTE_LENGTH) {
        return {
          error: `Status note must be ${MAX_STATUS_NOTE_LENGTH} characters or fewer.`,
        };
      }
      normalizedNote = trimmed || null;
    }
  }

  return { status, status_note: normalizedNote };
}

export function canManagePosts(role) {
  return role === 'Owner' || role === 'Admin';
}

export function canManageAdmins(role) {
  return role === 'Owner';
}
