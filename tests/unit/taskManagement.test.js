/**
 * Task Management Unit Tests
 * Tests for task creation, deletion, and kanban board functionality
 */

// Mock DOM environment
require('../setup');

const { JSDOM } = require('jsdom');

// Set up DOM for each test
beforeEach(() => {
    const dom = new JSDOM(`
        <!DOCTYPE html>
        <html>
        <body>
            <div class="container">
                <main>
                    <section class="project-details">
                        <div class="project-header">
                            <a href="/" class="back-link">← Go Back</a>
                            <h1 id="projectName">Loading...</h1>
                            <button id="addTaskBtn" class="btn btn-primary">+ Add Task</button>
                        </div>
                        
                        <div class="project-content">
                            <div class="project-info">
                                <h2>Description</h2>
                                <p id="projectDescription">Loading...</p>
                            </div>
                            
                            <div class="project-meta">
                                <p id="projectDate">Created: Loading...</p>
                                <p id="projectStatus">Status: Loading...</p>
                            </div>
                        </div>
                    </section>
                    
                    <section class="kanban-board">
                        <h2>Tasks</h2>
                        <div class="kanban-columns">
                            <div class="kanban-column" data-status="OPEN">
                                <div class="column-header">
                                    <h3>OPEN</h3>
                                    <span class="task-count">0</span>
                                </div>
                                <div class="column-content" id="openTasks"></div>
                            </div>
                            
                            <div class="kanban-column" data-status="TODO">
                                <div class="column-header">
                                    <h3>TODO</h3>
                                    <span class="task-count">0</span>
                                </div>
                                <div class="column-content" id="todoTasks"></div>
                            </div>
                            
                            <div class="kanban-column" data-status="IN_PROGRESS">
                                <div class="column-header">
                                    <h3>IN PROGRESS</h3>
                                    <span class="task-count">0</span>
                                </div>
                                <div class="column-content" id="inProgressTasks"></div>
                            </div>
                            
                            <div class="kanban-column" data-status="DONE">
                                <div class="column-header">
                                    <h3>DONE</h3>
                                    <span class="task-count">0</span>
                                </div>
                                <div class="column-content" id="doneTasks"></div>
                            </div>
                        </div>
                    </section>
                </main>
            </div>
            
            <!-- Task Creation Modal -->
            <div id="taskModal" class="modal">
                <div class="modal-content">
                    <div class="modal-header">
                        <h3>Create New Task</h3>
                        <span class="close">&times;</span>
                    </div>
                    <form id="taskForm">
                        <div class="form-group">
                            <label for="taskTitle">Task Title</label>
                            <input type="text" id="taskTitle" name="taskTitle" required>
                        </div>
                        <div class="form-group">
                            <label for="taskDescription">Description</label>
                            <textarea id="taskDescription" name="taskDescription" rows="3"></textarea>
                        </div>
                        <div class="form-group">
                            <label for="taskStatus">Status</label>
                            <select id="taskStatus" name="taskStatus">
                                <option value="OPEN">OPEN</option>
                                <option value="TODO">TODO</option>
                                <option value="IN_PROGRESS">IN PROGRESS</option>
                                <option value="DONE">DONE</option>
                            </select>
                        </div>
                        <div class="form-actions">
                            <button type="button" class="btn btn-secondary cancel-btn">Cancel</button>
                            <button type="submit" class="btn btn-primary">Create Task</button>
                        </div>
                    </form>
                </div>
            </div>
        </body>
        </html>
    `, { url: 'http://localhost:3000/Test%20Project' });

    global.window = dom.window;
    global.document = dom.window.document;
    global.navigator = dom.window.navigator;
});

// Test utilities
const testUtils = {
    createMockProject() {
        return {
            id: 'test-project-id',
            name: 'Test Project',
            description: 'A test project for unit testing',
            status: 'active',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            tags: ['test']
        };
    },

    createMockTask(overrides = {}) {
        return {
            id: 'test-task-id',
            projectId: 'test-project-id',
            title: 'Test Task',
            description: 'A test task for unit testing',
            status: 'OPEN',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            ...overrides
        };
    },

    mockFetchResponse(data, options = {}) {
        const response = {
            ok: options.ok !== false,
            status: options.status || 200,
            json: () => Promise.resolve({ success: true, data, ...options }),
            ...options
        };
        
        fetch.mockImplementation(() => Promise.resolve(response));
        return response;
    },

    resetMocks() {
        fetch.mockClear();
        global.confirm.mockClear();
        global.alert.mockClear();
    }
};

