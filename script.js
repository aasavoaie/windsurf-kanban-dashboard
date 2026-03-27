class ProjectDashboard {
    constructor() {
        this.apiBase = window.location.origin + '/api';
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.loadProjects();
        
        // Listen for task updates from project pages
        window.addEventListener('message', (e) => {
            if (e.data.type === 'taskStatusChanged') {
                this.handleTaskUpdateNotification(e.data.projectId);
            }
        });
    }

    handleTaskUpdateNotification(projectId) {
        // Refresh statistics for the updated project
        this.loadProjectStatistics(projectId);
    }

    setupEventListeners() {
        const form = document.getElementById('projectForm');
        form.addEventListener('submit', (e) => this.handleFormSubmit(e));
    }

    async handleFormSubmit(e) {
        e.preventDefault();
        
        const formData = new FormData(e.target);
        const projectData = {
            name: formData.get('projectName'),
            description: formData.get('projectDescription') || 'No description provided'
        };

        try {
            const project = await this.createProject(projectData);
            this.addProjectToList(project);
            e.target.reset();
        } catch (error) {
            this.showError('Failed to create project: ' + error.message);
        }
    }

    async createProject(projectData) {
        const response = await fetch(`${this.apiBase}/projects`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(projectData)
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to create project');
        }

        const result = await response.json();
        return result.success ? result.data : null;
    }

    async loadProjects() {
        try {
            const projects = await this.fetchProjects();
            this.projects = projects;
            this.renderProjects(projects);
            this.loadTaskStatistics();
        } catch (error) {
            this.showError('Failed to load projects: ' + error.message);
        }
    }

    async fetchProjects() {
        const response = await fetch(`${this.apiBase}/projects`);
        
        if (!response.ok) {
            throw new Error('Failed to fetch projects');
        }
        
        const result = await response.json();
        return result.success ? result.data : [];
    }

    async loadTaskStatistics() {
        for (const project of this.projects) {
            try {
                const response = await fetch(`${this.apiBase}/projects/${project.id}/stats`);
                const result = await response.json();

                if (result.success) {
                    this.updateTaskStats(project.id, result.data);
                }
            } catch (error) {
                console.error('Failed to load task statistics for project:', project.id);
            }
        }
    }

    updateTaskStats(projectId, stats) {
        const totalElement = document.querySelector(`[data-project-id="${projectId}"][data-stat="total"]`);
        const inProgressElement = document.querySelector(`[data-project-id="${projectId}"][data-stat="in-progress"]`);
        const doneElement = document.querySelector(`[data-project-id="${projectId}"][data-stat="done"]`);

        if (totalElement) {
            totalElement.textContent = stats.total;
        }
        if (inProgressElement) {
            inProgressElement.textContent = `${stats.inProgressPercentage}%`;
        }
        if (doneElement) {
            doneElement.textContent = `${stats.donePercentage}%`;
        }
    }

    async deleteProject(projectId) {
        try {
            const response = await fetch(`${this.apiBase}/projects/${projectId}`, {
                method: 'DELETE'
            });

            if (!response.ok) {
                throw new Error('Failed to delete project');
            }

            this.loadProjects(); // Reload all projects after deletion
        } catch (error) {
            this.showError('Failed to delete project: ' + error.message);
        }
    }

    addProjectToList(project) {
        const projectsList = document.getElementById('projectsList');
        
        // Remove empty state if it exists
        const emptyState = projectsList.querySelector('.empty-state');
        if (emptyState) {
            emptyState.remove();
        }

        // Add new project at the beginning
        const projectCard = this.createProjectCard(project);
        projectsList.insertAdjacentHTML('afterbegin', projectCard);
        
        // Setup all event listeners for the new card
        const newCard = projectsList.firstElementChild;
        this.setupCardEventListeners(newCard, project);

        // Load task statistics for the new project
        this.loadProjectStatistics(project.id);
    }

    async loadProjectStatistics(projectId) {
        try {
            const response = await fetch(`${this.apiBase}/projects/${projectId}/stats`);
            const result = await response.json();

            if (result.success) {
                this.updateTaskStats(projectId, result.data);
            }
        } catch (error) {
            console.error('Failed to load task statistics for project:', projectId);
        }
    }

    renderProjects(projects) {
        const projectsList = document.getElementById('projectsList');
        
        if (projects.length === 0) {
            projectsList.innerHTML = `
                <div class="empty-state">
                    <p>No projects yet. Create your first project above!</p>
                </div>
            `;
            return;
        }

        projectsList.innerHTML = projects.map(project => this.createProjectCard(project)).join('');
        
        // Add event listeners to all cards
        projectsList.querySelectorAll('.project-card').forEach((card, index) => {
            this.setupCardEventListeners(card, projects[index]);
        });
    }

    setupCardEventListeners(card, project) {
        // Add click event listener to the entire card (except delete button and task stats)
        card.addEventListener('click', (e) => {
            // Don't navigate if delete button or task stats were clicked
            if (!e.target.classList.contains('delete-btn') && 
                !e.target.classList.contains('stat-value') &&
                !e.target.classList.contains('stat-label')) {
                this.openProjectPage(project.name);
            }
        });

        // Add click event listener to delete button
        const deleteBtn = card.querySelector('.delete-btn');
        if (deleteBtn) {
            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteProject(project.id);
            });
        }
    }

    openProjectPage(projectName) {
        // Navigate to project page using the project name
        const encodedProjectName = encodeURIComponent(projectName);
        window.location.href = `/${encodedProjectName}`;
    }

    createProjectCard(project) {
        const date = new Date(project.createdAt);
        const formattedDate = date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });

        return `
            <div class="project-card" data-project-id="${project.id}">
                <h3>${this.escapeHtml(project.name)}</h3>
                <p>${this.escapeHtml(project.description)}</p>
                <div class="task-stats">
                    <span class="task-stat total">
                        <span class="stat-label">Total:</span>
                        <span class="stat-value" data-project-id="${project.id}" data-stat="total">0</span>
                    </span>
                    <span class="task-stat in-progress">
                        <span class="stat-label">In Progress:</span>
                        <span class="stat-value" data-project-id="${project.id}" data-stat="in-progress">0%</span>
                    </span>
                    <span class="task-stat done">
                        <span class="stat-label">Done:</span>
                        <span class="stat-value" data-project-id="${project.id}" data-stat="done">0%</span>
                    </span>
                </div>
                <div class="project-meta">
                    <span class="project-date">${formattedDate}</span>
                    <button class="delete-btn" data-project-id="${project.id}">Delete</button>
                </div>
            </div>
        `;
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    showError(message) {
        // Create a simple error notification
        const errorDiv = document.createElement('div');
        errorDiv.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #ff4757;
            color: white;
            padding: 1rem;
            border-radius: 6px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            z-index: 1000;
            max-width: 300px;
        `;
        errorDiv.textContent = message;
        
        document.body.appendChild(errorDiv);
        
        // Remove after 3 seconds
        setTimeout(() => {
            if (errorDiv.parentNode) {
                errorDiv.parentNode.removeChild(errorDiv);
            }
        }, 3000);
    }
}

// Initialize the dashboard when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new ProjectDashboard();
});
