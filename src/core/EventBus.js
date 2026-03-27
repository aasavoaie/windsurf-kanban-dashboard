const EventEmitter = require('events');

class EventBus extends EventEmitter {
    constructor() {
        super();
        this.eventHistory = [];
        this.maxHistorySize = 1000;
    }

    /**
     * Emit an event with metadata
     */
    emit(eventName, data, metadata = {}) {
        const event = {
            name: eventName,
            data,
            metadata: {
                timestamp: new Date().toISOString(),
                id: this.generateEventId(),
                ...metadata
            }
        };

        // Store in history
        this.eventHistory.push(event);
        if (this.eventHistory.length > this.maxHistorySize) {
            this.eventHistory.shift();
        }

        // Emit the event
        super.emit(eventName, event);
        
        // Log event for debugging
        console.log(`[EVENT] ${eventName}:`, { data, metadata: event.metadata });
    }

    /**
     * Subscribe to an event with error handling
     */
    on(eventName, listener) {
        const wrappedListener = (event) => {
            try {
                listener(event);
            } catch (error) {
                console.error(`[ERROR] Event listener failed for ${eventName}:`, error);
                this.emit('listener-error', { error, eventName, event });
            }
        };
        
        return super.on(eventName, wrappedListener);
    }

    /**
     * Generate unique event ID
     */
    generateEventId() {
        return `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Get event history
     */
    getEventHistory(eventName = null, limit = 50) {
        let events = this.eventHistory;
        
        if (eventName) {
            events = events.filter(event => event.name === eventName);
        }
        
        return events.slice(-limit);
    }

    /**
     * Clear event history
     */
    clearHistory() {
        this.eventHistory = [];
    }

    /**
     * Get event statistics
     */
    getStats() {
        const stats = {};
        this.eventHistory.forEach(event => {
            stats[event.name] = (stats[event.name] || 0) + 1;
        });
        return stats;
    }
}

module.exports = new EventBus();