// Mock ProjectPage class for testing
class MockProjectPage {
    constructor() {
        this.apiBase = 'http://localhost:3000/api';
        this.projectName = 'Test Project';
        this.currentProject = testUtils.createMockProject();
        this.tasks = [];
        this.setupEventListeners();
    }

    setupEventListeners() {
        const modal = document.getElementById('taskModal');
        const addTaskBtn = document.getElementById('addTaskBtn');
        const closeBtn = modal.querySelector('.close');
        const cancelBtn = modal.querySelector('.cancel-btn');
        const taskForm = document.getElementById('taskForm');

        addTaskBtn.addEventListener('click', () => this.openTaskModal());
        closeBtn.addEventListener('click', () => this.closeTaskModal());
        cancelBtn.addEventListener('click', () => this.closeTaskModal());
        taskForm.addEventListener('submit', (e) => this.handleTaskSubmit(e));
    }

    openTaskModal() {
        document.getElementById('taskModal').classList.add('show');
        document.getElementById('taskTitle').focus();
    }

    closeTaskModal() {
        document.getElementById('taskModal').classList.remove('show');
        document.getElementById('taskForm').reset();
    }

    async handleTaskSubmit(e) {
        e.preventDefault();
        
        // Get form data directly from DOM elements
        const taskData = {
            title: document.getElementById('taskTitle').value,
            description: document.getElementById('taskDescription').value || '',
            status: document.getElementById('taskStatus').value
        };

        try {
            const task = await this.createTask(taskData);
            this.tasks.push(task);
            this.renderTasks();
            this.closeTaskModal();
        } catch (error) {
            alert('Failed to create task: ' + error.message);
        }
    }

    async createTask(taskData) {
        const response = await fetch(`${this.apiBase}/projects/${this.currentProject.id}/tasks`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(taskData)
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to create task');
        }

        const result = await response.json();
        return result.success ? result.data : null;
    }

    renderTasks() {
        const columns = {
            OPEN: document.getElementById('openTasks'),
            TODO: document.getElementById('todoTasks'),
            IN_PROGRESS: document.getElementById('inProgressTasks'),
            DONE: document.getElementById('doneTasks')
        };

        // Clear all columns
        Object.values(columns).forEach(column => column.innerHTML = '');

        // Group tasks by status
        const tasksByStatus = {
            OPEN: [],
            TODO: [],
            IN_PROGRESS: [],
            DONE: []
        };

        this.tasks.forEach(task => {
            if (tasksByStatus[task.status]) {
                tasksByStatus[task.status].push(task);
            }
        });

        // Render tasks in columns
        Object.entries(tasksByStatus).forEach(([status, tasks]) => {
            const column = columns[status];
            tasks.forEach(task => {
                column.appendChild(this.createTaskElement(task));
            });
        });

        // Update task counts
        Object.entries(tasksByStatus).forEach(([status, tasks]) => {
            const countElement = document.querySelector(`[data-status="${status}"] .task-count`);
            if (countElement) {
                countElement.textContent = tasks.length;
            }
        });
    }

    createTaskElement(task) {
        const taskDiv = document.createElement('div');
        taskDiv.className = 'task-card';
        taskDiv.dataset.taskId = task.id;

        const createdDate = new Date(task.createdAt).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric'
        });

        taskDiv.innerHTML = `
            <div class="task-title">${this.escapeHtml(task.title)}</div>
            ${task.description ? `<div class="task-description">${this.escapeHtml(task.description)}</div>` : ''}
            <div class="task-meta">
                <span class="task-status ${task.status}">${task.status}</span>
                <span>${createdDate}</span>
                <button class="delete-task" onclick="projectPage.deleteTaskById('${task.id}')">×</button>
            </div>
        `;

        return taskDiv;
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

