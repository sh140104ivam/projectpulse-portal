const { z } = require('zod');

const PROJECT_STATUSES = ['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED'];
const TASK_STATUSES = ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'];
const ROLES = ['Admin', 'Manager', 'Client'];

const dateError = (message) => ({ errorMap: () => ({ message }) });
const emptyToNull = (v) => (v === '' ? null : v);

/* ---------- Auth ---------- */
const register = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(160),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be at most 72 characters')
    .regex(/[A-Za-z]/, 'Password must contain a letter')
    .regex(/\d/, 'Password must contain a number'),
});

const login = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required').max(72),
});

/* ---------- Users ---------- */
const updateRole = z.object({ role: z.enum(ROLES, { errorMap: () => ({ message: 'Invalid role' }) }) });

const listUsersQuery = z.object({
  role: z.enum(ROLES).optional(),
  team: z.enum(['true', 'false']).optional(),
});

/* ---------- Projects ---------- */
const createProject = z.object({
  name: z.string().trim().min(3, 'Project name must be at least 3 characters').max(120),
  description: z.string().trim().max(2000).optional().default(''),
  clientId: z.string().min(1, 'Please select a client'),
  managerId: z.preprocess(emptyToNull, z.string().nullable().optional()),
  budget: z.coerce
    .number({ invalid_type_error: 'Budget must be a number' })
    .min(0, 'Budget cannot be negative')
    .max(1e12, 'Budget is too large')
    .default(0),
  deadline: z.coerce.date(dateError('Please enter a valid deadline')),
  status: z.enum(PROJECT_STATUSES).default('PLANNING'),
});

// partial() wraps each field in optional(), so defaults are NOT applied on update.
const updateProject = createProject.partial();

const listProjectsQuery = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
});

/* ---------- Tasks ---------- */
const taskFields = {
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(120, 'Title is too long'),
  description: z.string().trim().max(2000).optional().default(''),
  status: z.enum(TASK_STATUSES).default('TODO'),
  priority: z.enum(PRIORITIES).default('MEDIUM'),
  assigneeId: z.preprocess(emptyToNull, z.string().nullable().optional()),
  dueDate: z.preprocess(emptyToNull, z.coerce.date(dateError('Please enter a valid due date')).nullable().optional()),
  isMilestone: z.boolean().default(false),
};

const createTask = z.object(taskFields);
// Status changes go through the dedicated /move endpoint so ordering + audit stay consistent.
const updateTask = z.object(taskFields).omit({ status: true }).partial();

const moveTask = z.object({
  status: z.enum(TASK_STATUSES, { errorMap: () => ({ message: 'Invalid status' }) }),
  index: z.coerce.number().int().min(0).optional(),
});

const listTasksQuery = z.object({ priority: z.enum(PRIORITIES).optional() });

const pageQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  cursor: z.string().min(1).optional(),
});

module.exports = {
  PROJECT_STATUSES,
  TASK_STATUSES,
  PRIORITIES,
  ROLES,
  register,
  login,
  updateRole,
  listUsersQuery,
  createProject,
  updateProject,
  listProjectsQuery,
  createTask,
  updateTask,
  moveTask,
  listTasksQuery,
  pageQuery,
};
