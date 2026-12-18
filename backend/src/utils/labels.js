const STATUS_LABELS = {
  TODO: 'To Do',
  IN_PROGRESS: 'In Progress',
  REVIEW: 'Review',
  DONE: 'Done',
};

const STATUS_ORDER = ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'];

const PRIORITY_LABELS = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High' };

const PROJECT_STATUS_LABELS = {
  PLANNING: 'Planning',
  ACTIVE: 'Active',
  ON_HOLD: 'On Hold',
  COMPLETED: 'Completed',
};

module.exports = { STATUS_LABELS, STATUS_ORDER, PRIORITY_LABELS, PROJECT_STATUS_LABELS };
