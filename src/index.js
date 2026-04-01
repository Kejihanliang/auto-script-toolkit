/**
 * AutoScript Toolkit - Core Module
 */

const EventEmitter = require('events');
const cron = require('node-schedule');
const winston = require('winston');
const fs = require('fs');
const path = require('path');

class AutoScript extends EventEmitter {
  constructor(config = {}) {
    super();
    
    this.config = {
      port: config.port || 3000,
      webhookKey: config.webhookKey || process.env.WEBHOOK_KEY || 'default-key',
      logPath: config.logPath || './logs',
      tasks: config.tasks || {}
    };
    
    this.tasks = new Map();
    this.logger = this.createLogger();
    
    this.ensureDirectories();
  }
  
  /**
   * Create logger instance
   */
  createLogger() {
    return winston.createLogger({
      level: 'info',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.printf(({ level, message, timestamp }) => {
          return `${timestamp} [${level.toUpperCase()}]: ${message}`;
        })
      ),
      transports: [
        new winston.transports.Console(),
        new winston.transports.File({ 
          filename: path.join(this.config.logPath, 'autoscript.log'),
          maxsize: 5242880, // 5MB
          maxFiles: 5
        })
      ]
    });
  }
  
  /**
   * Ensure required directories exist
   */
  ensureDirectories() {
    if (!fs.existsSync(this.config.logPath)) {
      fs.mkdirSync(this.config.logPath, { recursive: true });
    }
    if (!fs.existsSync('./scripts')) {
      fs.mkdirSync('./scripts', { recursive: true });
    }
    if (!fs.existsSync('./plugins')) {
      fs.mkdirSync('./plugins', { recursive: true });
    }
  }
  
  /**
   * Register a new task
   */
  registerTask(taskConfig) {
    const task = {
      id: taskConfig.id || taskConfig.name,
      name: taskConfig.name,
      schedule: taskConfig.schedule, // cron expression
      script: taskConfig.script,
      enabled: taskConfig.enabled !== false,
      lastRun: null,
      nextRun: null,
      runCount: 0,
      successCount: 0,
      failCount: 0
    };
    
    this.tasks.set(task.id, task);
    this.logger.info(`Task registered: ${task.name}`);
    
    if (task.enabled && task.schedule) {
      this.scheduleTask(task);
    }
    
    return task;
  }
  
  /**
   * Schedule a task using cron
   */
  scheduleTask(task) {
    const rule = new cron.CronTime(task.schedule);
    
    const job = cron.scheduleJob(rule, async () => {
      await this.runTask(task.id);
    });
    
    task.job = job;
    task.nextRun = job.nextInvocation();
    
    this.logger.info(`Task scheduled: ${task.name} - Next run: ${task.nextRun}`);
  }
  
  /**
   * Run a task manually
   */
  async runTask(taskId) {
    const task = this.tasks.get(taskId);
    
    if (!task) {
      throw new Error(`Task not found: ${taskId}`);
    }
    
    this.logger.info(`Running task: ${task.name}`);
    this.emit('task:start', task);
    
    const startTime = Date.now();
    task.lastRun = new Date();
    task.runCount++;
    
    try {
      // Emit before hook
      await this.emitAsync('beforeTask', task);
      
      // Load and execute script
      if (task.script) {
        const scriptPath = path.resolve(task.script);
        
        if (fs.existsSync(scriptPath)) {
          const taskModule = require(scriptPath);
          const result = await this.executeScript(taskModule, task);
          
          task.successCount++;
          this.logger.info(`Task completed: ${task.name} (${Date.now() - startTime}ms)`);
          await this.emitAsync('afterTask', task, result);
          this.emit('task:success', task, result);
        } else {
          throw new Error(`Script not found: ${scriptPath}`);
        }
      }
      
      task.nextRun = task.job ? task.job.nextInvocation() : null;
      
    } catch (error) {
      task.failCount++;
      this.logger.error(`Task failed: ${task.name} - ${error.message}`);
      await this.emitAsync('onTaskError', task, error);
      this.emit('task:error', task, error);
    }
  }
  
  /**
   * Execute a task script
   */
  async executeScript(module, task) {
    if (typeof module === 'function') {
      return await module();
    } else if (typeof module.run === 'function') {
      return await module.run();
    } else if (typeof module.default === 'function') {
      return await module.default();
    }
    
    throw new Error('Script must export a function or { run: function }');
  }
  
  /**
   * Emit event asynchronously
   */
  async emitAsync(event, ...args) {
    return new Promise((resolve) => {
      this.emit(event, ...args);
      resolve();
    });
  }
  
  /**
   * Get task status
   */
  getTaskStatus(taskId) {
    const task = this.tasks.get(taskId);
    
    if (!task) return null;
    
    return {
      name: task.name,
      enabled: task.enabled,
      schedule: task.schedule,
      lastRun: task.lastRun,
      nextRun: task.nextRun,
      runCount: task.runCount,
      successCount: task.successCount,
      failCount: task.failCount,
      successRate: task.runCount > 0 
        ? ((task.successCount / task.runCount) * 100).toFixed(1) + '%' 
        : 'N/A'
    };
  }
  
  /**
   * Get all tasks status
   */
  getAllTasksStatus() {
    const status = [];
    
    for (const [id] of this.tasks) {
      status.push(this.getTaskStatus(id));
    }
    
    return status;
  }
  
  /**
   * Enable/disable a task
   */
  setTaskEnabled(taskId, enabled) {
    const task = this.tasks.get(taskId);
    
    if (!task) {
      throw new Error(`Task not found: ${taskId}`);
    }
    
    task.enabled = enabled;
    
    if (enabled && task.schedule) {
      this.scheduleTask(task);
    } else if (!enabled && task.job) {
      task.job.cancel();
      task.job = null;
    }
    
    this.logger.info(`Task ${enabled ? 'enabled' : 'disabled'}: ${task.name}`);
  }
  
  /**
   * Remove a task
   */
  removeTask(taskId) {
    const task = this.tasks.get(taskId);
    
    if (!task) {
      throw new Error(`Task not found: ${taskId}`);
    }
    
    if (task.job) {
      task.job.cancel();
    }
    
    this.tasks.delete(taskId);
    this.logger.info(`Task removed: ${task.name}`);
  }
  
  /**
   * Load tasks from config file
   */
  loadFromConfig(configPath = 'autoscript.config.json') {
    if (fs.existsSync(configPath)) {
      const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      
      if (config.tasks) {
        for (const [id, taskConfig] of Object.entries(config.tasks)) {
          this.registerTask({
            ...taskConfig,
            id
          });
        }
      }
      
      this.logger.info(`Loaded ${this.tasks.size} tasks from config`);
    }
  }
  
  /**
   * Save current tasks to config
   */
  saveToConfig(configPath = 'autoscript.config.json') {
    const config = {
      port: this.config.port,
      webhookKey: this.config.webhookKey,
      tasks: {}
    };
    
    for (const [id, task] of this.tasks) {
      config.tasks[id] = {
        name: task.name,
        schedule: task.schedule,
        script: task.script,
        enabled: task.enabled
      };
    }
    
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
    this.logger.info(`Saved ${this.tasks.size} tasks to config`);
  }
}

module.exports = { AutoScript };