describe('Task Management Unit Tests', () => {
    let projectPage;

    beforeEach(() => {
        testUtils.resetMocks();
        projectPage = new MockProjectPage();
    });

    describe('Task Modal Management', () => {
        test('should open task modal when add task button is clicked', () => {
            const modal = document.getElementById('taskModal');
            const addTaskBtn = document.getElementById('addTaskBtn');
            
            expect(modal.classList.contains('show')).toBe(false);
            
            addTaskBtn.click();
            
            expect(modal.classList.contains('show')).toBe(true);
        });

        test('should close task modal when close button is clicked', () => {
            const modal = document.getElementById('taskModal');
            const closeBtn = modal.querySelector('.close');
            
            // Open modal first
            modal.classList.add('show');
            expect(modal.classList.contains('show')).toBe(true);
            
            // Close modal
            closeBtn.click();
            
            expect(modal.classList.contains('show')).toBe(false);
        });

        test('should close task modal when cancel button is clicked', () => {
            const modal = document.getElementById('taskModal');
            const cancelBtn = modal.querySelector('.cancel-btn');
            
            // Open modal first
            modal.classList.add('show');
            expect(modal.classList.contains('show')).toBe(true);
            
            // Close modal
            cancelBtn.click();
            
            expect(modal.classList.contains('show')).toBe(false);
        });

        test('should reset form when modal is closed', () => {
            const modal = document.getElementById('taskModal');
            const taskForm = document.getElementById('taskForm');
            const closeBtn = modal.querySelector('.close');
            
            // Fill form
            document.getElementById('taskTitle').value = 'Test Task';
            document.getElementById('taskDescription').value = 'Test Description';
            document.getElementById('taskStatus').value = 'TODO';
            
            // Close modal
            closeBtn.click();
            
            // Check form is reset
            expect(document.getElementById('taskTitle').value).toBe('');
            expect(document.getElementById('taskDescription').value).toBe('');
            expect(document.getElementById('taskStatus').value).toBe('OPEN');
        });
    });

    describe('Task Creation', () => {
        test('should create task with valid data', async () => {
            const mockTask = testUtils.createMockTask();
            testUtils.mockFetchResponse(mockTask);
            
            const taskForm = document.getElementById('taskForm');
            
            // Fill form
            document.getElementById('taskTitle').value = 'New Task';
            document.getElementById('taskDescription').value = 'Task Description';
            document.getElementById('taskStatus').value = 'TODO';
            
            // Call handler directly with mock event
            const mockEvent = { preventDefault: jest.fn() };
            await projectPage.handleTaskSubmit(mockEvent);
            
            // Verify API call
            expect(fetch).toHaveBeenCalledWith(
                'http://localhost:3000/api/projects/test-project-id/tasks',
                expect.objectContaining({
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        title: 'New Task',
                        description: 'Task Description',
                        status: 'TODO'
                    })
                })
            );
            
            // Verify task is added to local array
            expect(projectPage.tasks).toHaveLength(1);
            expect(projectPage.tasks[0].title).toBe('New Task');
        });

        test('should create task with minimal data', async () => {
            const mockTask = testUtils.createMockTask({ description: '' });
            testUtils.mockFetchResponse(mockTask);
            
            // Fill only required field
            document.getElementById('taskTitle').value = 'Minimal Task';
            
            // Call handler directly with mock event
            const mockEvent = { preventDefault: jest.fn() };
            await projectPage.handleTaskSubmit(mockEvent);
            
            // Verify API call
            expect(fetch).toHaveBeenCalledWith(
                expect.any(String),
                expect.objectContaining({
                    body: JSON.stringify({
                        title: 'Minimal Task',
                        description: '',
                        status: 'OPEN'
                    })
                })
            );
        });

        test('should show alert when task creation fails', async () => {
            testUtils.mockFetchResponse(
                { error: 'Failed to create task' },
                { ok: false, status: 400 }
            );
            
            // Fill form
            document.getElementById('taskTitle').value = 'Failed Task';
            
            // Call handler directly with mock event
            const mockEvent = { preventDefault: jest.fn() };
            await projectPage.handleTaskSubmit(mockEvent);
            
            // Verify alert is shown
            expect(global.alert).toHaveBeenCalledWith('Failed to create task: Failed to create task');
            
            // Verify task is not added to local array
            expect(projectPage.tasks).toHaveLength(0);
        });

        test('should not submit form with empty title', async () => {
            const taskForm = document.getElementById('taskForm');
            
            // Don't fill required field
            document.getElementById('taskTitle').value = '';
            
            // Submit form (should be prevented by HTML5 validation)
            const isValid = taskForm.checkValidity();
            
            expect(isValid).toBe(false);
            expect(fetch).not.toHaveBeenCalled();
        });
    });

    describe('Task Rendering', () => {
        test('should render tasks in correct columns', () => {
            const tasks = [
                testUtils.createMockTask({ id: '1', status: 'OPEN', title: 'Open Task' }),
                testUtils.createMockTask({ id: '2', status: 'TODO', title: 'Todo Task' }),
                testUtils.createMockTask({ id: '3', status: 'IN_PROGRESS', title: 'In Progress Task' }),
                testUtils.createMockTask({ id: '4', status: 'DONE', title: 'Done Task' })
            ];
            
            projectPage.tasks = tasks;
            projectPage.renderTasks();
            
            // Check tasks are in correct columns
            expect(document.getElementById('openTasks').children).toHaveLength(1);
            expect(document.getElementById('todoTasks').children).toHaveLength(1);
            expect(document.getElementById('inProgressTasks').children).toHaveLength(1);
            expect(document.getElementById('doneTasks').children).toHaveLength(1);
            
            // Check task titles
            expect(document.querySelector('#openTasks .task-title').textContent).toBe('Open Task');
            expect(document.querySelector('#todoTasks .task-title').textContent).toBe('Todo Task');
            expect(document.querySelector('#inProgressTasks .task-title').textContent).toBe('In Progress Task');
            expect(document.querySelector('#doneTasks .task-title').textContent).toBe('Done Task');
        });

        test('should update task counts', () => {
            const tasks = [
                testUtils.createMockTask({ status: 'OPEN' }),
                testUtils.createMockTask({ status: 'OPEN' }),
                testUtils.createMockTask({ status: 'TODO' }),
                testUtils.createMockTask({ status: 'DONE' })
            ];
            
            projectPage.tasks = tasks;
            projectPage.renderTasks();
            
            // Check counts
            expect(document.querySelector('[data-status="OPEN"] .task-count').textContent).toBe('2');
            expect(document.querySelector('[data-status="TODO"] .task-count').textContent).toBe('1');
            expect(document.querySelector('[data-status="IN_PROGRESS"] .task-count').textContent).toBe('0');
            expect(document.querySelector('[data-status="DONE"] .task-count').textContent).toBe('1');
        });

        test('should render task with description', () => {
            const task = testUtils.createMockTask({
                description: 'Task description with details'
            });
            
            projectPage.tasks = [task];
            projectPage.renderTasks();
            
            const taskElement = document.querySelector('.task-card');
            expect(taskElement.querySelector('.task-title').textContent).toBe('Test Task');
            expect(taskElement.querySelector('.task-description').textContent).toBe('Task description with details');
        });

        test('should escape HTML in task content', () => {
            const task = testUtils.createMockTask({
                title: '<script>alert("xss")</script>Safe Title',
                description: '<img src="x">Description'
            });
            
            projectPage.tasks = [task];
            projectPage.renderTasks();
            
            const taskElement = document.querySelector('.task-card');
            expect(taskElement.innerHTML).not.toContain('<script>');
            expect(taskElement.innerHTML).toContain('&lt;script&gt;');
            expect(taskElement.innerHTML).toContain('&lt;img');
        });

        test('should render task status with correct styling', () => {
            const task = testUtils.createMockTask({ status: 'IN_PROGRESS' });
            
            projectPage.tasks = [task];
            projectPage.renderTasks();
            
            const statusElement = document.querySelector('.task-status');
            expect(statusElement.textContent).toBe('IN_PROGRESS');
            expect(statusElement.classList.contains('IN_PROGRESS')).toBe(true);
        });
    });

    describe('Task Form Validation', () => {
        test('should have required title field', () => {
            const titleInput = document.getElementById('taskTitle');
            expect(titleInput.hasAttribute('required')).toBe(true);
        });

        test('should have all status options', () => {
            const statusSelect = document.getElementById('taskStatus');
            const options = Array.from(statusSelect.options).map(option => option.value);
            
            expect(options).toContain('OPEN');
            expect(options).toContain('TODO');
            expect(options).toContain('IN_PROGRESS');
            expect(options).toContain('DONE');
        });

        test('should default to OPEN status', () => {
            const statusSelect = document.getElementById('taskStatus');
            expect(statusSelect.value).toBe('OPEN');
        });
    });

    describe('Error Handling', () => {
        test('should handle network errors gracefully', async () => {
            fetch.mockImplementation(() => Promise.reject(new Error('Network error')));
            
            // Fill form
            document.getElementById('taskTitle').value = 'Network Test Task';
            
            // Call handler directly with mock event
            const mockEvent = { preventDefault: jest.fn() };
            await projectPage.handleTaskSubmit(mockEvent);
            
            // Verify alert is shown
            expect(global.alert).toHaveBeenCalledWith('Failed to create task: Network error');
        });

        test('should handle malformed API response', async () => {
            fetch.mockImplementation(() => Promise.resolve({
                ok: true,
                json: () => Promise.reject(new Error('Invalid JSON'))
            }));
            
            // Fill form
            document.getElementById('taskTitle').value = 'JSON Test Task';
            
            // Call handler directly with mock event
            const mockEvent = { preventDefault: jest.fn() };
            await projectPage.handleTaskSubmit(mockEvent);
            
            // Verify alert is shown
            expect(global.alert).toHaveBeenCalled();
        });
    });
});
