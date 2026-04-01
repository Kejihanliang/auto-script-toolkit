#!/usr/bin/env node

/**
 * AutoScript Toolkit - CLI
 */

const { AutoScript } = require('../src/index.js');
const chalk = require('chalk');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const command = args[0];

async function main() {
  console.log(chalk.blue.bold('\n🔄 AutoScript Toolkit\n'));
  
  switch (command) {
    case 'create':
      await createTask(args[1], args[2]);
      break;
      
    case 'run':
      await runTask(args[1]);
      break;
      
    case 'list':
      listTasks();
      break;
      
    case 'status':
      showStatus(args[1]);
      break;
      
    case 'enable':
      enableTask(args[1], true);
      break;
      
    case 'disable':
      enableTask(args[1], false);
      break;
      
    case 'delete':
      deleteTask(args[1]);
      break;
      
    case 'scheduler':
      startScheduler();
      break;
      
    default:
      showHelp();
  }
}

async function createTask(taskName, template) {
  if (!taskName) {
    console.error(chalk.red('❌ Please provide a task name'));
    console.log(chalk.yellow('Usage: autoscript create <task-name> [--template <template>]'));
    return;
  }
  
  const taskDir = './scripts';
  const taskFile = path.join(taskDir, `${taskName}.js`);
  
  if (!fs.existsSync(taskDir)) {
    fs.mkdirSync(taskDir, { recursive: true });
  }
  
  if (fs.existsSync(taskFile)) {
    console.error(chalk.red(`❌ Task file already exists: ${taskFile}`));
    return;
  }
  
  const templateContent = getTemplate(template || 'basic');
  fs.writeFileSync(taskFile, templateContent);
  
  console.log(chalk.green(`✅ Task created: ${taskFile}`));
  console.log(chalk.cyan(`📝 Edit the file and add to autoscript.config.json to enable it`));
}

function getTemplate(template) {
  const templates = {
    'basic': `/**
 * AutoScript Task: ${template || 'unnamed'}
 * Edit this file to implement your automation logic
 */

module.exports = async function() {
  console.log('Task executed at:', new Date().toISOString());
  
  // Your logic here
  const result = {
    success: true,
    message: 'Task completed successfully'
  };
  
  return result;
};
`,
    
    'api-monitor': `/**
 * AutoScript Task: API Monitor
 * Monitors API endpoints and alerts on failure
 */

const https = require('https');
const { sendAlert } = require('../src/alerts');

module.exports = async function() {
  const endpoints = [
    { url: 'https://api.example.com/health', name: 'API Health' },
    { url: 'https://api.example.com/status', name: 'API Status' }
  ];
  
  const results = [];
  
  for (const endpoint of endpoints) {
    try {
      const response = await checkEndpoint(endpoint.url);
      results.push({
        name: endpoint.name,
        status: response.ok ? 'OK' : 'FAILED',
        responseTime: response.time
      });
      
      if (!response.ok) {
        await sendAlert(\`\${endpoint.name} is down! Response: \${response.status}\`);
      }
    } catch (error) {
      results.push({
        name: endpoint.name,
        status: 'ERROR',
        error: error.message
      });
      await sendAlert(\`\${endpoint.name} error: \${error.message}\`);
    }
  }
  
  return { endpoints: results, timestamp: new Date().toISOString() };
};

function checkEndpoint(url) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    https.get(url, (res) => {
      resolve({
        ok: res.statusCode >= 200 && res.statusCode < 400,
        status: res.statusCode,
        time: Date.now() - start
      });
    }).on('error', reject);
  });
}
`,
    
    'backup': `/**
 * AutoScript Task: Backup
 * Backs up files to specified destination
 */

const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

module.exports = async function() {
  const sourceDir = './data';
  const backupDir = './backups';
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupDir, \`backup-\${timestamp}.zip\`);
  
  // Ensure backup directory exists
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }
  
  // Create backup (using zip if available)
  const command = \`powershell -command "Compress-Archive -Path '\${sourceDir}\\*' -DestinationPath '\${backupPath}'"\`;
  
  return new Promise((resolve, reject) => {
    exec(command, (error, stdout, stderr) => {
      if (error) {
        reject(error);
      } else {
        resolve({
          success: true,
          backupPath,
          size: fs.existsSync(backupPath) ? fs.statSync(backupPath).size : 0
        });
      }
    });
  });
};
`
  };
  
  return templates[template] || templates['basic'];
}

