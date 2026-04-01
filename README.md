# 🔄 AutoScript Toolkit

A powerful automation toolkit for developers that handles repetitive tasks with ease.

## ✨ Features

- ⏰ **Scheduled Tasks** - Run scripts on cron-like schedules
- 🔗 **Webhook Triggers** - Trigger automation via HTTP webhooks
- 📊 **Task Dashboard** - Visual dashboard to monitor all tasks
- 📝 **Logging System** - Comprehensive logging with rotation
- 🔒 **Secure Config** - Encrypted configuration storage
- 📦 **Plugin System** - Extend functionality with plugins

## 🚀 Quick Start

```bash
# Install
npm install -g auto-script-toolkit

# Create a new task
autoscript create my-task --template api-monitor

# Run a task manually
autoscript run my-task

# Start the scheduler
autoscript scheduler start

# Trigger via webhook
curl -X POST http://localhost:3000/webhook/my-task?key=YOUR_KEY
```

## 📋 Available Templates

### API Monitor
Monitor API endpoints and send alerts on failure.

```bash
autoscript create my-api-monitor --template api-monitor
```

### Data Scraper
Scheduled web scraping with rate limiting.

```bash
autoscript create my-scraper --template data-scraper
```

### Backup Tool
Automated file/folder backup to cloud storage.

```bash
autoscript create my-backup --template backup
```

### Auto Reporter
Generate and send periodic reports.

```bash
autoscript create my-report --template auto-reporter
```

## ⚙️ Configuration

Create `autoscript.config.json` in your project:

```json
{
  "port": 3000,
  "webhookKey": "your-secret-key",
  "tasks": {
    "my-task": {
      "schedule": "*/5 * * * *",
      "enabled": true,
      "script": "./scripts/my-task.js"
    }
  }
}
```

## 📊 Dashboard

Start the web dashboard:

```bash
autoscript dashboard
```

Then open http://localhost:3000/dashboard

## 🔌 Plugin Development

```javascript
// my-plugin.js
module.exports = {
  name: 'my-plugin',
  version: '1.0.0',
  
  hooks: {
    beforeTask: async (task) => {
      console.log(`Starting task: ${task.name}`);
    },
    
    afterTask: async (task, result) => {
      console.log(`Task ${task.name} completed`);
    }
  }
};
```

## 📦 API Reference

### Start Scheduler
```javascript
const { Scheduler } = require('auto-script-toolkit');
const scheduler = new Scheduler();
scheduler.start();
```

### Add Task Programmatically
```javascript
scheduler.addTask({
  name: 'my-task',
  schedule: '0 * * * *',
  script: './scripts/hourly-task.js'
});
```

### Webhook Trigger
```javascript
// POST /webhook/:taskName?key=YOUR_KEY
// Body: { data: { custom: 'payload' } }
```

## 🏆 Use Cases

- **DevOps** - Automated deployment, monitoring, backups
- **Data Engineering** - Scheduled data collection and processing  
- **Marketing** - Automated social media posting, report generation
- **Business** - Periodic data sync, invoice generation, reminders

## 📄 License

MIT License

## 🔗 Links

- 📖 Documentation: https://github.com/Kejihanliang/auto-script-toolkit
- 🐛 Issues: https://github.com/Kejihanliang/auto-script-toolkit/issues

---

Made with ❤️ for developers
