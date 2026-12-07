const path = require('path');

module.exports = {
  apps: [
    {
      name: 'adm-backend-demo',
      script: 'src/server.js',
      cwd: __dirname,
      exec_mode: 'fork',
      instances: 1,
      node_args: `--env-file=${path.join(__dirname, '.env.demo')}`,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 5001,
      },
      error_file: './logs/demo-backend-error.log',
      out_file: './logs/demo-backend-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    },
  ],
};
