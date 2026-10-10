const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.sourceExts.push('cjs', 'mjs');
config.resolver.unstable_enablePackageExports = true;
config.resolver.extraNodeModules = {
  ...(config.resolver.extraNodeModules || {}),
  '@firebase/auth': path.resolve(__dirname, 'metro-shims/firebase-auth'),
  '@firebase/app': path.resolve(__dirname, 'metro-shims/firebase-app'),
};

module.exports = config;
