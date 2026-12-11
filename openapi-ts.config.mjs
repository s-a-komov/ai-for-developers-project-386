/** @type {import('@hey-api/openapi-ts').UserConfig} */
export default {
  input: './spec/openapi.yaml',
  output: {
    path: 'src/client',
  },
  plugins: [
    '@hey-api/typescript',
    '@hey-api/sdk',
    '@hey-api/client-fetch',
  ],
}
