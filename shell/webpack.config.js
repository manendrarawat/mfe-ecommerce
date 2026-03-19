// ─── shell/webpack.config.js ─────────────────────────────────────────
// HOST container — loads all remote MFEs at runtime.
// ────────────────────────────────────────────────────────────────────
const HtmlWebpackPlugin = require('html-webpack-plugin');
const { ModuleFederationPlugin } = require('webpack').container;
const path = require('path');

const deps = require('./package.json').dependencies;

module.exports = (env, argv) => {
  const isDev = argv.mode !== 'production';

  // Remote URLs — swap for production CDN/S3 URLs in CI
  const remoteUrl = (port) =>
    isDev
      ? `http://localhost:${port}/remoteEntry.js`
      : `https://cdn.shop.example.com/mfe/${port}/remoteEntry.js`;

  return {
    entry: './src/index.tsx',

    output: {
      path: path.resolve(__dirname, 'dist'),
      filename: '[name].[contenthash].js',
      publicPath: 'auto',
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
        {
          test: /\.css$/,
          use: ['style-loader', 'css-loader'],
        },
      ],
    },

    plugins: [
      new ModuleFederationPlugin({
        name: 'shell',

        // ── Remotes loaded at runtime ──────────────────────────────
        remotes: {
          productMFE:  `productMFE@${remoteUrl(3001)}`,
          cartMFE:     `cartMFE@${remoteUrl(3002)}`,
          checkoutMFE: `checkoutMFE@${remoteUrl(3003)}`,
        },

        // ── Shared singletons — only ONE copy across ALL bundles ───
        shared: {
          react: {
            singleton: true,
            requiredVersion: deps.react,
            eager: true,          // Shell provides it eagerly
          },
          'react-dom': {
            singleton: true,
            requiredVersion: deps['react-dom'],
            eager: true,
          },
          'react-router-dom': {
            singleton: true,
            requiredVersion: deps['react-router-dom'],
          },
          // Shared libs — remotes consume the shell's copies
          '@shop/ui':     { singleton: true, requiredVersion: '1.0.0' },
          '@shop/auth':   { singleton: true, requiredVersion: '1.0.0' },
          '@shop/api':    { singleton: true, requiredVersion: '1.0.0' },
          '@shop/events': { singleton: true, requiredVersion: '1.0.0' },
        },
      }),

      new HtmlWebpackPlugin({
        template: './public/index.html',
        filename: 'index.html',
      }),
    ],

    devServer: {
      port: 3000,
      historyApiFallback: true,       // SPA routing
      hot: true,
      headers: {
        'Access-Control-Allow-Origin': '*', // Allow remotes to load
      },
    },

    optimization: {
      splitChunks: {
        chunks: 'all',
      },
    },
  };
};
