'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');
const vm = require('node:vm');

test('desktop bootstrap resolves Electron nativeImage for the tray icon', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'main.cjs'), 'utf8');
  const png = Buffer.from('fixture');
  const image = {};
  let trayIcon;
  let quit = false;
  const noop = () => {};
  const electron = {
    app: {setName: noop, setAppUserModelId: noop, getPath: () => 'QA',
      setPath: noop, commandLine: {appendSwitch: noop},
      requestSingleInstanceLock: () => false, quit: () => {quit = true;}},
    protocol: {registerSchemesAsPrivileged: noop}, ipcMain: {handle: noop},
    nativeImage: {createFromBuffer(bytes) {assert.equal(bytes, png); return image;}},
  };
  const mocks = {
    electron, 'node:fs': {readFileSync(file) {
      assert.equal(path.basename(file), 'prisma-digital-original.png');
      return png;
    }},
    './protocol.cjs': {}, './storage.cjs': {WorkspaceStore: class {}},
    './qa-profile.cjs': {createQaProfile: () => ({root: 'QA', session: 'QA', workspaces: 'QA'})},
    './notifications-030.cjs': {buildLocalAlertNotifier: noop, buildTrayAlerts(options) {
      trayIcon = options.iconPath;
      return {};
    }},
    './validators.cjs': {},
  };
  vm.runInNewContext(source, {
    __dirname: path.resolve(__dirname, '..'),
    require(id) {return Object.hasOwn(mocks, id) ? mocks[id] : require(id);},
  }, {filename: 'main.cjs'});
  assert.equal(trayIcon, image);
  assert.equal(quit, true);
});
