// ─── checkout-mfe/webpack.config.js ──────────────────────────────────
const HtmlWebpackPlugin = require('html-webpack-plugin');
const { ModuleFederationPlugin } = require('webpack').container;
const path = require('path');

const deps = require('./package.json').dependencies;

module.exports = {
  entry: './src/index.tsx',

  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: '[name].[contenthash].js',
    publicPath: 'http://localhost:3003/',
    clean: true,
  },

  resolve: {
    extensions: ['.tsx', '.ts', '.jsx', '.js'],
    alias: {
      '@shop/ui':     path.resolve(__dirname, '../packages/ui/src/index.tsx'),
      '@shop/auth':   path.resolve(__dirname, '../packages/auth/src/index.tsx'),
      '@shop/api':    path.resolve(__dirname, '../packages/api/src/index.ts'),
      '@shop/events': path.resolve(__dirname, '../packages/events/src/index.ts'),
    },
  },

  module: {
    rules: [
      {
        test: /\.(tsx?|jsx?)$/,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: [
              ['@babel/preset-env', { targets: { browsers: ['last 2 versions'] } }],
              ['@babel/preset-react', { runtime: 'automatic' }],
              '@babel/preset-typescript',
            ],
          },
        },
      },
      { test: /\.css$/, use: ['style-loader', 'css-loader'] },
    ],
  },

  plugins: [
    new ModuleFederationPlugin({
      name: 'checkoutMFE',
      filename: 'remoteEntry.js',

      exposes: {
        './CheckoutApp': './src/CheckoutApp',
      },

      shared: {
        react:       { singleton: true, requiredVersion: deps.react },
        'react-dom': { singleton: true, requiredVersion: deps['react-dom'] },
        '@shop/ui':     { singleton: true, requiredVersion: '1.0.0' },
        '@shop/auth':   { singleton: true, requiredVersion: '1.0.0' },
        '@shop/api':    { singleton: true, requiredVersion: '1.0.0' },
        '@shop/events': { singleton: true, requiredVersion: '1.0.0' },
      },
    }),

    new HtmlWebpackPlugin({ template: './public/index.html' }),
  ],

  devServer: {
    port: 3003,
    hot: true,
    headers: { 'Access-Control-Allow-Origin': '*' },
    historyApiFallback: true,
  },
};