async function runTask(taskName) {
  if (!taskName) {
    console.error(chalk.red('❌ Please provide a task name'));
    return;
  }
  
  const configPath = 'autoscript.config.json';
  
  if (!fs.existsSync(configPath)) {
    console.error(chalk.red('❌ No autoscript.config.json found'));
    return;
  }
  
  const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  const autoScript = new AutoScript(config);
  
  const taskConfig = config.tasks && config.tasks[taskName];
  
  if (!taskConfig) {
    console.error(chalk.red(\`❌ Task not found: \${taskName}\`));
    return;
  }
  
  autoScript.registerTask({ ...taskConfig, id: taskName });
  
  console.log(chalk.cyan(\`Running task: \${taskName}...\`));
  
  try {
    await autoScript.runTask(taskName);
    console.log(chalk.green('✅ Task completed successfully'));
  } catch (error) {
    console.error(chalk.red(\`❌ Task failed: \${error.message}\`));
    process.exit(1);
  }
}

function listTasks() {
  const configPath = 'autoscript.config.json';
  
  if (!fs.existsSync(configPath)) {
    console.error(chalk.red('❌ No autoscript.config.json found'));
    return;
  }
  
  const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  
  console.log(chalk.bold('\n📋 Registered Tasks:\n'));
  
  if (!config.tasks || Object.keys(config.tasks).length === 0) {
    console.log(chalk.yellow('No tasks configured. Create one with: autoscript create <name>'));
    return;
  }
  
  for (const [id, task] of Object.entries(config.tasks)) {
    const status = task.enabled ? chalk.green('●') : chalk.gray('○');
    console.log(\`  \${status} \${id}\`);
    console.log(\`     Schedule: \${task.schedule || 'manual'}\`);
    console.log(\`     Script: \${task.script || 'none'}\`);
    console.log();
  }
}

function showStatus(taskName) {
  console.log(chalk.cyan(\`Status for task: \${taskName || 'all'}\`));
  // Implementation for status display
  console.log(chalk.yellow('Status feature coming soon...'));
}

function enableTask(taskName, enabled) {
  console.log(chalk.cyan(\`\${enabled ? 'Enabling' : 'Disabling'} task: \${taskName}\`));
  console.log(chalk.yellow('Feature coming soon...'));
}

function deleteTask(taskName) {
  console.log(chalk.cyan(\`Deleting task: \${taskName}\`));
  console.log(chalk.yellow('Feature coming soon...'));
}

function startScheduler() {
  const configPath = 'autoscript.config.json';
  
  if (!fs.existsSync(configPath)) {
    console.error(chalk.red('❌ No autoscript.config.json found'));
    return;
  }
  
  const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  const autoScript = new AutoScript(config);
  
  console.log(chalk.green.bold('\n🚀 AutoScript Scheduler Started\n'));
  console.log(chalk.cyan('Press Ctrl+C to stop\n'));
  
  autoScript.loadFromConfig(configPath);
  
  autoScript.on('task:start', (task) => {
    console.log(chalk.blue(\`[START] \${task.name}\`));
  });
  
  autoScript.on('task:success', (task, result) => {
    console.log(chalk.green(\`[SUCCESS] \${task.name}\`));
  });
  
  autoScript.on('task:error', (task, error) => {
    console.log(chalk.red(\`[ERROR] \${task.name}: \${error.message}\`));
  });
  
  // Keep process running
  setInterval(() => {}, 1000);
}

function showHelp() {
  console.log(\`
${chalk.bold('🔄 AutoScript Toolkit')}
${chalk.gray('Automation made simple')}

${chalk.bold('Usage:')}
  autoscript <command> [options]

${chalk.bold('Commands:')}
  create <name>      Create a new task
  run <name>         Run a task manually
  list               List all tasks
  status [name]      Show task status
  enable <name>      Enable a task
  disable <name>     Disable a task
  delete <name>      Delete a task
  scheduler          Start the scheduler

${chalk.bold('Examples:')}
  ${chalk.cyan('autoscript create my-task')}
  ${chalk.cyan('autoscript create api-monitor --template api-monitor')}
  ${chalk.cyan('autoscript run my-task')}
  ${chalk.cyan('autoscript scheduler')}

${chalk.bold('Templates:')}
  basic              Basic task template
  api-monitor        API health monitoring
  backup             File backup automation
  scraper           Web scraping template
  reporter           Report generation
`);
}

main().catch(console.error);
