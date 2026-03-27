class ProjectPage {
    constructor() {
        this.apiBase = window.location.origin + '/api';
        this.projectName = this.getProjectNameFromUrl();
        this.currentProject = null;
        this.tasks = [];
        this.projectId = null;
        this.customColumns = [];
        this.currentUser = null;
        this.init();
    }

    getProjectNameFromUrl() {
        const pathParts = window.location.pathname.split('/').filter(part => part);
        return decodeURIComponent(pathParts[pathParts.length - 1] || '');
    }

    init() {
        if (this.projectName) {
            this.checkAuthentication();
            this.loadProjectDetails();
            this.setupEventListeners();
            this.setupColumnDropEvents();
            // Don't setup column drag events immediately - wait for page load
            setTimeout(() => {
                this.setupColumnDragEvents();
            }, 500);
        } else {
            this.showError('No project specified');
        }
    }

    checkAuthentication() {
        const user = JSON.parse(localStorage.getItem('user'));
        const isLoggedIn = localStorage.getItem('isLoggedIn');
        
        if (!isLoggedIn || !user) {
            window.location.href = 'login.html';
            return;
        }
        
        this.currentUser = user;
        
        // Show/hide elements based on user role
        this.updateUIForUserRole();
    }

    updateUIForUserRole() {
        const addColumnBtn = document.getElementById('addColumnBtn');
        const projectTitle = document.getElementById('projectName');
        
        if (this.currentUser && this.currentUser.role === 'admin') {
            // Admin can see and use all features
            if (addColumnBtn) addColumnBtn.style.display = 'block';
            if (projectTitle) projectTitle.textContent += ' (Admin Mode)';
        } else {
            // Regular users have limited access - hide admin-only features
            if (addColumnBtn) addColumnBtn.style.display = 'none';
            if (projectTitle) projectTitle.textContent = this.projectName;
        }
    }

    setupEventListeners() {
        // Modal controls
        const modal = document.getElementById('taskModal');
        const addTaskBtn = document.getElementById('addTaskBtn');
        const closeBtn = modal.querySelector('.close');
        const cancelBtn = modal.querySelector('.cancel-btn');
        const taskForm = document.getElementById('taskForm');

        // Open modal
        addTaskBtn.addEventListener('click', () => this.openTaskModal());

        // Close modal
        closeBtn.addEventListener('click', () => this.closeTaskModal());
        cancelBtn.addEventListener('click', () => this.closeTaskModal());

        // Close modal when clicking outside
        window.addEventListener('click', (e) => {
            if (e.target === modal) {
                this.closeTaskModal();
            }
        });

        // Handle form submission
        taskForm.addEventListener('submit', (e) => this.handleTaskSubmit(e));

        // Column management
        this.setupColumnEventListeners();
    }

    setupColumnEventListeners() {
        // Add column button
        const addColumnBtn = document.getElementById('addColumnBtn');
        const addColumnModal = document.getElementById('addColumnModal');
        const addColumnForm = document.getElementById('addColumnForm');
        
        addColumnBtn.addEventListener('click', () => this.openAddColumnModal());
        
        // Add column modal controls
        const addColumnCloseBtn = addColumnModal.querySelector('.close');
        const addColumnCancelBtn = addColumnModal.querySelector('.cancel-btn');
        
        addColumnCloseBtn.addEventListener('click', () => this.closeAddColumnModal());
        addColumnCancelBtn.addEventListener('click', () => this.closeAddColumnModal());
        
        // Close modal when clicking outside
        window.addEventListener('click', (e) => {
            if (e.target === addColumnModal) {
                this.closeAddColumnModal();
            }
        });
        
        // Handle add column form submission
        addColumnForm.addEventListener('submit', (e) => this.handleAddColumnSubmit(e));
        
        // Delete column buttons
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('delete-column-btn')) {
                const status = e.target.dataset.status;
                this.deleteColumn(status);
            }
        });
    }

    async loadProjectDetails() {
        try {
            const project = await this.fetchProjectByName(this.projectName);
            this.currentProject = project;
            this.projectId = project.id;
            this.renderProjectDetails(project);
            await this.loadTasks();
        } catch (error) {
            this.showError('Failed to load project: ' + error.message);
        }
    }

    async loadTasks() {
        try {
            const tasks = await this.fetchTasks();
            this.tasks = tasks;
            this.renderTasks();
        } catch (error) {
            console.error('Failed to load tasks:', error);
            // Don't show error for tasks, just continue with empty board
        }
    }

    async fetchProjectByName(projectName) {
        const response = await fetch(`${this.apiBase}/projects/name/${encodeURIComponent(projectName)}`);
        
        if (!response.ok) {
            if (response.status === 404) {
                throw new Error('Project not found');
            }
            throw new Error('Failed to fetch project');
        }

        const result = await response.json();
        return result.success ? result.data : null;
    }

    async fetchTasks() {
        const response = await fetch(`${this.apiBase}/projects/${this.currentProject.id}/tasks`);
        
        if (!response.ok) {
            if (response.status === 404) {
                return []; // No tasks yet
            }
            throw new Error('Failed to fetch tasks');
        }

        const result = await response.json();
        return result.success ? result.data : [];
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

    async deleteTask(taskId) {
        const response = await fetch(`${this.apiBase}/tasks/${taskId}`, {
            method: 'DELETE'
        });

        if (!response.ok) {
            throw new Error('Failed to delete task');
        }

        return true;
    }

    async updateTaskStatus(taskId, newStatus) {
        const response = await fetch(`${this.apiBase}/tasks/${taskId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ status: newStatus })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to update task status');
        }

        const result = await response.json();
        return result.success ? result.data : null;
    }

    async handleTaskDrop(taskId, newStatus) {
        try {
            // Find the task in local array
            const task = this.tasks.find(t => t.id === taskId);
            if (!task) {
                throw new Error('Task not found');
            }

            // Skip if status is the same
            if (task.status === newStatus) {
                return;
            }

            // Update task status via API
            const updatedTask = await this.updateTaskStatus(taskId, newStatus);
            
            // Update local task
            const taskIndex = this.tasks.findIndex(t => t.id === taskId);
            if (taskIndex !== -1) {
                this.tasks[taskIndex] = updatedTask;
            }

            // Re-render tasks
            this.renderTasks();

            // Notify dashboard of task status change
            this.notifyDashboardTaskUpdate();
        } catch (error) {
            console.error('Failed to update task status:', error);
            alert('Failed to update task status: ' + error.message);
            // Re-render tasks to ensure consistency
            this.renderTasks();
        }
    }

    notifyDashboardTaskUpdate() {
        // Send a message to the parent window (dashboard) to refresh statistics
        if (window.opener) {
            window.opener.postMessage({
                type: 'taskStatusChanged',
                projectId: this.projectId
            }, '*');
        }
    }

    renderProjectDetails(project) {
        if (!project) {
            this.showError('Project not found');
            return;
        }

        document.getElementById('projectName').innerHTML = `
            <span>${project.name}</span>
            <button id="addTaskBtn" class="btn btn-primary">+ Add Task</button>
        `;
        document.getElementById('projectDescription').textContent = project.description;
        
        // Format creation date
        const date = new Date(project.createdAt);
        const formattedDate = date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        document.getElementById('projectDate').textContent = `Created: ${formattedDate}`;
        
        // Display status
        document.getElementById('projectStatus').textContent = `Status: ${project.status || 'active'}`;
        
        // Update page title
        document.title = `${project.name} - Project Details`;
    }

    renderTasks() {
        // Get all current columns
        const columns = document.querySelectorAll('.kanban-column');
        
        // Clear all columns
        columns.forEach(column => {
            const content = column.querySelector('.column-content');
            if (content) {
                content.innerHTML = '';
            }
        });

        // Group tasks by status
        const tasksByStatus = {};
        
        // Initialize with all current columns
        columns.forEach(column => {
            const status = column.dataset.status;
            tasksByStatus[status] = [];
        });

        // Group tasks by status
        this.tasks.forEach(task => {
            if (tasksByStatus[task.status]) {
                tasksByStatus[task.status].push(task);
            }
        });

        // Render tasks in columns
        Object.entries(tasksByStatus).forEach(([status, tasks]) => {
            const column = document.querySelector(`[data-status="${status}"]`);
            if (column) {
                const content = column.querySelector('.column-content');
                tasks.forEach(task => {
                    content.appendChild(this.createTaskElement(task));
                });
            }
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
        taskDiv.draggable = true;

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

        // Add drag event listeners
        this.setupDragEvents(taskDiv, task);

        return taskDiv;
    }

    setupDragEvents(taskElement, task) {
        taskElement.addEventListener('dragstart', (e) => {
            taskElement.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', task.id);
            e.dataTransfer.setData('task-drag', 'true');
        });

        taskElement.addEventListener('dragend', (e) => {
            taskElement.classList.remove('dragging');
        });
    }

    setupColumnDropEvents() {
        const columns = document.querySelectorAll('.column-content');
        
        columns.forEach(column => {
            column.addEventListener('dragover', (e) => {
                e.preventDefault();
                
                // Only add drag-over for task drags
                if (e.dataTransfer.types.includes('task-drag')) {
                    column.classList.add('drag-over');
                }
            });

            column.addEventListener('dragleave', (e) => {
                if (e.dataTransfer.types.includes('task-drag')) {
                    column.classList.remove('drag-over');
                }
            });

            column.addEventListener('drop', (e) => {
                e.preventDefault();
                column.classList.remove('drag-over');
                
                // Only handle task drops
                if (e.dataTransfer.types.includes('task-drag')) {
                    const taskId = e.dataTransfer.getData('text/plain');
                    const newStatus = column.parentElement.dataset.status;
                    
                    this.handleTaskDrop(taskId, newStatus);
                }
            });
        });
    }

    setupColumnDragEvents() {
        console.log('Setting up column drag events...');
        
        const columns = document.querySelectorAll('.kanban-column');
        console.log('Found columns:', columns.length);
        
        columns.forEach((column, index) => {
            console.log(`Setting up events for column ${index}: ${column.dataset.status}`);
            
            // Clone the entire column once to remove all existing event listeners
            const newColumn = column.cloneNode(true);
            column.parentNode.replaceChild(newColumn, column);
            
            const header = newColumn.querySelector('.column-header h3');
            
            // Make column headers draggable
            header.draggable = true;
            
            // Setup drag events on header
            header.addEventListener('dragstart', (e) => {
                console.log('Column drag start:', newColumn.dataset.status);
                newColumn.classList.add('dragging');
                header.classList.add('dragging');
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', newColumn.dataset.status);
                e.dataTransfer.setData('column-reorder', 'true');
                console.log('Drag data set:', newColumn.dataset.status);
            });

            header.addEventListener('dragend', (e) => {
                console.log('Column drag end');
                newColumn.classList.remove('dragging');
                header.classList.remove('dragging');
                
                // Remove all drag-over classes
                document.querySelectorAll('.kanban-column').forEach(col => {
                    col.classList.remove('drag-over');
                });
            });
            
            // Setup drop events on the column
            newColumn.addEventListener('dragover', (e) => {
                e.preventDefault();
                console.log('Drag over column:', newColumn.dataset.status);
                
                // Check if this is a column reorder operation
                if (e.dataTransfer.types.includes('column-reorder')) {
                    newColumn.classList.add('drag-over');
                    console.log('Added drag-over class to:', newColumn.dataset.status);
                }
            });

            newColumn.addEventListener('dragleave', (e) => {
                console.log('Drag leave column:', newColumn.dataset.status);
                if (e.dataTransfer.types.includes('column-reorder')) {
                    newColumn.classList.remove('drag-over');
                    console.log('Removed drag-over class from:', newColumn.dataset.status);
                }
            });

            newColumn.addEventListener('drop', (e) => {
                e.preventDefault();
                console.log('Drop on column:', newColumn.dataset.status);
                newColumn.classList.remove('drag-over');
                
                // Check if this is a column reorder operation
                if (e.dataTransfer.types.includes('column-reorder')) {
                    const draggedStatus = e.dataTransfer.getData('text/plain');
                    const targetStatus = newColumn.dataset.status;
                    
                    console.log('Column drop:', draggedStatus, 'to', targetStatus);
                    
                    if (draggedStatus !== targetStatus) {
                        this.reorderColumns(draggedStatus, targetStatus);
                    }
                }
            });
        });
        
        console.log('Column drag events setup complete');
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
            
            // Notify dashboard of new task
            this.notifyDashboardTaskUpdate();
        } catch (error) {
            alert('Failed to create task: ' + error.message);
        }
    }

    openTaskModal() {
        document.getElementById('taskModal').classList.add('show');
        document.getElementById('taskTitle').focus();
    }

    closeTaskModal() {
        document.getElementById('taskModal').classList.remove('show');
        document.getElementById('taskForm').reset();
    }

    async deleteTaskById(taskId) {
        if (!confirm('Are you sure you want to delete this task?')) {
            return;
        }

        try {
            await this.deleteTask(taskId);
            this.tasks = this.tasks.filter(task => task.id !== taskId);
            this.renderTasks();
            
            // Notify dashboard of task deletion
            this.notifyDashboardTaskUpdate();
        } catch (error) {
            alert('Failed to delete task: ' + error.message);
        }
    }

    openAddColumnModal() {
        document.getElementById('addColumnModal').classList.add('show');
        document.getElementById('columnName').focus();
    }

    closeAddColumnModal() {
        document.getElementById('addColumnModal').classList.remove('show');
        document.getElementById('addColumnForm').reset();
    }

    async handleAddColumnSubmit(e) {
        e.preventDefault();
        
        const columnName = document.getElementById('columnName').value.trim();
        
        if (!columnName) {
            alert('Column name is required');
            return;
        }

        // Convert to uppercase status format
        const status = columnName.toUpperCase().replace(/\s+/g, '_');
        
        // Check if column already exists
        if (this.columnExists(status)) {
            alert('A column with this name already exists');
            return;
        }

        try {
            this.addColumn(status, columnName);
            this.closeAddColumnModal();
        } catch (error) {
            alert('Failed to add column: ' + error.message);
        }
    }

    columnExists(status) {
        const existingColumn = document.querySelector(`[data-status="${status}"]`);
        return existingColumn !== null;
    }

    addColumn(status, displayName) {
        const kanbanColumns = document.getElementById('kanbanColumns');
        
        const newColumn = document.createElement('div');
        newColumn.className = 'kanban-column';
        newColumn.dataset.status = status;
        
        newColumn.innerHTML = `
            <div class="column-header">
                <h3>${displayName}</h3>
                <span class="task-count">0</span>
                <div class="column-actions">
                    <button class="delete-column-btn" data-status="${status}">×</button>
                </div>
            </div>
            <div class="column-content" id="${status.toLowerCase()}Tasks">
                <!-- Tasks will be added here -->
            </div>
        `;
        
        kanbanColumns.appendChild(newColumn);
        
        // Add to custom columns list
        this.customColumns.push({ status, displayName });
        
        // Update task status dropdown
        this.updateTaskStatusOptions();
        
        // Re-setup drop events for new column
        this.setupColumnDropEvents();
        
        // Re-setup drag events for new column
        this.setupColumnDragEvents();
        
        // Re-render tasks to ensure they're in the correct columns
        this.renderTasks();
    }

    deleteColumn(status) {
        // Prevent deletion of default columns
        const defaultColumns = ['OPEN', 'TODO', 'IN_PROGRESS', 'DONE'];
        if (defaultColumns.includes(status)) {
            alert('Cannot delete default columns');
            return;
        }

        if (!confirm('Are you sure you want to delete this column? Any tasks in this column will be moved to OPEN.')) {
            return;
        }

        try {
            // Move tasks to OPEN column
            const tasksInColumn = this.tasks.filter(task => task.status === status);
            tasksInColumn.forEach(task => {
                task.status = 'OPEN';
                // Update task status via API
                this.updateTaskStatus(task.id, 'OPEN').catch(console.error);
            });

            // Remove column from DOM
            const column = document.querySelector(`[data-status="${status}"]`);
            if (column) {
                column.remove();
            }

            // Remove from custom columns list
            this.customColumns = this.customColumns.filter(col => col.status !== status);
            
            // Update task status dropdown
            this.updateTaskStatusOptions();
            
            // Re-render tasks
            this.renderTasks();
            
            // Notify dashboard of changes
            this.notifyDashboardTaskUpdate();
        } catch (error) {
            alert('Failed to delete column: ' + error.message);
        }
    }

    updateTaskStatusOptions() {
        const taskStatusSelect = document.getElementById('taskStatus');
        if (!taskStatusSelect) return;

        // Get current selected value
        const currentValue = taskStatusSelect.value;
        
        // Clear existing options
        taskStatusSelect.innerHTML = '';
        
        // Add default columns
        const defaultColumns = ['OPEN', 'TODO', 'IN_PROGRESS', 'DONE'];
        defaultColumns.forEach(status => {
            const option = document.createElement('option');
            option.value = status;
            option.textContent = status.replace('_', ' ');
            if (status === currentValue) {
                option.selected = true;
            }
            taskStatusSelect.appendChild(option);
        });
        
        // Add custom columns
        this.customColumns.forEach(column => {
            const option = document.createElement('option');
            option.value = column.status;
            option.textContent = column.displayName;
            if (column.status === currentValue) {
                option.selected = true;
            }
            taskStatusSelect.appendChild(option);
        });
    }

    reorderColumns(draggedStatus, targetStatus) {
        console.log('=== REORDER START ===');
        console.log('Reordering columns:', draggedStatus, 'to', targetStatus);
        
        const kanbanColumns = document.getElementById('kanbanColumns');
        const draggedColumn = document.querySelector(`[data-status="${draggedStatus}"]`);
        const targetColumn = document.querySelector(`[data-status="${targetStatus}"]`);
        
        console.log('Dragged column found:', !!draggedColumn);
        console.log('Target column found:', !!targetColumn);
        console.log('Same column?', draggedColumn === targetColumn);
        
        if (!draggedColumn || !targetColumn || draggedColumn === targetColumn) {
            console.log('Invalid reorder operation - aborting');
            return;
        }

        // Get all current columns in order
        const allColumns = Array.from(kanbanColumns.children);
        const draggedIndex = allColumns.indexOf(draggedColumn);
        const targetIndex = allColumns.indexOf(targetColumn);

        console.log('Current column order:');
        allColumns.forEach((col, idx) => {
            console.log(`  ${idx}: ${col.dataset.status}`);
        });
        console.log('Moving from index', draggedIndex, 'to index', targetIndex);

        // Remove dragged column from its current position
        kanbanColumns.removeChild(draggedColumn);

        // Insert dragged column at the target position
        if (draggedIndex < targetIndex) {
            // Moving right: insert after target
            kanbanColumns.insertBefore(draggedColumn, targetColumn.nextSibling);
            console.log('Inserted after target (moving right)');
        } else {
            // Moving left: insert before target
            kanbanColumns.insertBefore(draggedColumn, targetColumn);
            console.log('Inserted before target (moving left)');
        }

        console.log('New column order:');
        const newAllColumns = Array.from(kanbanColumns.children);
        newAllColumns.forEach((col, idx) => {
            console.log(`  ${idx}: ${col.dataset.status}`);
        });

        console.log('Column reordered successfully');
        console.log('=== REORDER END ===');

        // Don't immediately re-setup events - let the DOM settle first
        // The events will be re-setup on the next drag attempt
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    showError(message) {
        const projectNameEl = document.getElementById('projectName');
        const descriptionEl = document.getElementById('projectDescription');
        
        projectNameEl.textContent = 'Error';
        descriptionEl.textContent = message;
        descriptionEl.style.color = '#ff4757';
        
        document.getElementById('projectDate').textContent = '';
        document.getElementById('projectStatus').textContent = '';
    }
}

// Initialize the project page when DOM is loaded
let projectPage;
document.addEventListener('DOMContentLoaded', () => {
    projectPage = new ProjectPage();
});
