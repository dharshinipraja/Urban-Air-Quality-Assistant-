import { spawn } from 'node:child_process';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const options = { stdio: 'inherit', shell: process.platform === 'win32' };
const services = [
  spawn(npm, ['run', 'dev:worker'], options),
  spawn(npm, ['run', 'dev:web'], options),
];

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const service of services) {
    if (service.exitCode === null) service.kill('SIGINT');
  }
  process.exitCode = code;
}

for (const service of services) {
  service.on('error', (error) => {
    console.error('Could not start a development service:', error);
    stop(1);
  });
  service.on('exit', (code) => {
    if (!stopping) stop(code ?? 1);
  });
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
