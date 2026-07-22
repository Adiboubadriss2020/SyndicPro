const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Exclude OpenWA directory from watch list to prevent ENOENT errors with temporary browser files
config.resolver.blacklistRE = /OpenWA\/.*/;
config.resolver.blocklist = [
  /OpenWA\/.*/,
  /node_modules\/.*\/node_modules\/react-native\/.*/,
];

module.exports = config;

