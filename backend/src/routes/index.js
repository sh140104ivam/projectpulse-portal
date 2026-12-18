const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const v = require('../validators');

const auth = require('../controllers/auth.controller');
const users = require('../controllers/user.controller');
const projects = require('../controllers/project.controller');
const tasks = require('../controllers/task.controller');
const dashboard = require('../controllers/dashboard.controller');
const activity = require('../controllers/activity.controller');
const reports = require('../controllers/report.controller');

const staff = authorize('Admin', 'Manager');

/* ---- Auth (public) ---- */
router.post('/auth/register', validate(v.register), auth.register);
router.post('/auth/login', validate(v.login), auth.login);
router.get('/auth/me', authenticate, auth.me);

/* ---- Everything below requires a valid JWT ---- */
router.use(authenticate);

/* ---- Users ---- */
router.get('/users', staff, validate(v.listUsersQuery, 'query'), users.list);
router.patch('/users/:id/role', authorize('Admin'), validate(v.updateRole), users.updateRole);

/* ---- Dashboard ---- */
router.get('/dashboard', dashboard.summary);

/* ---- Global audit feed (Admin only) ---- */
router.get('/activity', authorize('Admin'), validate(v.pageQuery, 'query'), activity.global);

/* ---- Projects ---- */
router.get('/projects', validate(v.listProjectsQuery, 'query'), projects.list);
router.post('/projects', staff, validate(v.createProject), projects.create);
router.get('/projects/:id', projects.get);
router.patch('/projects/:id', staff, validate(v.updateProject), projects.update);
router.delete('/projects/:id', staff, projects.remove);

/* ---- Project sub-resources ---- */
router.get('/projects/:id/tasks', validate(v.listTasksQuery, 'query'), tasks.listForProject);
router.post('/projects/:id/tasks', staff, validate(v.createTask), tasks.create);
router.get('/projects/:id/activity', validate(v.pageQuery, 'query'), activity.forProject);
router.get('/projects/:id/report.csv', reports.csv);
router.get('/projects/:id/report.pdf', reports.pdf);

/* ---- Tasks ---- */
router.patch('/tasks/:id', staff, validate(v.updateTask), tasks.update);
router.patch('/tasks/:id/move', staff, validate(v.moveTask), tasks.move);
router.delete('/tasks/:id', staff, tasks.remove);

module.exports = router;
